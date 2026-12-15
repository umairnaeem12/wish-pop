import { describe, expect, it } from "vitest";
import { safeNext } from "../safe-next";

describe("safeNext", () => {
  it.each([
    "/\t/evil.com",
    "/\n/evil.com",
    "/\r/evil.com",
    "//evil.com",
    "/\\evil.com",
    "https://evil.com",
    "evil.com",
    "javascript:alert(1)",
    "",
  ])("falls back for %j", (input) => {
    expect(safeNext(input)).toBe("/dashboard");
  });

  it("falls back for null and undefined", () => {
    expect(safeNext(null)).toBe("/dashboard");
    expect(safeNext(undefined, "/")).toBe("/");
  });

  it("keeps same-site paths with query and hash", () => {
    expect(safeNext("/dashboard?x=1#y")).toBe("/dashboard?x=1#y");
    expect(safeNext("/wish/abc")).toBe("/wish/abc");
  });
});
