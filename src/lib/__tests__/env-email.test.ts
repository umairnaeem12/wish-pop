import { afterEach, describe, expect, it, vi } from "vitest";
import { emailProblems } from "../env";

const KEY = "re_123456789_abcdefghijklmnop";
const FROM = "Wishpop <hello@wishpop.example>";

describe("emailProblems", () => {
  it("accepts a key and a named sender", () => {
    expect(emailProblems({ apiKey: KEY, from: FROM, live: true })).toEqual([]);
  });

  it("stays quiet in local development with neither set", () => {
    expect(emailProblems({ apiKey: "", from: "", live: false })).toEqual([]);
  });

  it("flags both when live keys are in use", () => {
    const problems = emailProblems({ apiKey: "", from: "", live: true });
    expect(problems).toHaveLength(2);
    expect(problems[0]).toMatch(/^RESEND_API_KEY is empty/);
    expect(problems[1]).toMatch(/^EMAIL_FROM is empty/);
  });

  it("flags the missing half when only one is set", () => {
    expect(emailProblems({ apiKey: KEY, from: "", live: false })).toEqual([expect.stringMatching(/^EMAIL_FROM is empty/)]);
    expect(emailProblems({ apiKey: "", from: FROM, live: false })).toEqual([expect.stringMatching(/^RESEND_API_KEY is empty/)]);
  });

  it("names a key without the re_ prefix", () => {
    expect(emailProblems({ apiKey: "sk_live_nope", from: FROM, live: false })).toEqual([expect.stringMatching(/RESEND_API_KEY should start with re_/)]);
  });

  it("names values pasted into the wrong variable", () => {
    const problems = emailProblems({ apiKey: FROM, from: KEY, live: false });
    expect(problems).toContainEqual(expect.stringMatching(/RESEND_API_KEY holds an email address/));
    expect(problems).toContainEqual(expect.stringMatching(/EMAIL_FROM holds the Resend API key/));
  });

  it("asks for a display name on a bare address", () => {
    expect(emailProblems({ apiKey: KEY, from: "hello@wishpop.example", live: false })).toEqual([
      expect.stringMatching(/EMAIL_FROM needs a display name/),
    ]);
  });

  it("rejects senders that are not Name <address@domain>", () => {
    for (const from of ["Wishpop", "Wishpop <hello>", "<hello@wishpop.example>", "Wishpop hello@wishpop.example"]) {
      expect(emailProblems({ apiKey: KEY, from, live: false })).toEqual([expect.stringMatching(/EMAIL_FROM should look like/)]);
    }
  });

  it("never prints the values", () => {
    const secret = "re_SECRETSECRETSECRET";
    const all = [
      ...emailProblems({ apiKey: secret, from: "not a sender", live: true }),
      ...emailProblems({ apiKey: "hello@secret.example", from: secret, live: true }),
    ].join("\n");
    expect(all).not.toContain("SECRETSECRET");
    expect(all).not.toContain("not a sender");
    expect(all).not.toContain("secret.example");
  });
});

describe("envProblems email checks", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  async function problemsWith(env: Record<string, string>) {
    for (const name of ["RESEND_API_KEY", "EMAIL_FROM", "PADDLE_API_KEY", "NEXT_PUBLIC_PADDLE_CLIENT_TOKEN", "PADDLE_WEBHOOK_SECRET"]) {
      vi.stubEnv(name, env[name] ?? "");
    }
    vi.resetModules();
    const { envProblems } = await import("../env");
    return envProblems().filter((p) => /RESEND_API_KEY|EMAIL_FROM/.test(p));
  }

  it("ignores missing email settings with a sandbox Paddle key", async () => {
    expect(await problemsWith({ PADDLE_API_KEY: "pdl_sdbx_apikey_abc" })).toEqual([]);
  });

  it("flags missing email settings with a live Paddle key", async () => {
    const problems = await problemsWith({ PADDLE_API_KEY: "pdl_live_apikey_abc" });
    expect(problems).toHaveLength(2);
  });

  it("reads and cleans the real variables", async () => {
    expect(await problemsWith({ PADDLE_API_KEY: "pdl_live_apikey_abc", RESEND_API_KEY: ` "${KEY}" `, EMAIL_FROM: FROM })).toEqual([]);
  });
});
