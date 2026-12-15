import { z } from "zod";
import { getViewer } from "@/lib/auth";
import { CHECKOUT_TTL_SECONDS, CREDIT_PACKS } from "@/lib/config";
import { siteUrl } from "@/lib/env";
import { stripe } from "@/lib/stripe-service";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const Body = z.object({
  packId: z.enum(["mini", "popular", "super"]),
  returnTo: z.enum(["/credits", "/wishes/new"]).default("/credits"),
});

const MAX_OPEN_PURCHASES = 10;

export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: "Please log in to buy credits." }, { status: 401 });
  if (viewer.profile.is_banned) return Response.json({ error: "Your account can't make purchases right now." }, { status: 403 });

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Please pick a credit pack." }, { status: 400 });

  const admin = createAdminClient();
  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const { count, error: countError } = await admin
    .from("credit_purchases")
    .select("id", { count: "exact", head: true })
    .eq("user_id", viewer.id)
    .eq("status", "pending")
    .gte("created_at", since);
  if (countError) {
    console.error("credits checkout: rate check failed", countError);
    return Response.json({ error: "Something went wrong on our side. Please try again." }, { status: 500 });
  }
  if ((count ?? 0) >= MAX_OPEN_PURCHASES) {
    return Response.json({ error: "You have started a lot of checkouts just now. Please wait a few minutes and try again." }, { status: 429 });
  }

  const pack = CREDIT_PACKS.find((p) => p.id === parsed.data.packId)!;
  const metadata = {
    kind: "credits",
    user_id: viewer.id,
    pack_id: pack.id,
    credits: String(pack.credits),
    return_to: parsed.data.returnTo,
  };

  let session;
  try {
    session = await stripe().checkout.sessions.create({
      ui_mode: "embedded_page",
      mode: "payment",
      expires_at: Math.floor(Date.now() / 1000) + CHECKOUT_TTL_SECONDS,
      line_items: [
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: pack.priceCents,
            product_data: {
              name: `Wishpop ${pack.name} pack: ${pack.credits} wish credits`,
              description: "Each credit posts one wish. Credits never expire.",
            },
          },
        },
      ],
      customer_email: viewer.email ?? undefined,
      client_reference_id: viewer.id,
      metadata,
      payment_intent_data: { metadata, description: `Wishpop ${pack.name} pack` },
      return_url: `${siteUrl()}/checkout/return?session_id={CHECKOUT_SESSION_ID}`,
    });
  } catch (err) {
    console.error("credits checkout: stripe error", err);
    return Response.json({ error: "We couldn't reach the payment provider. Please try again in a moment." }, { status: 502 });
  }

  const { error } = await admin.from("credit_purchases").insert({
    user_id: viewer.id,
    pack_id: pack.id,
    credits: pack.credits,
    amount_cents: pack.priceCents,
    stripe_checkout_session_id: session.id,
  });
  if (error) {
    // An unrecorded session could be paid with no credits to show for it, so close it.
    console.error("credits checkout: insert failed", error);
    await stripe().checkout.sessions.expire(session.id).catch((err) => console.error("credits checkout: expire failed", err));
    return Response.json({ error: "Something went wrong on our side. Please try again." }, { status: 500 });
  }

  return Response.json({ clientSecret: session.client_secret });
}
