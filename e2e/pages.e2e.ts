import { test, expect } from "./fixtures";

test.describe("content pages", () => {
  test("how it works", async ({ page }) => {
    await page.goto("/how-it-works");
    await expect(page.getByRole("heading", { level: 1, name: "How Wishpop works" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "For wishers" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "For granters" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Wish credit packs" })).toBeVisible();
    await expect(page.getByRole("table")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Where wishers can get paid" })).toBeVisible();
    const countries = page.locator("#countries li");
    expect(await countries.count()).toBeGreaterThan(20);
    await expect(countries.filter({ hasText: "United States" })).toHaveCount(1);
  });

  test("how it works FAQ expands", async ({ page }) => {
    await page.goto("/how-it-works");
    const first = page.locator("details").first();
    await expect(first).not.toHaveAttribute("open", "");
    await first.locator("summary").click();
    await expect(first).toHaveAttribute("open", "");
    await expect(first.locator("p")).toBeVisible();
  });

  test("countries anchor from the landing page", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "See the list" }).click();
    await expect(page).toHaveURL(/\/how-it-works#countries$/);
    await expect(page.getByRole("heading", { name: "Where wishers can get paid" })).toBeInViewport();
  });

  test("terms", async ({ page }) => {
    await page.goto("/terms");
    await expect(page.getByRole("heading", { level: 1, name: "Terms of use" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "4. Fees" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "10. Contact" })).toBeVisible();
  });

  test("privacy", async ({ page }) => {
    await page.goto("/privacy");
    await expect(page.getByRole("heading", { level: 1, name: "Privacy policy" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "What we store" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Cookies" })).toBeVisible();
  });

  test("credits signed out: packs and sign up CTA", async ({ page }) => {
    await page.goto("/credits");
    await expect(page.getByRole("heading", { level: 1, name: "Wish credits" })).toBeVisible();
    for (const [name, price, credits] of [["Mini", "$1", "3"], ["Popular", "$3", "10"], ["Super", "$5", "20"]]) {
      await expect(page.locator("main").getByText(name, { exact: true }).first()).toBeVisible();
      await expect(page.locator("main").getByText(price, { exact: true }).first()).toBeVisible();
      await expect(page.locator("main").getByText(`🎟️ ${credits} wishes`)).toBeVisible();
    }
    const signups = page.locator("main").getByRole("link", { name: "Sign up free" });
    await expect(signups).toHaveCount(3);
    await expect(signups.first()).toHaveAttribute("href", "/signup?next=%2Fcredits");
    await expect(page.getByRole("button", { name: /Buy .* wish credits/ })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Sign up free, first wish is on us" })).toBeVisible();
    await expect(page.locator("main").getByRole("link", { name: /Start free/ })).toHaveAttribute("href", "/signup?next=/wishes/new");
    await expect(page.getByText(/You have \d+ credit/)).toHaveCount(0);
  });

  test("credits sign up CTA opens signup", async ({ page }) => {
    await page.goto("/credits");
    await page.locator("main").getByRole("link", { name: "Sign up free" }).first().click();
    await expect(page).toHaveURL(/\/signup\?next=%2Fcredits$/);
    await expect(page.getByRole("heading", { level: 1, name: "Join Wishpop" })).toBeVisible();
  });
});
