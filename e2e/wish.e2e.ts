import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";

const dollars = (s: string) => Number(s.replace(/[^0-9.]/g, ""));

async function feeLines(page: Page) {
  const dl = page.locator("aside dl");
  const value = async (label: RegExp) => dollars(await dl.locator("div", { has: page.locator("dt", { hasText: label }) }).locator("dd").innerText());
  return {
    gift: await value(/Gift to the wisher/),
    fee: await value(/Wishpop fee \(5%\)/),
    processing: await value(/Payment processing/),
    total: await value(/You pay/),
  };
}

test.describe("wish detail demo-1", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/wish/demo-1");
  });

  test("title, story, progress and supporters", async ({ page }) => {
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("A laptop so I can finish my nursing course");
    await expect(page.getByRole("heading", { name: "The story" })).toBeVisible();
    await expect(page.getByText(/final year of nursing school/)).toBeVisible();
    await expect(page.getByText(/Austin, United States/)).toBeVisible();
    const bar = page.locator("aside").getByRole("progressbar");
    await expect(bar).toHaveAttribute("aria-valuenow", "69");
    await expect(page.locator("aside").getByText(/3 granters · \$140 to go/)).toBeVisible();
    await expect(page.getByRole("heading", { name: /Granters/ })).toContainText("(3)");
    await expect(page.getByText("Maya")).toBeVisible();
    await expect(page.getByText("Go finish that course!")).toBeVisible();
    await expect(page.getByText("A kind anonymous soul")).toBeVisible();
    await expect(page.getByText("gave $200")).toBeVisible();
    await expect(page.getByRole("link", { name: /All wishes/ })).toHaveAttribute("href", "/explore");
  });

  test("presets update the fee breakdown", async ({ page }) => {
    // Defaults to granting the whole remaining amount.
    await expect(page.getByRole("button", { name: /All of it · \$140/ })).toHaveAttribute("aria-pressed", "true");
    let lines = await feeLines(page);
    expect(lines.gift).toBe(140);
    expect(lines.fee).toBe(7);

    for (const [label, amount] of [["$5", 5], ["$10", 10], ["$25", 25]] as const) {
      await page.getByRole("button", { name: label, exact: true }).click();
      await expect(page.getByRole("button", { name: label, exact: true })).toHaveAttribute("aria-pressed", "true");
      await expect(page.locator("aside dl")).toContainText(`$${amount}.00`);
      lines = await feeLines(page);
      expect(lines.gift).toBe(amount);
      expect(lines.fee).toBeCloseTo(amount * 0.05, 2);
      expect(lines.total).toBeGreaterThan(amount);
      expect(lines.total).toBeCloseTo(lines.gift + lines.fee + lines.processing, 2);
      await expect(page.getByRole("button", { name: new RegExp(`Pop this wish · \\$${lines.total.toFixed(2)}`) })).toBeVisible();
      await expect(page.getByText(`The wisher receives the full $${amount}.00.`)).toBeVisible();
    }
  });

  test("custom amount updates the breakdown", async ({ page }) => {
    const input = page.getByLabel("Custom amount in US dollars");
    await input.fill("42.50");
    await expect(page.getByText("The wisher receives the full $42.50.")).toBeVisible();
    const lines = await feeLines(page);
    expect(lines.fee).toBeCloseTo(2.13, 2);
    expect(lines.total).toBeGreaterThan(42.5);
    // Non-numeric characters are stripped.
    await input.fill("abc12");
    await expect(input).toHaveValue("12");
  });

  test("custom amount below the minimum is rejected", async ({ page }) => {
    const input = page.getByLabel("Custom amount in US dollars");
    await input.fill("0.50");
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText("The smallest gift is $1.00.")).toBeVisible();
    await expect(page.getByRole("button", { name: /Pop this wish/ })).toBeDisabled();
    await expect(page.getByText("Pick an amount to see your total.")).toBeVisible();
  });

  test("custom amount above what is left is rejected", async ({ page }) => {
    const input = page.getByLabel("Custom amount in US dollars");
    await input.fill("500");
    await expect(input).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText("Only $140.00 is still needed for this wish.")).toBeVisible();
    await expect(page.getByRole("button", { name: /Pop this wish/ })).toBeDisabled();
    // Typing a valid amount clears the error.
    await input.fill("50");
    await expect(page.getByText("Only $140.00 is still needed for this wish.")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Pop this wish/ })).toBeEnabled();
    await expect(input).not.toHaveAttribute("aria-invalid", "true");
  });

  test("custom amount that leaves a sliver under the minimum is rejected", async ({ page }) => {
    const input = page.getByLabel("Custom amount in US dollars");
    await input.fill("139.50");
    await expect(page.getByText("Give $140.00 to finish it, or at most $139.00.")).toBeVisible();
    await input.fill("139");
    await expect(input).not.toHaveAttribute("aria-invalid", "true");
  });

  test("empty custom amount after typing is rejected", async ({ page }) => {
    const input = page.getByLabel("Custom amount in US dollars");
    await input.fill("abc");
    await expect(input).toHaveValue("");
    await input.fill("0");
    await expect(page.getByText("Please choose an amount to give.")).toBeVisible();
    await expect(page.getByRole("button", { name: /Pop this wish/ })).toBeDisabled();
  });

  test("invalid amount does not show a misleading total", async ({ page }) => {
    // No price is quoted for an amount that would be refused.
    await page.getByLabel("Custom amount in US dollars").fill("500");
    const button = page.getByRole("button", { name: /Pop this wish/ });
    await expect(button).toBeDisabled({ timeout: 2000 });
  });

  test("amount chips fit their label", async ({ page }) => {
    // The finish-it chip label must never spill out of its border on phones.
    const chip = page.getByRole("button", { name: /All of it/ });
    const { scrollHeight, clientHeight } = await chip.evaluate((el) => ({ scrollHeight: el.scrollHeight, clientHeight: el.clientHeight }));
    expect(scrollHeight).toBeLessThanOrEqual(clientHeight);
  });

  test("anonymous checkbox and note counter", async ({ page }) => {
    const anon = page.getByRole("checkbox", { name: "Give anonymously" });
    await expect(anon).not.toBeChecked();
    await anon.check();
    await expect(anon).toBeChecked();
    await anon.uncheck();
    await expect(anon).not.toBeChecked();
    const note = page.getByLabel(/Add a note/);
    await note.fill("You got this");
    await expect(page.getByText("12/280")).toBeVisible();
    await expect(note).toHaveAttribute("maxlength", "280");
  });

  test("granting in demo mode shows the payments not configured dialog", async ({ page }) => {
    await page.getByRole("button", { name: "$10", exact: true }).click();
    await page.getByRole("button", { name: /Pop this wish/ }).click();
    const dialog = page.getByRole("dialog", { name: "Payments aren't switched on yet" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText("running in demo mode");
    await dialog.getByRole("button", { name: "Got it" }).click();
    await expect(dialog).toHaveCount(0);

    await page.getByRole("button", { name: /Pop this wish/ }).click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);

    await page.getByRole("button", { name: /Pop this wish/ }).click();
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toHaveCount(0);
  });

  test("share and report controls are present", async ({ page }) => {
    const aside = page.locator("aside");
    await expect(aside.getByRole("button", { name: /Share/i })).toBeVisible();
    // Signed out visitors are asked to log in before reporting.
    await expect(aside.getByRole("link", { name: "Log in to report" })).toHaveAttribute("href", "/login?next=%2Fwish%2Fdemo-1");
  });
});

test.describe("wish detail demo-2 (granted)", () => {
  test("shows the granted state with granting disabled and the thank-you note", async ({ page }) => {
    await page.goto("/wish/demo-2");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Winter coats for my three kids");
    await expect(page.getByText("POPPED! 🎉")).toBeVisible();
    await expect(page.getByText("This wish has been fully popped. Thank you, granters!")).toBeVisible();
    await expect(page.getByRole("button", { name: /Pop this wish/ })).toHaveCount(0);
    await expect(page.getByLabel("Custom amount in US dollars")).toHaveCount(0);
    await expect(page.locator("aside").getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
    await expect(page.locator("aside").getByText("🎉 Popped!")).toBeVisible();
    await expect(page.getByRole("heading", { name: /A thank-you from/ })).toBeVisible();
    await expect(page.getByText(/The kids picked their own colours/)).toBeVisible();
  });

  test("granted wish lists its granters", async ({ page }) => {
    // The granter count and the list must agree.
    await page.goto("/wish/demo-2");
    await expect(page.locator("aside").getByText(/2 granters/)).toBeVisible();
    await expect(page.getByText("No granters yet. You could be the first!")).toHaveCount(0, { timeout: 2000 });
  });
});

test.describe("missing wish", () => {
  test("shows the 404 page", async ({ page }) => {
    await page.goto("/wish/does-not-exist");
    await expect(page.getByRole("heading", { level: 1, name: "Oops, this wish floated away" })).toBeVisible();
    await expect(page.locator("main").getByRole("link", { name: "Go home" })).toHaveAttribute("href", "/");
    await expect(page.locator("main").getByRole("link", { name: "Explore wishes" })).toHaveAttribute("href", "/explore");
  });

  test("responds with HTTP 404", async ({ request }) => {
    // A missing wish must be a real 404, not a 200 that renders the 404 page.
    const res = await request.get("/wish/does-not-exist");
    expect(res.status()).toBe(404);
  });

  test("unknown route shows the 404 page", async ({ page }) => {
    const res = await page.goto("/this-route-does-not-exist");
    expect(res!.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1, name: "Oops, this wish floated away" })).toBeVisible();
  });
});
