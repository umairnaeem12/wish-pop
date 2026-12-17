import { test, expect } from "./fixtures";
import { PROTECTED_ROUTES } from "./routes";

test.describe("auth signed out", () => {
  test("login shows the email and password form", async ({ page }) => {
    const res = await page.goto("/login");
    expect(res!.status()).toBeLessThan(400);
    await expect(page.getByRole("heading", { level: 1, name: "Welcome back!" })).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.locator("#password")).toBeVisible();
    await expect(page.getByRole("button", { name: "Log in 🎈" })).toBeVisible();
    await expect(page.getByText(/demo mode/i)).toHaveCount(0);
  });

  test("wrong password shows an error and stays on login", async ({ page, consoleErrors }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("e2e-nobody@example.com");
    await page.locator("#password").fill("not-the-password");
    await page.getByRole("button", { name: "Log in 🎈" }).click();
    await expect(page.getByText("That email and password do not match. Try again or use a magic link.")).toBeVisible({ timeout: 15_000 });
    await expect(page).toHaveURL(/\/login/);
    // Chrome logs the auth API's 400 for the bad password; that one is the point of the test.
    const expected = consoleErrors.filter((e) => e.includes("status of 400"));
    expect(expected.length).toBeLessThanOrEqual(1);
    consoleErrors.splice(0, consoleErrors.length, ...consoleErrors.filter((e) => !expected.includes(e)));
  });

  test("forgot password shows the check-email screen for an unknown address", async ({ page }) => {
    // Unknown addresses get no email, so this never sends mail and never reveals who has an account.
    const email = `e2e-nobody-${Date.now()}@example.com`;
    await page.goto("/login");
    await page.getByRole("button", { name: "Forgot password?" }).click();
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Email me a reset link 🔑" }).click();
    await expect(page.getByRole("heading", { name: "Check your inbox! 📬" })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(email)).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("signup shows the account form", async ({ page }) => {
    const res = await page.goto("/signup");
    expect(res!.status()).toBeLessThan(400);
    await expect(page.getByRole("heading", { level: 1, name: "Join Wishpop" })).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.locator("#password")).toBeVisible();
    await expect(page.locator("#country")).toBeAttached();
    await expect(page.getByText(/demo mode/i)).toHaveCount(0);
  });

  test("login ignores an off-site next param", async ({ page }) => {
    const res = await page.goto("/login?next=https://evil.example.com");
    expect(res!.status()).toBeLessThan(400);
    await expect(page).toHaveURL(/localhost:3000\/login/);
  });

  for (const path of PROTECTED_ROUTES) {
    test(`${path} sends signed-out visitors to login`, async ({ page }) => {
      const res = await page.goto(path);
      expect(res!.status()).toBeLessThan(500);
      await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(path).replace(/[/]/g, "\\/")}$`));
      await expect(page.getByRole("heading", { level: 1, name: "Welcome back!" })).toBeVisible();
    });
  }

  test("payouts keeps its next param through login", async ({ page }) => {
    await page.goto("/payouts?next=/wishes/new");
    await expect(page).toHaveURL(/\/login\?next=/);
    const next = new URL(page.url(), "http://x").searchParams.get("next")!;
    const inner = new URL(next, "http://x");
    expect(inner.pathname).toBe("/payouts");
    expect(inner.searchParams.get("next")).toBe("/wishes/new");
  });

  test("landing Post a wish CTA lands on login when signed out", async ({ page }) => {
    await page.goto("/");
    await page.locator("main").getByRole("link", { name: /Post a wish/ }).first().click();
    await expect(page).toHaveURL(/\/login\?next=%2Fwishes%2Fnew/);
  });
});
