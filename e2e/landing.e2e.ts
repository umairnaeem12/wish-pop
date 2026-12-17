import { test, expect, isMobile } from "./fixtures";

test.describe("landing", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("hero heading and primary CTAs", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Post a wish.");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Pop a wish.");
    const main = page.locator("main");
    await expect(main.getByRole("link", { name: /Post a wish/ }).first()).toHaveAttribute("href", "/wishes/new");
    await expect(main.getByRole("link", { name: /Grant a wish/ }).first()).toHaveAttribute("href", "/explore");
    await expect(main.getByRole("link", { name: "Start my wish" })).toHaveAttribute("href", "/signup");
    await expect(page.getByText(/demo mode/i)).toHaveCount(0);
  });

  test("grant CTA goes to explore", async ({ page }) => {
    await page.locator("main").getByRole("link", { name: /Grant a wish/ }).first().click();
    await expect(page).toHaveURL(/\/explore$/);
    await expect(page.getByRole("heading", { level: 1, name: "Explore wishes" })).toBeVisible();
  });

  test("start my wish goes to signup", async ({ page }) => {
    await page.locator("main").getByRole("link", { name: "Start my wish" }).click();
    await expect(page).toHaveURL(/\/signup/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });

  test("latest wishes render and open the detail page", async ({ page }) => {
    await page.getByRole("heading", { name: "Waiting for a little magic" }).scrollIntoViewIfNeeded();
    const cards = page.locator("main article");
    // Live data: at least the seeded wish, at most six.
    await expect(cards.first()).toBeVisible();
    expect(await cards.count()).toBeLessThanOrEqual(6);
    const link = cards.first().getByRole("link").first();
    const title = (await cards.first().getByRole("heading").first().innerText()).trim();
    await link.click();
    await expect(page).toHaveURL(/\/wish\/[0-9a-f-]{36}$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  });

  test("credit packs and trust section describe direct gifts", async ({ page }) => {
    await expect(page.getByRole("heading", { name: "Pennies to post, priceless to pop" })).toBeVisible();
    for (const [name, pack] of [["Starter", "10 wishes"], ["Popular", "20 wishes"], ["Mega", "50 wishes"]]) {
      await expect(page.locator("main").getByText(name, { exact: true })).toBeVisible();
      await expect(page.locator("main").getByText(pack, { exact: true })).toBeVisible();
    }
    await expect(page.getByText("Your first wish is free, then packs from $3 for 10 wishes")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Kindness, with guard rails" })).toBeVisible();
    for (const h of ["Straight to the wisher", "Private payment details", "Counts when it lands", "Community watch"]) {
      await expect(page.getByRole("heading", { name: h })).toBeVisible();
    }
    await expect(page.getByText("Wishpop takes no fee on your gifts")).toBeVisible();
  });

  test("where to send gifts link opens how it works at #get-paid", async ({ page }) => {
    await page.getByRole("link", { name: "See where granters can send gifts" }).click();
    await expect(page).toHaveURL(/\/how-it-works#get-paid$/);
    await expect(page.getByRole("heading", { name: "Where granters can send gifts" })).toBeInViewport();
  });

  test("header nav works", async ({ page }, info) => {
    const targets = [
      { label: "Explore wishes", url: /\/explore$/, h1: "Explore wishes" },
      { label: "How it works", url: /\/how-it-works$/, h1: "How Wishpop works" },
      { label: "Credits", url: /\/credits$/, h1: "Wish credits" },
    ];
    for (const t of targets) {
      await page.goto("/");
      if (isMobile(info.project.name)) {
        await page.getByRole("button", { name: "Open menu" }).click();
        await page.locator("header").getByRole("link", { name: t.label, exact: true }).click();
      } else {
        await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: t.label }).click();
      }
      await expect(page).toHaveURL(t.url);
      await expect(page.getByRole("heading", { level: 1, name: t.h1 })).toBeVisible();
    }
  });

  test("mobile menu offers sign up and log in", async ({ page }, info) => {
    test.skip(!isMobile(info.project.name), "menu is the only nav on mobile");
    await page.getByRole("button", { name: "Open menu" }).click();
    const header = page.locator("header");
    await expect(header.getByRole("link", { name: "🎈 Start free" })).toHaveAttribute("href", "/signup");
    await expect(header.getByRole("link", { name: "🔑 Log in" })).toHaveAttribute("href", "/login");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Open menu" })).toBeVisible();
  });

  test("mobile header hides the Start free button behind the menu", async ({ page }, info) => {
    test.skip(!isMobile(info.project.name), "mobile only");
    await expect(page.locator("header").getByRole("link", { name: "Log in", exact: true })).toBeHidden();
    await expect(page.locator("header").getByRole("link", { name: "Start free", exact: true })).toBeHidden({ timeout: 2000 });
  });

  test("desktop header has log in and start free", async ({ page }, info) => {
    test.skip(isMobile(info.project.name), "desktop only");
    const header = page.locator("header");
    await expect(header.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
    await expect(header.getByRole("link", { name: "Start free" })).toHaveAttribute("href", "/signup");
  });

  test("logo goes home", async ({ page }) => {
    await page.goto("/explore");
    await page.getByRole("link", { name: "Wishpop home" }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("every header and footer link resolves without a 404", async ({ page }) => {
    const hrefs = await page.locator("header a[href^='/'], footer a[href^='/'], main a[href^='/']").evaluateAll((els) =>
      [...new Set(els.map((e) => e.getAttribute("href")!))],
    );
    expect(hrefs.length).toBeGreaterThan(8);
    for (const href of hrefs) {
      const res = await page.goto(href);
      expect(res!.status(), `${href} returned ${res!.status()}`).toBeLessThan(400);
      await expect(page.getByRole("heading", { level: 1 }), `${href} rendered the not-found page`).not.toHaveText("Oops, this wish floated away");
    }
  });

  test("footer columns are present", async ({ page }) => {
    const footer = page.locator("footer");
    for (const label of ["Explore wishes", "How it works", "Credit packs", "Dashboard", "Post a wish", "Tell granters where to send gifts", "Terms", "Privacy"]) {
      await expect(footer.getByRole("link", { name: label })).toBeVisible();
    }
    await expect(footer).toContainText("Every gift goes straight to the person who asked for it.");
  });
});
