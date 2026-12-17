export type LedgerReason = "signup_bonus" | "purchase" | "post_wish" | "thank_you_bonus" | "admin_adjust";

export type LedgerEntry = {
  id: number;
  delta: number;
  reason: LedgerReason;
  ref_id: string | null;
  created_at: string;
};

export type CreditHistoryRow = LedgerEntry & {
  label: string;
  wishId: string | null;
  balanceAfter: number;
};

function describe(entry: LedgerEntry, wishTitles: Map<string, string>): { label: string; wishId: string | null } {
  const wishId = entry.ref_id && wishTitles.has(entry.ref_id) ? entry.ref_id : null;
  const title = wishId ? wishTitles.get(wishId) : null;
  switch (entry.reason) {
    case "signup_bonus":
      return { label: "Free starter credit", wishId: null };
    case "purchase":
      return { label: "Bought a credit pack", wishId: null };
    case "post_wish":
      return { label: title ? `Posted “${title}”` : "Posted a wish", wishId };
    case "thank_you_bonus":
      return { label: title ? `Thank-you note on “${title}”` : "Posted a thank-you note", wishId };
    case "admin_adjust":
      if (entry.ref_id?.startsWith("refund:")) return { label: "Credit pack refunded", wishId: null };
      return { label: entry.delta > 0 ? "Added by the Wishpop team" : "Removed by the Wishpop team", wishId: null };
  }
}

// Entries come newest first. The ledger and profiles.credits move together inside the same
// database functions, so walking back from the current balance gives the balance after each row.
export function buildCreditHistory(entries: LedgerEntry[], currentBalance: number, wishTitles: Map<string, string>): CreditHistoryRow[] {
  let balance = currentBalance;
  return entries.map((entry) => {
    const row = { ...entry, ...describe(entry, wishTitles), balanceAfter: balance };
    balance -= entry.delta;
    return row;
  });
}
