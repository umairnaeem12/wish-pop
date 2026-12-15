import "server-only";
import type Stripe from "stripe";
import { createAdminClient } from "./supabase/admin";
import { stripe } from "./stripe-service";

export type CheckoutOutcome = {
  status: "paid" | "processing" | "failed" | "open";
  kind: "credits" | "grant" | null;
  credits?: number;
  wishId?: string;
};

// The grant row is reserved before the Stripe session exists, so make sure it carries the real session id.
async function linkReservedGrant(session: Stripe.Checkout.Session) {
  const grantId = session.metadata?.grant_id;
  if (!grantId) return;
  const { error } = await createAdminClient()
    .from("grants")
    .update({ stripe_checkout_session_id: session.id })
    .eq("id", grantId)
    .like("stripe_checkout_session_id", "reserved_%");
  if (error) throw new Error(`linkReservedGrant: ${error.message}`);
}

// Called from the webhook and from return pages. Both paths are safe to repeat:
// the database functions only flip a pending row once.
export async function fulfilCheckoutSession(session: Stripe.Checkout.Session): Promise<CheckoutOutcome> {
  const kind = (session.metadata?.kind ?? null) as CheckoutOutcome["kind"];
  const wishId = session.metadata?.wish_id;
  const admin = createAdminClient();
  if (kind === "grant") await linkReservedGrant(session);

  if (session.status === "expired") {
    await failCheckoutSession(session);
    return { status: "failed", kind, wishId };
  }
  if (session.status === "open") return { status: "open", kind, wishId };

  if (session.payment_status === "unpaid") {
    // Finished with a bank debit that has not cleared: keep the amount held on the wish.
    if (kind === "grant") {
      const { error } = await admin.rpc("mark_grant_awaiting", { p_session_id: session.id });
      if (error) throw new Error(`mark_grant_awaiting: ${error.message}`);
    }
    return { status: "processing", kind, wishId };
  }

  if (kind === "credits") {
    const { error } = await admin.rpc("complete_credit_purchase", { p_session_id: session.id });
    if (error) throw new Error(`complete_credit_purchase: ${error.message}`);
    return { status: "paid", kind, credits: Number(session.metadata?.credits ?? 0) };
  }

  if (kind === "grant") {
    const paymentIntent =
      typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? null);
    const { error } = await admin.rpc("complete_grant", {
      p_session_id: session.id,
      p_payment_intent_id: paymentIntent,
    });
    if (error) throw new Error(`complete_grant: ${error.message}`);
    return { status: "paid", kind, wishId };
  }

  return { status: "paid", kind: null };
}

export async function failCheckoutSession(session: Stripe.Checkout.Session) {
  if (session.metadata?.kind === "grant") await linkReservedGrant(session);
  const { error } = await createAdminClient().rpc("fail_checkout", { p_session_id: session.id });
  if (error) throw new Error(`fail_checkout: ${error.message}`);
}

// Looks a session up at Stripe (never trusting the URL alone) and fulfils it.
// With expectedUserId, the session must belong to that user.
export async function verifyCheckoutSession(sessionId: string, expectedUserId?: string): Promise<CheckoutOutcome | null> {
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return null;
  try {
    const session = await stripe().checkout.sessions.retrieve(sessionId);
    if (expectedUserId && session.metadata?.user_id !== expectedUserId) return null;
    return await fulfilCheckoutSession(session);
  } catch (err) {
    console.error("verifyCheckoutSession failed", err);
    return null;
  }
}

// Mirrors a connected account's payout readiness onto the wisher's profile.
export async function syncConnectedAccount(account: Stripe.Account) {
  const ready = Boolean(account.payouts_enabled && account.capabilities?.transfers === "active");
  const { error } = await createAdminClient()
    .from("profiles")
    .update({ payouts_enabled: ready })
    .eq("stripe_account_id", account.id);
  if (error) throw new Error(`syncConnectedAccount: ${error.message}`);
  return ready;
}
