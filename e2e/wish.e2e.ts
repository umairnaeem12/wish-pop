import { test, expect, isMobile } from "./fixtures";
import { seedDetails, seedWishId, seedWishTitle, runUsers } from "./supabase-admin";

test.describe("wish page signed out", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(`/wish/${seedWishId()}`);
  });

  test("title, story, place, progress and empty supporters", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(seedWishTitle());
    await expect(page.getByRole("heading", { name: "The story" })).toBeVisible();
    await expect(page.getByText(/created by the end-to-end tests/)).toBeVisible();
    await expect(page.getByText(/Lahore, Pakistan/).first()).toBeVisible();
    await expect(page.getByText(runUsers().seed.name).first()).toBeVisible();
    const aside = page.locator("aside");
    await expect(aside.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "0");
    await expect(aside.getByText("0 granters · $42 to go")).toBeVisible();
    await expect(page.getByText("No granters yet. You could be the first! 🌟")).toBeVisible();
    await expect(page.getByTestId("on-the-way")).toHaveCount(0);
    await expect(page.getByRole("link", { name: /All wishes/ })).toHaveAttribute("href", "/explore");
  });

  test("asks visitors to log in or sign up to grant", async ({ page }) => {
    const next = encodeURIComponent(`/wish/${seedWishId()}#grant`);
    const aside = page.locator("aside");
    await expect(aside.getByRole("link", { name: "🎈 Log in to grant" })).toHaveAttribute("href", `/login?next=${next}`);
    await expect(aside.getByRole("link", { name: "Make a free account" })).toHaveAttribute("href", `/signup?next=${next}`);
    await expect(aside.getByText(/^Wishpop does not hold or check gifts\./)).toBeVisible();
    // No pledge form for signed-out visitors.
    await expect(page.getByLabel("Custom amount in US dollars")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /I promise|Promise to grant/ })).toHaveCount(0);
  });

  test("log in to grant comes back to the grant panel", async ({ page }) => {
    await page.locator("aside").getByRole("link", { name: "🎈 Log in to grant" }).click();
    await expect(page).toHaveURL(/\/login\?next=/);
    expect(new URL(page.url()).searchParams.get("next")).toBe(`/wish/${seedWishId()}#grant`);
  });

  test("payout details never reach a signed-out visitor", async ({ page, request }) => {
    const raw = await (await request.get(`/wish/${seedWishId()}`)).text();
    expect(raw).not.toContain(seedDetails());
    expect(await page.content()).not.toContain(seedDetails());
  });

  test("mobile jump button scrolls to the grant panel", async ({ page }, info) => {
    const jump = page.getByRole("link", { name: "🎈 Grant this wish" });
    if (!isMobile(info.project.name)) {
      await expect(jump).toBeHidden();
      return;
    }
    await expect(jump).toBeVisible();
    await jump.click();
    await expect(page).toHaveURL(/#grant$/);
    await expect(page.locator("aside").getByRole("link", { name: "🎈 Log in to grant" })).toBeInViewport();
  });

  test("share and report controls are present", async ({ page }) => {
    const aside = page.locator("aside");
    await expect(aside.getByRole("button", { name: /Share/i })).toBeVisible();
    await expect(aside.getByRole("link", { name: "Log in to report" })).toHaveAttribute("href", `/login?next=${encodeURIComponent(`/wish/${seedWishId()}`)}`);
  });
});

test.describe("missing wish", () => {
  test("shows the 404 page", async ({ page }) => {
    await page.goto("/wish/does-not-exist");
    await expect(page.getByRole("heading", { level: 1, name: "Oops, this wish floated away" })).toBeVisible();
    await expect(page.locator("main").getByRole("link", { name: "Go home" })).toHaveAttribute("href", "/");
  });

  test("responds with HTTP 404", async ({ request }) => {
    expect((await request.get("/wish/does-not-exist")).status()).toBe(404);
    expect((await request.get("/wish/00000000-0000-4000-8000-000000000000")).status()).toBe(404);
  });
});
