import { describe, expect, it } from "vitest";
import { formatUsd, grantAmountProblem, percentRaised } from "../money";

describe("grantAmountProblem", () => {
  it("accepts the full remaining amount and normal partial gifts", () => {
    expect(grantAmountProblem(5000, 5000)).toBeNull();
    expect(grantAmountProblem(1000, 5000)).toBeNull();
    expect(grantAmountProblem(4900, 5000)).toBeNull();
  });

  it("rejects gifts that would leave less than the minimum behind", () => {
    expect(grantAmountProblem(490, 500)).toBe("Give $5.00 to finish it, or at most $4.00.");
    expect(grantAmountProblem(4950, 5000)).toMatch(/at most \$49\.00/);
  });

  it("only allows finishing when less than two minimums are left", () => {
    expect(grantAmountProblem(100, 150)).toBe("Give $1.50 to finish this wish.");
    expect(grantAmountProblem(150, 150)).toBeNull();
  });

  it("allows a tiny last gift when that is all that is left", () => {
    expect(grantAmountProblem(40, 40)).toBeNull();
    expect(grantAmountProblem(30, 40)).toMatch(/smallest gift is \$0\.40/);
  });

  it("rejects too much, too little and nothing left", () => {
    expect(grantAmountProblem(6000, 5000)).toMatch(/Only \$50\.00/);
    expect(grantAmountProblem(50, 5000)).toMatch(/smallest gift is \$1\.00/);
    expect(grantAmountProblem(100, 0)).toMatch(/fully granted/);
  });
});

describe("formatUsd", () => {
  it("formats cents as dollars", () => {
    expect(formatUsd(5000)).toBe("$50.00");
    expect(formatUsd(123456)).toBe("$1,234.56");
  });

  it("drops cents for whole dollars when compact", () => {
    expect(formatUsd(5000, { compact: true })).toBe("$50");
    expect(formatUsd(5050, { compact: true })).toBe("$50.50");
  });
});

describe("percentRaised", () => {
  it("rounds and caps at 100", () => {
    expect(percentRaised(0, 1000)).toBe(0);
    expect(percentRaised(333, 1000)).toBe(33);
    expect(percentRaised(1500, 1000)).toBe(100);
  });

  it("treats a zero goal as 0%", () => {
    expect(percentRaised(500, 0)).toBe(0);
  });
});
