import { test, expect, login, expectNoHorizontalOverflow, scrollThrough } from "./fixtures";
import { runUsers, seedWishId, seedWishTitle } from "./supabase-admin";

// Layout only: signed-in pages fit a 375px phone. The money flow itself runs once, on desktop (flow.e2e.ts).
test.describe("signed-in pages on a phone", () => {
  test.skip(({ isMobile: mobile }) => !mobile, "layout check for the mobile project");

  async function fits(page: import("@playwright/test").Page, path: string) {
    const res = await page.goto(path);
    expect(res!.status(), `${path} returned ${res!.status()}`).toBeLessThan(500);
    await expect(page).not.toHaveURL(/\/login/);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await scrollThrough(page);
    await expectNoHorizontalOverflow(page);
  }

  test("wisher pages fit", async ({ page }) => {
    // The seed user owns a live wish and a payout method and is never used by the flow.
    await login(page, runUsers().seed);
    for (const path of ["/dashboard", "/payouts", "/payouts?next=/wishes/new", "/wishes/new", "/credits", "/settings"]) {
      await fits(page, path);
    }
    await fits(page, `/wish/${seedWishId()}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(seedWishTitle());
  });

  test("granter view of a wish and admin gifts fit", async ({ page }) => {
    await login(page, runUsers().admin, "/admin/gifts");
    await fits(page, "/admin/gifts");
    await expect(page.getByRole("heading", { name: /^Not received \(\d+\)$/ })).toBeVisible();
    await fits(page, `/wish/${seedWishId()}`);
    await expect(page.getByRole("link", { name: "🎈 Grant this wish" })).toBeVisible();
    await expect(page.getByLabel("Custom amount in US dollars")).toBeVisible();
  });
});
