import { describe, expect, it } from "vitest";
import {
  CREDIT_PACKS,
  MAX_PAYOUT_METHODS,
  PAYOUT_KINDS,
  PAYOUT_REGIONS,
  PLEDGE_HOURS,
  categoryOf,
  cityIsOtherCountry,
  countryFlag,
  countryName,
  payoutKindOf,
  payoutKindsByRegion,
  payoutKindsFor,
} from "../config";

describe("payout kinds", () => {
  it("cover every region, each with a hint and real country codes", () => {
    const ids = PAYOUT_KINDS.map((k) => k.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(40);
    expect(ids.at(-1)).toBe("other");
    for (const k of PAYOUT_KINDS) {
      expect(k.hint.length).toBeGreaterThan(5);
      const countries: readonly string[] = "countries" in k ? k.countries : [];
      for (const c of countries) expect(countryName(c), `${k.id} ${c}`).not.toBe(c);
    }
    for (const r of PAYOUT_REGIONS) expect(PAYOUT_KINDS.some((k) => "region" in k && k.region === r.id)).toBe(true);
  });

  it("falls back to other for unknown kinds", () => {
    expect(payoutKindOf("jazzcash").label).toBe("JazzCash");
    expect(payoutKindOf("pix").label).toBe("PIX");
    expect(payoutKindOf("carrier_pigeon").id).toBe("other");
  });

  it("put the wisher's own country first", () => {
    const pk = payoutKindsFor("PK");
    expect(pk.local.map((k) => k.id)).toEqual(["jazzcash", "easypaisa"]);
    expect(pk.worldwide.map((k) => k.id)).toEqual(["paypal", "wise", "payoneer", "bank", "western_union", "mobile_money", "other"]);
    expect(pk.rest.flatMap((r) => r.kinds).some((k) => k.id === "jazzcash")).toBe(false);
    expect(payoutKindsFor("ke").local.map((k) => k.id)).toEqual(["mpesa", "airtel_money"]);
    expect(payoutKindsFor("US").local.map((k) => k.id)).toEqual(["venmo", "cashapp", "zelle"]);
  });

  it("show only worldwide methods first without a country, and lose none", () => {
    const none = payoutKindsFor(null);
    expect(none.local).toEqual([]);
    const all = [...none.worldwide, ...none.rest.flatMap((r) => r.kinds)].map((k) => k.id).sort();
    expect(all).toEqual(PAYOUT_KINDS.map((k) => k.id).sort());
    const grouped = payoutKindsByRegion().flatMap((g) => g.kinds).map((k) => k.id).sort();
    expect(grouped).toEqual(all);
  });

  it("keeps the agreed limits", () => {
    expect(PLEDGE_HOURS).toBe(48);
    expect(MAX_PAYOUT_METHODS).toBe(5);
  });
});

describe("credit packs", () => {
  it("match the agreed prices", () => {
    expect(CREDIT_PACKS.map((p) => [p.id, p.credits, p.priceCents])).toEqual([
      ["starter", 10, 300],
      ["popular", 20, 500],
      ["mega", 50, 1000],
    ]);
  });
});

describe("country helpers", () => {
  it("names and flags countries", () => {
    expect(countryName("US")).toBe("United States");
    expect(countryFlag("GB")).toBe("🇬🇧");
    expect(countryFlag(null)).toBe("🌍");
  });

  it("falls back to the other category for unknown ids", () => {
    expect(categoryOf("nope").id).toBe("other");
    expect(categoryOf("health").id).toBe("health");
  });
});

describe("cityIsOtherCountry", () => {
  it("flags another country typed as the city, in any case or spacing", () => {
    expect(cityIsOtherCountry("Pakistan", "GB")).toBe(true);
    expect(cityIsOtherCountry("  pakistan ", "GB")).toBe(true);
  });

  it("allows real cities, an empty box and city-states in their own country", () => {
    expect(cityIsOtherCountry("Lahore", "PK")).toBe(false);
    expect(cityIsOtherCountry("", "PK")).toBe(false);
    expect(cityIsOtherCountry("Singapore", "SG")).toBe(false);
  });
});
