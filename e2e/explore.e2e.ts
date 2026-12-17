import { test, expect } from "./fixtures";
import { runId, seedWishTitle } from "./supabase-admin";

// Live data changes under us, so these lean on the seeded wish (Dream, Lahore, $42) and relative checks.
const cards = (page: import("@playwright/test").Page) => page.locator("main article");

test.describe("explore", () => {
  test("lists live wishes with the Waiting tab and All selected", async ({ page }) => {
    await page.goto("/explore");
    await expect(page.getByRole("heading", { level: 1, name: "Explore wishes" })).toBeVisible();
    await expect(cards(page).first()).toBeVisible();
    await expect(page.getByRole("link", { name: seedWishTitle() })).toBeVisible();
    await expect(page.getByRole("tab", { name: /Waiting/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("navigation", { name: "Categories" }).getByRole("link", { name: /All/ })).toHaveAttribute("aria-current", "page");
  });

  test("category chips filter results and update the URL", async ({ page }) => {
    await page.goto("/explore");
    const cats = page.getByRole("navigation", { name: "Categories" });

    await cats.getByRole("link", { name: /Dream/ }).click();
    await expect(page).toHaveURL(/\?category=dream$/);
    await expect(cats.getByRole("link", { name: /Dream/ })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("link", { name: seedWishTitle() })).toBeVisible();
    const n = await cards(page).count();
    for (let i = 0; i < n; i++) await expect(cards(page).nth(i)).toContainText("Dream");

    await cats.getByRole("link", { name: /Health/ }).click();
    await expect(page).toHaveURL(/\?category=health$/);
    await expect(page.getByRole("link", { name: seedWishTitle() })).toHaveCount(0);

    await cats.getByRole("link", { name: /All/ }).click();
    await expect(page).toHaveURL(/\/explore$/);
    await expect(page.getByRole("link", { name: seedWishTitle() })).toBeVisible();
  });

  test("unknown category falls back to all", async ({ page }) => {
    await page.goto("/explore?category=bogus");
    await expect(page.getByRole("navigation", { name: "Categories" }).getByRole("link", { name: /All/ })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("link", { name: seedWishTitle() })).toBeVisible();
  });

  test("search filters by title and keeps the term in the URL", async ({ page }) => {
    await page.goto("/explore");
    const box = page.getByLabel("Search wishes");
    await box.fill(runId());
    await page.getByRole("button", { name: "Go" }).click();
    await expect(page).toHaveURL(new RegExp(`\\?q=${runId()}$`));
    await expect(cards(page)).toHaveCount(1);
    await expect(page.getByText(new RegExp(`Results for .${runId()}.`))).toBeVisible();
    await expect(box).toHaveValue(runId());

    await page.getByRole("link", { name: "Clear search" }).click();
    await expect(page).toHaveURL(/\/explore$/);
    await expect(page.getByLabel("Search wishes")).toHaveValue("");
  });

  test("search keeps the active category", async ({ page }) => {
    await page.goto("/explore?category=dream");
    await page.getByLabel("Search wishes").fill(runId());
    await page.getByLabel("Search wishes").press("Enter");
    await expect(page).toHaveURL(/category=dream/);
    await expect(page).toHaveURL(new RegExp(`q=${runId()}`));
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
    await expect(cards(page).first()).toBeVisible();
  });

  test("Popped tab switches the URL and back", async ({ page }) => {
    await page.goto("/explore");
    await page.getByRole("tab", { name: /Popped/ }).click();
    await expect(page).toHaveURL(/\?show=granted$/);
    await expect(page.getByRole("tab", { name: /Popped/ })).toHaveAttribute("aria-selected", "true");
    // The seeded wish is live, so it never shows here.
    await expect(page.getByRole("link", { name: seedWishTitle() })).toHaveCount(0);
    const n = await cards(page).count();
    for (let i = 0; i < n; i++) await expect(cards(page).nth(i).getByText("POPPED! 🎉")).toBeVisible();
    await page.getByRole("tab", { name: /Waiting/ }).click();
    await expect(page).toHaveURL(/\/explore$/);
  });

  test("wish cards show category, place and progress", async ({ page }) => {
    await page.goto(`/explore?q=${runId()}`);
    const card = cards(page).first();
    await expect(card.getByText(/Dream/)).toBeVisible();
    await expect(card.getByText(/Lahore, Pakistan/)).toBeVisible();
    await expect(card.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
    await expect(card).toContainText("$0 of $42");
  });
});
