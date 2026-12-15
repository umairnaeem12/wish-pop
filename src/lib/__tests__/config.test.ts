import { describe, expect, it } from "vitest";
import { CREDIT_PACKS, PAYOUT_COUNTRIES, canReceivePayouts, categoryOf, countryFlag, countryName } from "../config";

describe("canReceivePayouts", () => {
  it("accepts launch countries in any case", () => {
    expect(canReceivePayouts("US")).toBe(true);
    expect(canReceivePayouts("gb")).toBe(true);
    expect(canReceivePayouts("DE")).toBe(true);
  });

  it("rejects countries outside the launch list and empty values", () => {
    expect(canReceivePayouts("PK")).toBe(false);
    expect(canReceivePayouts("NG")).toBe(false);
    expect(canReceivePayouts(null)).toBe(false);
    expect(canReceivePayouts(undefined)).toBe(false);
    expect(canReceivePayouts("")).toBe(false);
  });

  it("covers the US, Canada, UK, Switzerland and all 30 EEA countries", () => {
    expect(PAYOUT_COUNTRIES).toHaveLength(34);
    expect(new Set(PAYOUT_COUNTRIES).size).toBe(PAYOUT_COUNTRIES.length);
  });
});

describe("credit packs", () => {
  it("match the agreed prices", () => {
    expect(CREDIT_PACKS.map((p) => [p.id, p.credits, p.priceCents])).toEqual([
      ["mini", 3, 100],
      ["popular", 10, 300],
      ["super", 20, 500],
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
