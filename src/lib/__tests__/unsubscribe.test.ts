import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { unsubscribeToken, unsubscribeUrl, verifyUnsubscribe } from "../email/unsubscribe";

vi.mock("server-only", () => ({}));

const USER = "6f1c2b9e-1111-4a2b-9c3d-000000000001";
const OTHER = "6f1c2b9e-1111-4a2b-9c3d-000000000002";

describe("unsubscribe links", () => {
  beforeAll(() => {
    vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_unit_test_only");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://wishpop.test");
  });
  afterAll(() => vi.unstubAllEnvs());

  it("accepts the token made for that user", () => {
    expect(verifyUnsubscribe(USER, unsubscribeToken(USER))).toBe(true);
  });

  it("rejects another user's token, a tampered token and missing values", () => {
    const token = unsubscribeToken(USER);
    expect(verifyUnsubscribe(OTHER, token)).toBe(false);
    expect(verifyUnsubscribe(USER, `${token.slice(0, -1)}${token.endsWith("A") ? "B" : "A"}`)).toBe(false);
    expect(verifyUnsubscribe(USER, token.slice(1))).toBe(false);
    expect(verifyUnsubscribe(USER, "")).toBe(false);
    expect(verifyUnsubscribe(null, token)).toBe(false);
    expect(verifyUnsubscribe(USER, null)).toBe(false);
  });

  it("changes when the secret key changes", () => {
    const before = unsubscribeToken(USER);
    vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_rotated");
    expect(verifyUnsubscribe(USER, before)).toBe(false);
    vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_unit_test_only");
    expect(verifyUnsubscribe(USER, before)).toBe(true);
  });

  it("builds an absolute link with the user and token", () => {
    const url = new URL(unsubscribeUrl(USER));
    expect(url.origin).toBe("https://wishpop.test");
    expect(url.pathname).toBe("/api/email/unsubscribe");
    expect(url.searchParams.get("u")).toBe(USER);
    expect(verifyUnsubscribe(USER, url.searchParams.get("t"))).toBe(true);
  });

  it("fails closed without a secret key", () => {
    const token = unsubscribeToken(USER);
    vi.stubEnv("SUPABASE_SECRET_KEY", "");
    expect(verifyUnsubscribe(USER, token)).toBe(false);
    vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_unit_test_only");
  });
});
