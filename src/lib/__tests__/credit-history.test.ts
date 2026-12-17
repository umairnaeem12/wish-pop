import { describe, expect, it } from "vitest";
import { buildCreditHistory, type LedgerEntry } from "../credit-history";

const WISH_A = "11111111-1111-4111-8111-111111111111";
const WISH_B = "22222222-2222-4222-8222-222222222222";

function entry(id: number, delta: number, reason: LedgerEntry["reason"], ref_id: string | null): LedgerEntry {
  return { id, delta, reason, ref_id, created_at: new Date(2026, 11, id).toISOString() };
}

describe("buildCreditHistory", () => {
  // Starter credit, a wish, a 10 pack, another wish: the case that read as "10 credits but I have 9".
  const entries = [
    entry(4, -1, "post_wish", WISH_B),
    entry(3, 10, "purchase", "txn_1"),
    entry(2, -1, "post_wish", WISH_A),
    entry(1, 1, "signup_bonus", "user"),
  ];
  const titles = new Map([
    [WISH_A, "A laptop"],
    [WISH_B, "A thailand trip"],
  ]);

  it("walks the balance back from the current total", () => {
    expect(buildCreditHistory(entries, 9, titles).map((r) => r.balanceAfter)).toEqual([9, 10, 0, 1]);
  });

  it("names each change and links posted wishes", () => {
    const rows = buildCreditHistory(entries, 9, titles);
    expect(rows.map((r) => r.label)).toEqual(["Posted “A thailand trip”", "Bought a credit pack", "Posted “A laptop”", "Free starter credit"]);
    expect(rows.map((r) => r.wishId)).toEqual([WISH_B, null, WISH_A, null]);
  });

  it("falls back when the wish is gone and tells refunds from team changes", () => {
    const rows = buildCreditHistory(
      [entry(3, -10, "admin_adjust", "refund:txn_1"), entry(2, 2, "admin_adjust", "admin:x:y"), entry(1, -1, "post_wish", WISH_A)],
      0,
      new Map(),
    );
    expect(rows.map((r) => r.label)).toEqual(["Credit pack refunded", "Added by the Wishpop team", "Posted a wish"]);
    expect(rows[2].wishId).toBeNull();
  });
});
