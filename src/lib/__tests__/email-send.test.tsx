import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const resendSend = vi.fn();
vi.mock("resend", () => ({
  Resend: class {
    emails = { send: resendSend };
  },
}));

import { formatFrom, isReservedAddress, sendEmail } from "../email/send";
import { MagicLinkEmail } from "../../emails/magic-link";

describe("sendEmail", () => {
  beforeEach(() => {
    resendSend.mockReset();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("logs the email instead of sending when there is no key", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("EMAIL_FROM", "Wishpop <hello@example.com>");
    const info = vi.spyOn(console, "info").mockImplementation(() => {});

    const result = await sendEmail({ to: "ada@example.com", subject: "Your Wishpop sign-in link", react: <MagicLinkEmail url="https://example.com/go" /> });

    expect(result).toEqual({ ok: true, id: null });
    expect(resendSend).not.toHaveBeenCalled();
    const logged = info.mock.calls.flat().join("\n");
    expect(logged).toContain("ada@example.com");
    expect(logged).toContain("Your Wishpop sign-in link");
    expect(logged).toContain("Sign in to Wishpop");
    expect(logged).toContain("https://example.com/go");
  });

  it("sends HTML and plain text with a display name", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_123");
    vi.stubEnv("EMAIL_FROM", "hello@example.com");
    resendSend.mockResolvedValue({ data: { id: "email_1" }, error: null });

    // Resend is mocked, so this domain is never contacted.
    const result = await sendEmail({ to: "ada@inbox.wishpop-test-user.net", subject: "Hi", react: <MagicLinkEmail url="https://example.com/go" />, headers: { "X-Test": "1" } });

    expect(result).toEqual({ ok: true, id: "email_1" });
    const payload = resendSend.mock.calls[0][0];
    expect(payload.from).toBe("Wishpop <hello@example.com>");
    expect(payload.html).toContain("<html");
    expect(payload.text).toContain("Sign in to Wishpop");
    expect(payload.headers).toEqual({ "X-Test": "1" });
  });

  it("returns the error and never throws when Resend fails", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_123");
    vi.stubEnv("EMAIL_FROM", "Wishpop <hello@example.com>");
    vi.spyOn(console, "error").mockImplementation(() => {});
    resendSend.mockResolvedValueOnce({ data: null, error: { name: "validation_error", message: "bad from" } });
    expect(await sendEmail({ to: "a@inbox.wishpop-test-user.net", subject: "Hi", react: <MagicLinkEmail url="https://example.com" /> })).toEqual({ ok: false, error: "bad from" });

    resendSend.mockRejectedValueOnce(new Error("network down"));
    expect(await sendEmail({ to: "a@inbox.wishpop-test-user.net", subject: "Hi", react: <MagicLinkEmail url="https://example.com" /> })).toEqual({ ok: false, error: "network down" });
  });

  it("never sends to reserved test domains, even with a key", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_123");
    vi.stubEnv("EMAIL_FROM", "Wishpop <hello@example.com>");
    vi.spyOn(console, "info").mockImplementation(() => {});
    expect(await sendEmail({ to: "e2e-granter-abc@example.com", subject: "Hi", react: <MagicLinkEmail url="https://example.com" /> })).toEqual({ ok: true, id: null });
    expect(resendSend).not.toHaveBeenCalled();
  });
});

describe("isReservedAddress", () => {
  it("matches the RFC 2606 test domains only", () => {
    for (const to of ["a@example.com", "a@EXAMPLE.org", "a@example.net", "a@mail.test", "a@x.invalid", "a@shop.example", "a@dev.localhost"]) {
      expect(isReservedAddress(to)).toBe(true);
    }
    for (const to of ["a@gmail.com", "a@myexample.com", "a@example.com.pk", "a@testing.io"]) {
      expect(isReservedAddress(to)).toBe(false);
    }
  });
});

describe("formatFrom", () => {
  it("keeps or adds a display name", () => {
    expect(formatFrom("Wishpop <hello@example.com>")).toBe("Wishpop <hello@example.com>");
    expect(formatFrom('"Wishpop Team" <hello@example.com>')).toBe("Wishpop Team <hello@example.com>");
    expect(formatFrom("hello@example.com")).toBe("Wishpop <hello@example.com>");
    expect(formatFrom("not an address")).toBeNull();
    expect(formatFrom("")).toBeNull();
  });
});
