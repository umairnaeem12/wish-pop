import { expect, test } from "./fixtures";

// Mirrors EMAIL_PREVIEWS in src/emails/index.tsx, kept here so Playwright never loads the JSX templates.
const PREVIEWS = [
  { name: "confirm-signup", label: "Confirm signup (Supabase)", heading: "Confirm your email", button: "Confirm my email" },
  { name: "magic-link", label: "Magic sign-in link (Supabase)", heading: "Your sign-in link", button: "Sign in to Wishpop" },
  { name: "reset-password", label: "Reset password (Supabase)", heading: "Reset your password", button: "Choose a new password" },
  { name: "password-changed", label: "Password changed", heading: "Your password was changed", button: "Reset my password" },
  { name: "gift-notification", label: "Gift notification", heading: "Sam promised you a $25 gift", button: "See my wish" },
];

test.describe("email previews", () => {
  test("lists every template", async ({ page }) => {
    await page.goto("/dev/emails");
    await expect(page.getByRole("heading", { name: "Email previews" })).toBeVisible();
    for (const p of PREVIEWS) {
      await expect(page.getByRole("link", { name: p.label })).toHaveAttribute("href", `/dev/emails/${p.name}`);
    }
  });

  for (const p of PREVIEWS) {
    test(`${p.name} renders its heading, button and logo`, async ({ page }) => {
      const res = await page.goto(`/dev/emails/${p.name}`);
      expect(res?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1, name: p.heading })).toBeVisible();
      await expect(page.getByRole("link", { name: p.button })).toBeVisible();
      const logo = page.locator('img[src$="/email/poppy.png"]');
      await expect.poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
    });
  }

  test("unknown templates 404", async ({ page }) => {
    const res = await page.goto("/dev/emails/nope");
    expect(res?.status()).toBe(404);
  });
});
