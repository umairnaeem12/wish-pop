import { test, expect } from "./fixtures";
import { PUBLIC_ROUTES } from "./routes";
import { seedWishId } from "./supabase-admin";

// Gifts are direct now: no Stripe, no 5% platform fee, no processing line anywhere public.
const BANNED_TEXT: [string, RegExp][] = [
  ["Stripe", /\bStripe\b/i],
  ["5%", /(?<![\d.])5\s?%/],
  ["a percentage fee", /\d\s?%\s*(platform\s+|service\s+)?fee/i],
  ["a fee line", /Wishpop fee \(|platform fee|service fee|processing fee|Payment processing/i],
  ["Connect onboarding", /connected account|payouts? (are )?enabled/i],
];

const paths = [...PUBLIC_ROUTES.map((r) => r.path), "/how-it-works#get-paid"];

for (const path of paths) {
  test(`no Stripe or fee copy on ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.locator("details summary").evaluateAll((els) => els.forEach((s) => (s as HTMLElement).click()));
    const text = await page.locator("body").innerText();
    for (const [what, re] of BANNED_TEXT) expect(text, `${path} mentions ${what}`).not.toMatch(re);
    expect(await page.content(), `${path} loads Stripe`).not.toMatch(/js\.stripe\.com|checkout\.stripe\.com/);
  });
}

test("no Stripe or fee copy on a live wish page", async ({ page }) => {
  await page.goto(`/wish/${seedWishId()}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const text = await page.locator("body").innerText();
  for (const [what, re] of BANNED_TEXT) expect(text, `wish page mentions ${what}`).not.toMatch(re);
});

test("removed Stripe routes are gone", async ({ request }) => {
  for (const path of ["/api/checkout/grant", "/api/stripe/webhook", "/api/connect/onboard", "/checkout/return"]) {
    const res = await request.post(path, { data: {}, failOnStatusCode: false, maxRedirects: 0 });
    expect([404, 405], `${path} answered ${res.status()}`).toContain(res.status());
  }
});
