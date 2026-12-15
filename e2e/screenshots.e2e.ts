import { test, expect, scrollThrough } from "./fixtures";
import { PUBLIC_ROUTES, PROTECTED_ROUTES } from "./routes";

const DIR = "/private/tmp/claude-501/s/667727564555/scratchpad/screens";

const SHOTS = [
  ...PUBLIC_ROUTES,
  { name: "explore-health", path: "/explore?category=health" },
  { name: "explore-empty", path: "/explore?q=zzqxwvnotathing" },
  ...PROTECTED_ROUTES.map((p) => ({ name: `protected-${p.slice(1).replace(/\//g, "-")}`, path: p })),
];

for (const shot of SHOTS) {
  test(`screenshot ${shot.name}`, async ({ page }, info) => {
    await page.goto(shot.path);
    await page.waitForLoadState("networkidle");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await scrollThrough(page);
    await page.screenshot({ path: `${DIR}/${info.project.name}-${shot.name}.png`, fullPage: true });
  });
}

test("screenshot demo grant dialog", async ({ page }, info) => {
  await page.goto("/wish/demo-1");
  await page.getByRole("button", { name: /Pop this wish/ }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("button", { name: "Got it" })).toBeInViewport();
  await page.screenshot({ path: `${DIR}/${info.project.name}-wish-demo-dialog.png` });
});

test("screenshot grant validation error", async ({ page }, info) => {
  await page.goto("/wish/demo-1");
  await page.getByLabel("Custom amount in US dollars").fill("0.5");
  await expect(page.getByText("The smallest gift is $1.00.")).toBeVisible();
  await page.locator("aside").screenshot({ path: `${DIR}/${info.project.name}-wish-validation.png` });
});

test("screenshot mobile menu", async ({ page }, info) => {
  test.skip(info.project.name !== "mobile", "mobile only");
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(page.getByRole("link", { name: /Log in/ })).toBeVisible();
  await page.screenshot({ path: `${DIR}/${info.project.name}-menu-open.png` });
});
