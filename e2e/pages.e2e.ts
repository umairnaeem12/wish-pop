import { test, expect } from "./fixtures";

test.describe("content pages", () => {
  test("how it works", async ({ page }) => {
    await page.goto("/how-it-works");
    await expect(page.getByRole("heading", { level: 1, name: "How Wishpop works" })).toBeVisible();
    for (const h of ["For wishers", "For granters", "Wish credit packs", "Where every dollar goes", "Where granters can send gifts", "Questions people ask"]) {
      await expect(page.getByRole("heading", { name: h })).toBeVisible();
    }
    const table = page.getByRole("table");
    await expect(table).toBeVisible();
    for (const [name, price, credits] of [["Starter", "$3", "10"], ["Popular", "$5", "20"], ["Mega", "$10", "50"]]) {
      await expect(table.getByRole("row", { name: new RegExp(name) })).toContainText(price);
      await expect(table.getByRole("row", { name: new RegExp(name) })).toContainText(credits);
    }
    await expect(page.getByText("Packs are sold through Paddle, our online reseller.", { exact: false }).first()).toBeVisible();
    // The worked example shows a zero fee and the full amount reaching the wisher.
    await expect(page.locator("main")).toContainText("Wishpop fee");
    await expect(page.locator("main")).toContainText("$0.00");
    await expect(page.getByText("Wishpop takes nothing from gifts.", { exact: false }).first()).toBeVisible();
  });

  test("#get-paid lists every payout kind", async ({ page }) => {
    await page.goto("/how-it-works#get-paid");
    const section = page.locator("#get-paid");
    await expect(section.getByRole("heading", { name: "Where granters can send gifts" })).toBeInViewport();
    const groups: Record<string, string[]> = {
      "Works almost anywhere": ["PayPal", "Wise", "Bank transfer", "Western Union", "Other"],
      Americas: ["Venmo", "Cash App", "PIX", "Interac e-Transfer"],
      "Europe and UK": ["Revolut", "Bizum", "BLIK", "TWINT"],
      "Africa and Middle East": ["M-Pesa", "MTN MoMo", "Orange Money"],
      Asia: ["JazzCash", "Easypaisa", "UPI", "GCash", "bKash", "PromptPay"],
    };
    for (const [region, kinds] of Object.entries(groups)) {
      const list = section.getByRole("list", { name: region, exact: true });
      for (const k of kinds) await expect(list.getByRole("listitem").filter({ hasText: k }).first()).toBeVisible();
    }
    expect(await section.locator("li").count()).toBeGreaterThanOrEqual(40);
    await expect(section).toContainText("Wishpop does not check, hold or guarantee gifts.");
  });

  test("how it works FAQ expands", async ({ page }) => {
    await page.goto("/how-it-works");
    const items = page.locator("details");
    await expect(items).toHaveCount(11);
    const first = items.first();
    await expect(first).not.toHaveAttribute("open", "");
    await first.locator("summary").click();
    await expect(first).toHaveAttribute("open", "");
    await expect(first.locator("p")).toBeVisible();
  });

  test("FAQ answers the fee and missing gift questions", async ({ page }) => {
    await page.goto("/how-it-works");
    const cut = page.locator("details", { hasText: "Does Wishpop take a cut?" });
    await cut.locator("summary").click();
    await expect(cut).toContainText("No. Wishpop takes no fee on gifts");
    const missing = page.locator("details", { hasText: "What if a gift never arrives?" });
    await missing.locator("summary").click();
    await expect(missing).toContainText("The wisher taps Not received");
    const countries = page.locator("details", { hasText: "Which countries can post?" });
    await countries.locator("summary").click();
    await expect(countries).toContainText("All of them.");
    const cost = page.locator("details", { hasText: "Why does posting a wish cost a credit?" });
    await cost.locator("summary").click();
    await expect(cost).toContainText("Packs start at $3 for 10 wishes", { ignoreCase: true });
  });

  test("terms", async ({ page }) => {
    await page.goto("/terms");
    await expect(page.getByRole("heading", { level: 1, name: "Terms of use" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "2. Gifts are private transfers between users" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "6. Credits, payments and refunds" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "10. Contact" })).toBeVisible();
    await expect(page.locator("main")).toContainText("Paddle.com is the Merchant of Record for all our orders.");
  });

  test("privacy", async ({ page }) => {
    await page.goto("/privacy");
    await expect(page.getByRole("heading", { level: 1, name: "Privacy policy" })).toBeVisible();
    for (const h of ["What we store", "Who sees your payment details", "Buying credits", "Cookies"]) {
      await expect(page.getByRole("heading", { name: h })).toBeVisible();
    }
  });

  test("credits signed out: packs, Paddle note and sign up path", async ({ page }) => {
    await page.goto("/credits");
    await expect(page.getByRole("heading", { level: 1, name: "Wish credits" })).toBeVisible();
    for (const [name, price, credits] of [["Starter", "$3", "10"], ["Popular", "$5", "20"], ["Mega", "$10", "50"]]) {
      await expect(page.locator("main").getByText(name, { exact: true }).first()).toBeVisible();
      await expect(page.locator("main").getByText(price, { exact: true }).first()).toBeVisible();
      await expect(page.locator("main").getByText(`🎟️ ${credits} wishes`)).toBeVisible();
    }
    const signups = page.locator("main").getByRole("link", { name: "Sign up to buy" });
    await expect(signups).toHaveCount(3);
    for (let i = 0; i < 3; i++) await expect(signups.nth(i)).toHaveAttribute("href", "/signup?next=%2Fcredits");
    await expect(page.locator("main").getByText("⭐ Most popular")).toBeVisible();
    await expect(page.locator("main").getByText("Mini", { exact: true })).toHaveCount(0);
    await expect(page.locator("main").getByText("$1", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Buy .* wish credits/ })).toHaveCount(0);
    await expect(page.getByText("Payments are processed by Paddle, our reseller and Merchant of Record.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sign up free, first wish is on us" })).toBeVisible();
    await expect(page.locator("main").getByRole("link", { name: /Start free/ })).toHaveAttribute("href", "/signup?next=/wishes/new");
    await expect(page.getByText(/You have \d+ credit/)).toHaveCount(0);
  });

  test("credits sign up to buy opens signup", async ({ page }) => {
    await page.goto("/credits");
    await page.locator("main").getByRole("link", { name: "Sign up to buy" }).first().click();
    await expect(page).toHaveURL(/\/signup\?next=%2Fcredits$/);
    await expect(page.getByRole("heading", { level: 1, name: "Join Wishpop" })).toBeVisible();
  });

  test("404 for an unknown route", async ({ page }) => {
    const res = await page.goto("/this-route-does-not-exist");
    expect(res!.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1, name: "Oops, this wish floated away" })).toBeVisible();
    await expect(page.locator("main").getByRole("link", { name: "Go home" })).toHaveAttribute("href", "/");
    await expect(page.locator("main").getByRole("link", { name: "Explore wishes" })).toHaveAttribute("href", "/explore");
  });
});
