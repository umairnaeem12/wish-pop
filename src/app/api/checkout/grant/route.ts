import { createHash } from "node:crypto";
import { z } from "zod";
import { getViewer } from "@/lib/auth";
import { CHECKOUT_TTL_SECONDS, MIN_GRANT_CENTS } from "@/lib/config";
import { siteUrl } from "@/lib/env";
import { finishHint, formatUsd, grantAmountProblem, grantBreakdown } from "@/lib/money";
import { stripe } from "@/lib/stripe-service";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const Body = z.object({
  wishId: z.uuid(),
  amountCents: z.number().int().positive().max(1_000_000),
  message: z.string().trim().max(280).optional(),
  anonymous: z.boolean().optional().default(false),
});

type WishRow = {
  id: string;
  user_id: string;
  title: string;
  status: string;
  amount_cents: number;
  raised_cents: number;
  owner: { stripe_account_id: string | null; payouts_enabled: boolean; is_banned: boolean } | null;
};

const fail = (error: string, status = 400) => Response.json({ error }, { status });
const GENERIC = "Something went wrong on our side. Please try again.";

// Hashed so rate limiting works without storing raw IP addresses.
function clientIpHash(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip");
  return ip ? createHash("sha256").update(`wishpop:${ip}`).digest("hex").slice(0, 32) : null;
}

function reserveErrorMessage(code: string, detail: string | undefined): [string, number] {
  const open = Number.parseInt(detail ?? "", 10);
  switch (code) {
    case "wish_not_live":
    case "fully_granted":
      return ["This wish isn't open for gifts anymore.", 409];
    case "fully_reserved":
      return ["Other people are checking out for the rest of this wish right now. Please try again in a few minutes.", 409];
    case "amount_too_high":
      return [`Only ${formatUsd(open)} is still open for this wish right now.`, 409];
    case "amount_too_low":
      return [`The smallest gift is ${formatUsd(Math.min(MIN_GRANT_CENTS, open))}.`, 400];
    case "bad_remainder":
      return [finishHint(open), 400];
    case "rate_limited":
      return ["Too many checkouts were started just now. Please wait a few minutes and try again.", 429];
    default:
      return [GENERIC, 500];
  }
}

export async function POST(request: Request) {
  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("Please choose an amount to give.");
  const { wishId, amountCents, message, anonymous } = parsed.data;

  // Guests can grant; signed-in banned users cannot.
  const viewer = await getViewer();
  if (viewer?.profile.is_banned) return fail("Your account can't make payments right now.", 403);

  const admin = createAdminClient();
  const { data: wish, error } = await admin
    .from("wishes")
    .select("id, user_id, title, status, amount_cents, raised_cents, owner:profiles!wishes_user_id_fkey(stripe_account_id, payouts_enabled, is_banned)")
    .eq("id", wishId)
    .maybeSingle<WishRow>();
  if (error) {
    console.error("grant checkout: wish lookup failed", error);
    return fail(GENERIC, 500);
  }
  if (!wish || wish.status !== "live") return fail("This wish isn't open for gifts anymore.", 409);
  if (!wish.owner || wish.owner.is_banned) return fail("This wish isn't open for gifts anymore.", 409);
  if (!wish.owner.payouts_enabled || !wish.owner.stripe_account_id) {
    return fail("This wisher is still setting up payouts. Please check back soon.", 409);
  }
  if (viewer && viewer.id === wish.user_id) return fail("You can't grant your own wish, but you can share it!", 403);

  // Quick check against paid totals; reserve_grant repeats it under a lock including open checkouts.
  const problem = grantAmountProblem(amountCents, wish.amount_cents - wish.raised_cents);
  if (problem) return fail(problem);

  const b = grantBreakdown(amountCents);
  const { data: grantId, error: reserveError } = await admin.rpc("reserve_grant", {
    p_wish_id: wish.id,
    p_granter_id: viewer?.id ?? null,
    p_amount_cents: b.amountCents,
    p_fee_cents: b.feeCents,
    p_processing_cents: b.processingCents,
    p_anonymous: anonymous,
    p_message: message ?? "",
    p_client_ip_hash: clientIpHash(request),
    p_min_cents: MIN_GRANT_CENTS,
  });
  if (reserveError || typeof grantId !== "string") {
    const [text, status] = reserveErrorMessage(reserveError?.message ?? "", reserveError?.details);
    if (status === 500) console.error("grant checkout: reserve failed", reserveError);
    return fail(text, status);
  }

  const title = wish.title.length > 60 ? `${wish.title.slice(0, 57)}...` : wish.title;
  const metadata = {
    kind: "grant",
    grant_id: grantId,
    wish_id: wish.id,
    user_id: viewer?.id ?? "",
    amount_cents: String(amountCents),
    return_to: `/wish/${wish.id}`,
  };

  let session;
  try {
    session = await stripe().checkout.sessions.create({
      ui_mode: "embedded_page",
      mode: "payment",
      submit_type: "donate",
      expires_at: Math.floor(Date.now() / 1000) + CHECKOUT_TTL_SECONDS,
      line_items: [
        { quantity: 1, price_data: { currency: "usd", unit_amount: b.amountCents, product_data: { name: `Gift for: ${title}` } } },
        { quantity: 1, price_data: { currency: "usd", unit_amount: b.feeCents, product_data: { name: "Wishpop fee (5%)" } } },
        {
          quantity: 1,
          price_data: {
            currency: "usd",
            unit_amount: b.processingCents,
            product_data: { name: "Payment processing", description: "Covers card fees so the wisher gets the full gift." },
          },
        },
      ],
      payment_intent_data: {
        application_fee_amount: b.feeCents + b.processingCents,
        transfer_data: { destination: wish.owner.stripe_account_id },
        description: `Wishpop gift: ${title}`,
        metadata,
      },
      metadata,
      customer_email: viewer?.email ?? undefined,
      client_reference_id: viewer?.id,
      return_url: `${siteUrl()}/checkout/return?session_id={CHECKOUT_SESSION_ID}`,
    });
  } catch (err) {
    console.error("grant checkout: stripe error", err);
    await admin.from("grants").delete().eq("id", grantId).eq("status", "pending");
    return fail("We couldn't reach the payment provider. Please try again in a moment.", 502);
  }

  const { error: linkError } = await admin
    .from("grants")
    .update({ stripe_checkout_session_id: session.id })
    .eq("id", grantId);
  if (linkError) {
    // Without the link this payment could not be matched later, so close the session instead.
    console.error("grant checkout: could not link session", linkError);
    await stripe().checkout.sessions.expire(session.id).catch((err) => console.error("grant checkout: expire failed", err));
    await admin.from("grants").delete().eq("id", grantId).eq("status", "pending");
    return fail(GENERIC, 500);
  }

  return Response.json({ clientSecret: session.client_secret });
}
