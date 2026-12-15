import type Stripe from "stripe";
import { failCheckoutSession, fulfilCheckoutSession, syncConnectedAccount } from "@/lib/fulfil";
import { stripe } from "@/lib/stripe-service";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Platform events and connected-account events arrive on separate endpoints with their own secrets.
function verify(body: string, signature: string): Stripe.Event | null {
  const secrets = [process.env.STRIPE_WEBHOOK_SECRET, process.env.STRIPE_CONNECT_WEBHOOK_SECRET].filter(Boolean) as string[];
  for (const secret of secrets) {
    try {
      return stripe().webhooks.constructEvent(body, signature, secret);
    } catch {
      // try the next secret
    }
  }
  return null;
}

async function handle(event: Stripe.Event) {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      await fulfilCheckoutSession(event.data.object);
      return true;
    case "checkout.session.async_payment_failed":
    case "checkout.session.expired":
      await failCheckoutSession(event.data.object);
      return true;
    case "account.updated":
      await syncConnectedAccount(event.data.object);
      return true;
    default:
      return false;
  }
}

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) return Response.json({ error: "Missing stripe-signature header" }, { status: 400 });

  const body = await request.text();
  const event = verify(body, signature);
  if (!event) return Response.json({ error: "Invalid signature" }, { status: 400 });

  const admin = createAdminClient();
  const { error: insertError } = await admin.from("stripe_events").insert({ id: event.id, type: event.type });
  if (insertError) {
    if (insertError.code === "23505") return Response.json({ received: true, duplicate: true });
    console.error("stripe webhook: could not record event", insertError);
    return Response.json({ error: "Could not record event" }, { status: 500 });
  }

  try {
    const handled = await handle(event);
    if (!handled) console.info(`stripe webhook: ignored ${event.type}`);
  } catch (err) {
    console.error(`stripe webhook: ${event.type} failed`, err);
    // Forget the event so Stripe's retry runs it again.
    await admin.from("stripe_events").delete().eq("id", event.id);
    return Response.json({ error: "Handler failed" }, { status: 500 });
  }

  return Response.json({ received: true });
}
