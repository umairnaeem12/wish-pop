import { test, expect } from "./fixtures";
import { PROTECTED_ROUTES } from "./routes";

test.describe("auth in demo mode", () => {
  test("login shows the demo notice", async ({ page }) => {
    const res = await page.goto("/login");
    expect(res!.status()).toBeLessThan(400);
    await expect(page.getByRole("heading", { level: 1, name: "Welcome back!" })).toBeVisible();
    await expect(page.getByText("Accounts are switched off in demo mode.")).toBeVisible();
  });

  test("signup shows the demo notice", async ({ page }) => {
    const res = await page.goto("/signup");
    expect(res!.status()).toBeLessThan(400);
    await expect(page.getByRole("heading", { level: 1, name: "Join Wishpop" })).toBeVisible();
    await expect(page.getByText("Accounts are switched off in demo mode.")).toBeVisible();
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
      await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(path).replace(/[/]/g, "\\/")}`));
      await expect(page.getByRole("heading", { level: 1, name: "Welcome back!" })).toBeVisible();
      await expect(page.getByText("Accounts are switched off in demo mode.")).toBeVisible();
    });
  }

  test("landing Post a wish CTA lands on login when signed out", async ({ page }) => {
    await page.goto("/");
    await page.locator("main").getByRole("link", { name: /Post a wish/ }).first().click();
    await expect(page).toHaveURL(/\/login\?next=%2Fwishes%2Fnew/);
  });
});
