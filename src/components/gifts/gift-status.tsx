import { LAPSED_DETAILS_DAYS } from "@/lib/config";
import type { Gift, GiftStatus } from "@/lib/types";

// Expiry is applied lazily in the database, so a pledged row past its deadline is shown as expired.
export function giftStatusOf(gift: Pick<Gift, "status" | "expires_at">, now = Date.now()): GiftStatus {
  if (gift.status === "pledged" && Date.parse(gift.expires_at) <= now) return "expired";
  return gift.status;
}

// Same window as gift_payout_methods, so we never ask for details the database would refuse.
export function canSeePayoutDetails(gift: Pick<Gift, "status" | "expires_at">, now = Date.now()) {
  if (gift.status === "sent" || gift.status === "not_received") return true;
  if (gift.status !== "pledged" && gift.status !== "expired") return false;
  return Date.parse(gift.expires_at) > now - LAPSED_DETAILS_DAYS * 86_400_000;
}

// Confetti only for a fresh confirmation, so it does not burst on every later visit.
export function receivedRecently(gift: Pick<Gift, "received_at">, now = Date.now()) {
  return !!gift.received_at && now - Date.parse(gift.received_at) < 86_400_000;
}

export const GIFT_STATUS: Record<GiftStatus, { label: string; emoji: string; color: string }> = {
  pledged: { label: "Promised", emoji: "🤝", color: "var(--color-sunny)" },
  sent: { label: "Sent", emoji: "📨", color: "var(--color-sky)" },
  received: { label: "Received", emoji: "🎉", color: "var(--color-mint)" },
  not_received: { label: "Not received", emoji: "🔎", color: "var(--color-tangerine)" },
  expired: { label: "Lapsed", emoji: "⌛", color: "var(--color-cloud)" },
  cancelled: { label: "Cancelled", emoji: "✖️", color: "var(--color-cloud)" },
};

export function GiftStatusBadge({ status }: { status: GiftStatus }) {
  const s = GIFT_STATUS[status];
  return (
    <span
      data-gift-status={status}
      className="inline-flex items-center gap-1 rounded-full border-2 border-ink px-2.5 py-0.5 text-xs font-extrabold tracking-wide text-ink"
      style={{ backgroundColor: s.color }}
    >
      <span aria-hidden="true">{s.emoji}</span> {s.label}
    </span>
  );
}
