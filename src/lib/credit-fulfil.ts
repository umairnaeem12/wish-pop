import "server-only";
import { createAdminClient } from "./supabase/admin";

export type CreditPurchase = {
  id: string;
  user_id: string;
  pack_id: string;
  credits: number;
  amount_cents: number;
  status: "pending" | "paid" | "failed";
  provider: string;
  provider_ref: string;
};

// The fields we read from a Paddle transaction. Both the API entity and the webhook payload fit this shape.
export type PaddleTransactionLike = {
  id: string;
  status: string;
  currencyCode: string;
  customData: Record<string, unknown> | null;
  items: { quantity: number; price: { unitPrice: { amount: string; currencyCode: string } } | null }[];
  // Strings in the lowest currency unit (cents), as Paddle sends them.
  details: { totals: { subtotal: string; discount: string; tax: string; total: string; currencyCode: string } | null } | null;
};

export type FulfilResult =
  | { state: "credited" | "already_credited"; purchase: CreditPurchase }
  | { state: "not_paid_yet" | "mismatch" | "closed"; purchase: CreditPurchase }
  | { state: "unknown"; purchase: null };

// "paid" means the money is captured; "completed" follows once Paddle has finished processing.
const SETTLED = new Set(["paid", "completed"]);

export async function findPurchase(transactionId: string) {
  const { data, error } = await createAdminClient()
    .from("credit_purchases")
    .select("id, user_id, pack_id, credits, amount_cents, status, provider, provider_ref")
    .eq("provider_ref", transactionId)
    .maybeSingle<CreditPurchase>();
  if (error) throw new Error(`findPurchase: ${error.message}`);
  return data;
}

// Pre-tax amount in cents. Paddle may add tax on top, or carve it out with inclusive pricing, so totals would not match.
function itemAmountCents(txn: PaddleTransactionLike) {
  let cents = 0;
  for (const item of txn.items) {
    if (!item.price || item.price.unitPrice.currencyCode !== "USD") return null;
    const unit = Number(item.price.unitPrice.amount);
    if (!Number.isInteger(unit)) return null;
    cents += unit * item.quantity;
  }
  return cents;
}

function mismatchReason(txn: PaddleTransactionLike, purchase: CreditPurchase) {
  const data = txn.customData ?? {};
  if (data.purchase_id !== purchase.id) return "custom_data.purchase_id";
  if (data.user_id !== purchase.user_id) return "custom_data.user_id";
  if (data.pack_id !== purchase.pack_id) return "custom_data.pack_id";
  if (txn.currencyCode !== "USD") return `currency ${txn.currencyCode}`;
  const cents = itemAmountCents(txn);
  if (cents !== purchase.amount_cents) return `item amount ${cents ?? "unreadable"} vs ${purchase.amount_cents}`;
  return totalsProblem(txn, purchase.amount_cents);
}

// A discount code or a changed line would show here even when the unit price looks right.
function totalsProblem(txn: PaddleTransactionLike, priceCents: number) {
  const totals = txn.details?.totals;
  if (!totals) return "totals missing";
  if (totals.currencyCode !== "USD") return `totals currency ${totals.currencyCode}`;
  const discount = Number(totals.discount);
  if (discount !== 0) return `discount ${totals.discount}`;
  const subtotal = Number(totals.subtotal);
  if (subtotal === priceCents) return null;
  // Tax-inclusive pricing carves tax out of the subtotal; the buyer still paid exactly the pack price.
  if (subtotal + Number(totals.tax) === priceCents && Number(totals.total) === priceCents) return null;
  return `subtotal ${totals.subtotal} vs ${priceCents}`;
}

// One admin notification per transaction, however many webhooks and confirm calls see the mismatch.
async function flagOnce(transactionId: string, reason: string) {
  const admin = createAdminClient();
  const guardId = `flag:${transactionId}`;
  const { error: guardError } = await admin.from("payment_events").insert({ id: guardId, type: "credit_flag", provider: "paddle" });
  if (guardError) {
    if (guardError.code === "23505") return;
    throw new Error(`flag guard: ${guardError.message}`);
  }
  const { error } = await admin.rpc("flag_credit_purchase", { p_ref: transactionId, p_reason: reason });
  if (error) {
    // Let the next attempt try again.
    await admin.from("payment_events").delete().eq("id", guardId);
    throw new Error(`flag_credit_purchase: ${error.message}`);
  }
}

// Shared by the confirm endpoint and the webhook. Safe to run any number of times:
// complete_credit_purchase only flips a row that is not already paid.
export async function fulfilTransaction(txn: PaddleTransactionLike): Promise<FulfilResult> {
  const purchase = await findPurchase(txn.id);
  if (!purchase) return { state: "unknown", purchase: null };
  if (purchase.status === "paid") return { state: "already_credited", purchase };
  // Cancelled or refunded. complete_credit_purchase would flip it back to paid, so stop here.
  if (purchase.status === "failed") return { state: "closed", purchase };
  if (!SETTLED.has(txn.status)) return { state: "not_paid_yet", purchase };

  const reason = mismatchReason(txn, purchase);
  if (reason) {
    console.error(`credit fulfil: transaction ${txn.id} does not match purchase ${purchase.id} (${reason}), not crediting`);
    await flagOnce(txn.id, reason);
    return { state: "mismatch", purchase };
  }

  const { data, error } = await createAdminClient().rpc("complete_credit_purchase", { p_ref: txn.id });
  if (error) throw new Error(`complete_credit_purchase: ${error.message}`);
  return { state: data === true ? "credited" : "already_credited", purchase };
}

export async function failPurchase(transactionId: string) {
  const { error } = await createAdminClient().rpc("fail_credit_purchase", { p_ref: transactionId });
  if (error) throw new Error(`fail_credit_purchase: ${error.message}`);
}

// Refunds and chargebacks. Returns true when credits were taken back.
export async function refundPurchase(transactionId: string) {
  const { data, error } = await createAdminClient().rpc("refund_credit_purchase", { p_ref: transactionId });
  if (error) throw new Error(`refund_credit_purchase: ${error.message}`);
  if (data === true) return true;
  // Refunded before it was ever credited, so close it and a late paid event cannot credit it.
  await failPurchase(transactionId);
  return false;
}
