import { EventName, type AdjustmentAction, type EventEntity } from "@paddle/paddle-node-sdk";
import { failPurchase, fulfilTransaction, refundPurchase } from "@/lib/credit-fulfil";
import { paddleWebhookSecret, verifyWebhook, webhookSecretProblem } from "@/lib/paddle-service";
import { createAdminClient } from "@/lib/supabase/admin";

// A chargeback_warning can still be reversed, and taking credits back cannot, so only settled money back counts.
const MONEY_BACK = new Set<AdjustmentAction>(["refund", "chargeback"]);

async function handle(event: EventEntity) {
  switch (event.eventType) {
    case EventName.TransactionCompleted:
    case EventName.TransactionPaid: {
      const result = await fulfilTransaction(event.data);
      // Other products on the same Paddle account land here too; they are not ours to credit.
      if (result.state === "unknown") console.info(`paddle webhook: ${event.eventType} for unknown transaction ${event.data.id}`);
      return true;
    }
    case EventName.TransactionCanceled:
      await failPurchase(event.data.id);
      return true;
    case EventName.AdjustmentCreated:
    case EventName.AdjustmentUpdated: {
      const adjustment = event.data;
      if (!MONEY_BACK.has(adjustment.action) || adjustment.status !== "approved") return false;
      const taken = await refundPurchase(adjustment.transactionId);
      console.info(`paddle webhook: ${adjustment.action} ${adjustment.id} on ${adjustment.transactionId}, credits taken back: ${taken}`);
      return true;
    }
    default:
      return false;
  }
}

export async function POST(request: Request) {
  const signature = request.headers.get("paddle-signature");
  if (!signature) return Response.json({ error: "Missing paddle-signature header" }, { status: 400 });
  if (!paddleWebhookSecret()) {
    // 5xx so Paddle keeps retrying until the secret is configured.
    console.error("paddle webhook: PADDLE_WEBHOOK_SECRET is not set, cannot verify notifications");
    return Response.json({ error: "Webhook not configured" }, { status: 503 });
  }

  // The signature covers the exact bytes Paddle sent, so verify the raw text before any parsing.
  const body = await request.text();
  const event = await verifyWebhook(body, signature);
  if (!event) {
    const problem = webhookSecretProblem();
    console.warn(
      problem
        ? `paddle webhook: signature check failed. ${problem}.`
        : "paddle webhook: signature check failed. If real notifications fail too, check PADDLE_WEBHOOK_SECRET matches this destination and the server clock is right.",
    );
    return Response.json({ error: "Invalid signature" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: seen, error: seenError } = await admin.from("payment_events").select("id").eq("id", event.eventId).maybeSingle();
  if (seenError) {
    console.error("paddle webhook: could not check for a duplicate", seenError);
    return Response.json({ error: "Could not check event" }, { status: 500 });
  }
  if (seen) return Response.json({ received: true, duplicate: true });

  try {
    const handled = await handle(event);
    if (!handled) console.info(`paddle webhook: ignored ${event.eventType}`);
  } catch (err) {
    // Nothing is recorded yet, so Paddle's retry runs the handler again.
    console.error(`paddle webhook: ${event.eventType} failed`, err);
    return Response.json({ error: "Handler failed" }, { status: 500 });
  }

  // Recorded only after handling succeeds. Handlers are idempotent, so a parallel delivery is harmless.
  const { error: insertError } = await admin
    .from("payment_events")
    .insert({ id: event.eventId, type: event.eventType, provider: "paddle" });
  if (insertError) {
    if (insertError.code === "23505") return Response.json({ received: true, duplicate: true });
    console.error("paddle webhook: handled but could not record event", insertError);
    return Response.json({ error: "Could not record event" }, { status: 500 });
  }

  return Response.json({ received: true });
}
