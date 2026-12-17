import { describe, expect, it } from "vitest";
import { nextFromRedirect, safeNext } from "../safe-next";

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

describe("nextFromRedirect", () => {
  const origin = "https://wishpop.example";

  it("unwraps the callback URL Supabase passes as RedirectTo", () => {
    // The outer query has already been decoded once by the time the route reads it.
    expect(nextFromRedirect(`${origin}/auth/callback?next=/settings?reset=1`, origin)).toBe("/settings?reset=1");
    expect(nextFromRedirect(`${origin}/auth/callback?next=%2Fwishes%2Fnew`, origin)).toBe("/wishes/new");
  });

  it("keeps a plain same-origin page and a bare path", () => {
    expect(nextFromRedirect(`${origin}/credits`, origin)).toBe("/credits");
    expect(nextFromRedirect("/dashboard#gifts", origin)).toBe("/dashboard#gifts");
  });

  it("falls back for another site, a bad inner next, or nothing", () => {
    expect(nextFromRedirect("https://evil.com/auth/callback?next=/settings", origin)).toBe("/dashboard");
    expect(nextFromRedirect(`${origin}/auth/callback?next=//evil.com`, origin)).toBe("/dashboard");
    expect(nextFromRedirect(`${origin}/auth/callback`, origin)).toBe("/dashboard");
    expect(nextFromRedirect("", origin)).toBe("/dashboard");
    expect(nextFromRedirect("not a url", origin)).toBe("/dashboard");
  });
});
