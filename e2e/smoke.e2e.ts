import { test, expect, expectNoHorizontalOverflow, scrollThrough } from "./fixtures";
import { ALL_ROUTES } from "./routes";

for (const path of ALL_ROUTES) {
  test(`smoke ${path}: no 5xx, no console errors, no sideways scroll`, async ({ page }) => {
    const res = await page.goto(path);
    expect(res, `no response for ${path}`).not.toBeNull();
    expect(res!.status(), `${path} returned ${res!.status()}`).toBeLessThan(500);
    await page.waitForLoadState("networkidle");
    await expect(page.locator("header").first()).toBeVisible();
    await expect(page.locator("footer")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await scrollThrough(page);
    await expectNoHorizontalOverflow(page);
  });
}
