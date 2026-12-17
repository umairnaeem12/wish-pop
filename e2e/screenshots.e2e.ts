import { resolve } from "node:path";
import { test, expect, scrollThrough } from "./fixtures";
import { PUBLIC_ROUTES, PROTECTED_ROUTES } from "./routes";
import { seedWishId } from "./supabase-admin";

// Outside test-results/, which Playwright wipes at the start of every run.
const DIR = resolve(process.env.SCREENSHOT_DIR ?? "screenshots");

const SHOTS = [
  ...PUBLIC_ROUTES,
  { name: "explore-health", path: "/explore?category=health" },
  { name: "explore-empty", path: "/explore?q=zzqxwvnotathing" },
  ...PROTECTED_ROUTES.map((p) => ({ name: `protected-${p.slice(1).replace(/\//g, "-")}`, path: p })),
];

for (const shot of SHOTS) {
  test(`screenshot ${shot.name}`, async ({ page }, info) => {
    await page.goto(shot.path);
    await page.waitForLoadState("load");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await scrollThrough(page);
    await page.screenshot({ path: `${DIR}/${info.project.name}-${shot.name}.png`, fullPage: true });
  });
}

test("screenshot seeded wish signed out", async ({ page }, info) => {
  await page.goto(`/wish/${seedWishId()}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await scrollThrough(page);
  await page.screenshot({ path: `${DIR}/${info.project.name}-wish-seed.png`, fullPage: true });
});

test("screenshot mobile menu", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile", "mobile only");
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("link", { name: /Log in/ })).toBeVisible();
  await page.screenshot({ path: `${DIR}/${info.project.name}-menu-open.png` });
});
