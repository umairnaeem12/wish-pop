import { test, expect } from "./fixtures";

const cards = (page: import("@playwright/test").Page) => page.locator("main article");

test.describe("explore", () => {
  test("lists all live sample wishes", async ({ page }) => {
    await page.goto("/explore");
    await expect(page.getByRole("heading", { level: 1, name: "Explore wishes" })).toBeVisible();
    await expect(cards(page)).toHaveCount(7);
    await expect(page.getByRole("tab", { name: /Waiting/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("navigation", { name: "Categories" }).getByRole("link", { name: /All/ })).toHaveAttribute("aria-current", "page");
  });

  test("category chips filter results and update the URL", async ({ page }) => {
    await page.goto("/explore");
    const cats = page.getByRole("navigation", { name: "Categories" });

    await cats.getByRole("link", { name: /Health/ }).click();
    await expect(page).toHaveURL(/\?category=health$/);
    await expect(cats.getByRole("link", { name: /Health/ })).toHaveAttribute("aria-current", "page");
    await expect(cards(page)).toHaveCount(2);
    await expect(page.getByRole("link", { name: "Hearing aids for my father" })).toBeVisible();
    await expect(page.getByRole("link", { name: "A laptop so I can finish my nursing course" })).toHaveCount(0);

    await cats.getByRole("link", { name: /Education/ }).click();
    await expect(page).toHaveURL(/\?category=education$/);
    await expect(cards(page)).toHaveCount(2);
    await expect(page.getByRole("link", { name: "A laptop so I can finish my nursing course" })).toBeVisible();

    await cats.getByRole("link", { name: /All/ }).click();
    await expect(page).toHaveURL(/\/explore$/);
    await expect(cards(page)).toHaveCount(7);
  });

  test("category with no live wishes shows the empty state", async ({ page }) => {
    await page.goto("/explore?category=family");
    await expect(page.getByRole("heading", { name: "No wishes here yet" })).toBeVisible();
    await expect(cards(page)).toHaveCount(0);
  });

  test("unknown category falls back to all", async ({ page }) => {
    await page.goto("/explore?category=bogus");
    await expect(cards(page)).toHaveCount(7);
  });

  test("search filters by title and keeps the term in the URL", async ({ page }) => {
    await page.goto("/explore");
    const box = page.getByRole("searchbox", { name: "Search wishes" }).or(page.getByLabel("Search wishes"));
    await box.fill("laptop");
    await page.getByRole("button", { name: "Go" }).click();
    await expect(page).toHaveURL(/\?q=laptop$/);
    await expect(cards(page)).toHaveCount(1);
    await expect(page.getByText(/Results for .laptop./)).toBeVisible();
    await expect(box).toHaveValue("laptop");

    await page.getByRole("link", { name: "Clear search" }).click();
    await expect(page).toHaveURL(/\/explore$/);
    await expect(cards(page)).toHaveCount(7);
  });

  test("search keeps the active category", async ({ page }) => {
    await page.goto("/explore?category=health");
    await page.getByLabel("Search wishes").fill("hearing");
    await page.getByLabel("Search wishes").press("Enter");
    await expect(page).toHaveURL(/category=health/);
    await expect(page).toHaveURL(/q=hearing/);
    await expect(cards(page)).toHaveCount(1);
  });

  test("nonsense search shows the empty state", async ({ page }) => {
    await page.goto("/explore");
    await page.getByLabel("Search wishes").fill("zzqxwvnotathing");
    await page.getByRole("button", { name: "Go" }).click();
    await expect(page).toHaveURL(/q=zzqxwvnotathing/);
    await expect(page.getByRole("heading", { name: "No wishes here yet" })).toBeVisible();
    await expect(cards(page)).toHaveCount(0);
    await page.locator("main").getByRole("link", { name: "Clear filters" }).click();
    await expect(page).toHaveURL(/\/explore$/);
    await expect(cards(page)).toHaveCount(7);
  });

  test("Popped tab shows the granted wish", async ({ page }) => {
    await page.goto("/explore");
    await page.getByRole("tab", { name: /Popped/ }).click();
    await expect(page).toHaveURL(/\?show=granted$/);
    await expect(page.getByRole("tab", { name: /Popped/ })).toHaveAttribute("aria-selected", "true");
    await expect(cards(page)).toHaveCount(1);
    const card = cards(page).first();
    await expect(card.getByRole("link", { name: "Winter coats for my three kids" })).toBeVisible();
    await expect(card.getByText("POPPED! 🎉")).toBeVisible();
    await page.getByRole("tab", { name: /Waiting/ }).click();
    await expect(page).toHaveURL(/\/explore$/);
    await expect(cards(page)).toHaveCount(7);
  });

  test("wish cards show category, place and progress", async ({ page }) => {
    await page.goto("/explore?q=laptop");
    const card = cards(page).first();
    await expect(card.getByText(/Education/)).toBeVisible();
    await expect(card.getByText(/Austin, United States/)).toBeVisible();
    await expect(card.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "69");
    await expect(card.getByText("$310")).toBeVisible();
  });
});
