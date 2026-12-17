import { z } from "zod";
import { getViewer } from "@/lib/auth";
import { CREDIT_PACKS } from "@/lib/config";
import { describePaddleError, isPaddleConfigured, paddle } from "@/lib/paddle-service";
import { createAdminClient } from "@/lib/supabase/admin";

const Body = z.object({ packId: z.enum(["starter", "popular", "mega"]) });

const MAX_PENDING_PURCHASES = 10;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const SERVER_ERROR = "Something went wrong on our side. Please try again.";

export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: "Please log in to buy credits." }, { status: 401 });
  if (viewer.profile.is_banned) return Response.json({ error: "Your account can't make purchases right now." }, { status: 403 });

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Please pick a credit pack." }, { status: 400 });

  if (!isPaddleConfigured()) {
    console.error("credits checkout: PADDLE_API_KEY is missing or malformed, see docs/SETUP.md");
    return Response.json({ error: "Payments are not available right now. Please try again later." }, { status: 503 });
  }

  const admin = createAdminClient();
  const { count, error: countError } = await admin
    .from("credit_purchases")
    .select("id", { count: "exact", head: true })
    .eq("user_id", viewer.id)
    .eq("status", "pending")
    .gte("created_at", new Date(Date.now() - RATE_WINDOW_MS).toISOString());
  if (countError) {
    console.error("credits checkout: rate check failed", countError);
    return Response.json({ error: SERVER_ERROR }, { status: 500 });
  }
  if ((count ?? 0) >= MAX_PENDING_PURCHASES) {
    return Response.json(
      { error: "You have started a lot of checkouts just now. Please wait a few minutes and try again." },
      { status: 429 },
    );
  }

  // Price comes from config only: the browser just names the pack.
  const pack = CREDIT_PACKS.find((p) => p.id === parsed.data.packId)!;
  const purchaseId = crypto.randomUUID();

  let transactionId: string;
  try {
    const txn = await paddle().transactions.create({
      currencyCode: "USD",
      customData: { purchase_id: purchaseId, user_id: viewer.id, pack_id: pack.id },
      items: [
        {
          quantity: 1,
          price: {
            name: `${pack.name} pack`,
            description: `Wishpop ${pack.name} pack, ${pack.credits} wish credits`,
            unitPrice: { amount: String(pack.priceCents), currencyCode: "USD" },
            // Stops buyers changing the quantity in checkout, which would break the amount check.
            quantity: { minimum: 1, maximum: 1 },
            product: {
              name: `Wishpop ${pack.name} pack: ${pack.credits} wish credits`,
              description: "Each credit posts one wish on Wishpop. Credits never expire.",
              taxCategory: "standard",
            },
          },
        },
      ],
    });
    transactionId = txn.id;
  } catch (err) {
    const { status, message } = describePaddleError("credits checkout", err);
    return Response.json({ error: message }, { status });
  }

  const { error } = await admin.from("credit_purchases").insert({
    id: purchaseId,
    user_id: viewer.id,
    pack_id: pack.id,
    credits: pack.credits,
    amount_cents: pack.priceCents,
    provider: "paddle",
    provider_ref: transactionId,
  });
  if (error) {
    // An unrecorded transaction could be paid with nothing to credit, so close it at Paddle.
    console.error("credits checkout: insert failed", error);
    await paddle()
      .transactions.update(transactionId, { status: "canceled" })
      .catch((err) => console.error("credits checkout: could not cancel orphan transaction", transactionId, err));
    return Response.json({ error: SERVER_ERROR }, { status: 500 });
  }

  return Response.json({ transactionId, customerEmail: viewer.email });
}
