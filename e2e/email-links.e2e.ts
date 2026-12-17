import { test, expect } from "./fixtures";
import { adminClient, runUsers } from "./supabase-admin";

// Spec 002: links in the Supabase emails open /auth/confirm with a token hash, so they work in a browser
// that never asked for them, and the token is only spent when the person taps Continue.
// generateLink makes the same token Supabase puts in the email, without sending it.
test.describe("email links", () => {
  test.skip(({ isMobile }) => isMobile, "uses one-time tokens for shared users, so it runs once on desktop");
  // Supabase keeps one sign-in or reset token per user, so a new link replaces the last: one user per test, in order.
  test.describe.configure({ mode: "serial" });

  async function tokenHash(type: "recovery" | "magiclink", email: string) {
    const { data, error } = await adminClient().auth.admin.generateLink({ type, email });
    if (error || !data.properties?.hashed_token) throw new Error(`generateLink ${type}: ${error?.message}`);
    return data.properties.hashed_token;
  }

  // What Supabase fills in for {{ .RedirectTo }}, from the redirect the login form asks for.
  const redirectTo = (next: string) => `http://localhost:3000/auth/callback?next=${encodeURIComponent(next)}`;
  const link = (hash: string, type: string, next: string) => `/auth/confirm?token_hash=${hash}&type=${type}&next=${redirectTo(next)}`;

  test("a reset link opened in a fresh browser asks first, then opens the password form", async ({ page }) => {
    await page.goto(link(await tokenHash("recovery", runUsers().granter.email), "recovery", "/settings?reset=1"));
    await expect(page.getByRole("heading", { level: 1, name: "Reset your password" })).toBeVisible();
    await page.getByRole("button", { name: "Continue to reset" }).click();
    await expect(page).toHaveURL(/\/settings\?reset=1$/);
    await expect(page.getByText("Pick a new password")).toBeVisible();
  });

  test("opening a sign-in link without tapping leaves it unused, like a mail scanner would", async ({ browser }) => {
    const url = link(await tokenHash("magiclink", runUsers().admin.email), "email", "/credits");

    const scanner = await browser.newContext();
    const scan = await scanner.newPage();
    await scan.goto(`http://localhost:3000${url}`);
    await expect(scan.getByRole("heading", { level: 1, name: "Almost there!" })).toBeVisible();
    await scanner.close();

    const person = await browser.newContext();
    const page = await person.newPage();
    await page.goto(`http://localhost:3000${url}`);
    await page.getByRole("button", { name: "Continue", exact: true }).click();
    await expect(page).toHaveURL(/\/credits$/);
    await expect(page.locator("main").getByText(/You have \d+ credits?/)).toBeVisible();
    await person.close();
  });

  test("a used or made-up token goes to login with the expired message", async ({ page }) => {
    await page.goto(link("pkce_madeup", "recovery", "/settings?reset=1"));
    await page.getByRole("button", { name: "Continue to reset" }).click();
    await expect(page).toHaveURL(/\/login\?error=link_expired$/);
  });

  test("a link with a missing token goes straight to login", async ({ page }) => {
    await page.goto("/auth/confirm?type=recovery");
    await expect(page).toHaveURL(/\/login\?error=link_expired$/);
  });
});
