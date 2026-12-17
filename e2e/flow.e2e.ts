import type { Browser, BrowserContext, Page } from "@playwright/test";
import { test, expect, login, trackConsole } from "./fixtures";
import { adminClient, runId, runUsers } from "./supabase-admin";

// One story, in order, against the real Supabase project. Desktop only (see playwright.config.ts).
test.describe.configure({ mode: "serial" });

const ACTION_TIMEOUT = { timeout: 20_000 };

let contexts: BrowserContext[] = [];
let wisher: Page;
let granter: Page;
let admin: Page;
const consoleErrors: string[] = [];

let details = "";
let wishTitle = "";
let wishId = "";
let giftA = "";
let giftB = "";

async function newPage(browser: Browser, clipboard = false, reducedMotion: "reduce" | "no-preference" = "no-preference") {
  const baseURL = test.info().project.use.baseURL;
  const ctx = await browser.newContext({ baseURL, viewport: { width: 1280, height: 800 }, reducedMotion });
  if (clipboard) await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: baseURL });
  contexts.push(ctx);
  const page = await ctx.newPage();
  (page as Page & { errors?: string[] }).errors = trackConsole(page);
  return page;
}

function drainErrors(...pages: Page[]) {
  const all = [...consoleErrors];
  consoleErrors.length = 0;
  for (const p of pages) {
    const e = (p as Page & { errors?: string[] }).errors;
    if (e) all.push(...e.splice(0, e.length));
  }
  return all;
}

const creditPill = (page: Page) => page.locator("header a[title='Your wish credits']");
const giftCard = (page: Page, id?: string) => page.locator(id ? `section[data-gift-id="${id}"]` : "section[data-gift-id]");
const incoming = (page: Page, id: string) => page.locator(`#gifts li[data-gift-id="${id}"]`);

test.beforeAll(async ({ browser }) => {
  const users = runUsers();
  details = `JazzCash 0300-${runId()} Ali E2E private`;
  wishTitle = `E2E flow wish ${runId()}`;
  wisher = await newPage(browser);
  granter = await newPage(browser, true);
  // The armed admin button wiggles forever, which Playwright reads as never stable; reduced motion stops it.
  admin = await newPage(browser, false, "reduce");
  await login(wisher, users.wisher);
  await login(granter, users.granter);
  await login(admin, users.admin);
});

test.afterEach(async () => {
  const errors = drainErrors(wisher, granter, admin);
  expect(errors, `console errors:\n${errors.join("\n")}`).toEqual([]);
});

test.afterAll(async () => {
  for (const ctx of contexts) await ctx.close();
  contexts = [];
});

test("wisher hits the posting gate, adds JazzCash and posts a wish with the signup credit", async () => {
  await wisher.goto("/dashboard");
  await expect(creditPill(wisher)).toHaveText("🎟️ 1 credit");

  await wisher.goto("/wishes/new");
  await expect(wisher.getByRole("heading", { name: "First, how should people pay you?" })).toBeVisible();
  await wisher.getByRole("link", { name: "💸 Add payment details" }).click();
  await expect(wisher).toHaveURL(/\/payouts\?next=(%2F|\/)wishes(%2F|\/)new$/);
  await expect(wisher.getByRole("heading", { level: 1, name: "Tell granters where to send gifts" })).toBeVisible();
  await expect(wisher.getByTestId("payout-count")).toHaveText("0 of 5");

  const kinds = wisher.locator("fieldset", { has: wisher.getByText("How can people pay you?") });
  // The wisher's profile country is Pakistan, so its methods come first and the rest wait behind Show all.
  await expect(kinds.getByText("Popular in Pakistan")).toBeVisible();
  await expect(kinds.getByRole("radio", { name: "PIX" })).toHaveCount(0);
  await kinds.getByRole("button", { name: "Show all payment methods" }).click();
  await expect(kinds.getByText("Americas")).toBeVisible();
  await expect(kinds.getByRole("radio", { name: "PIX" })).toHaveCount(1);
  await expect(kinds.getByRole("radio", { name: "JazzCash" })).toHaveCount(1);
  await kinds.getByRole("button", { name: "Show fewer payment methods" }).click();
  await kinds.locator("label", { hasText: "JazzCash" }).click();
  await expect(wisher.getByRole("radio", { name: "JazzCash" })).toBeChecked();
  await expect(wisher.getByLabel("Name it")).toHaveValue("JazzCash");
  await wisher.getByLabel("Details a granter needs").fill(details);
  await wisher.getByRole("button", { name: "💸 Add it" }).click();

  await expect(wisher.getByTestId("payout-count")).toHaveText("1 of 5", ACTION_TIMEOUT);
  await expect(wisher.getByText(details)).toBeVisible();
  await expect(wisher.getByRole("button", { name: "Edit JazzCash" })).toBeVisible();
  await wisher.getByRole("link", { name: "✨ Back to posting my wish" }).click();

  await expect(wisher).toHaveURL(/\/wishes\/new$/);
  await wisher.locator("#wish-title").fill(wishTitle);
  await wisher.getByRole("button", { name: /Education/ }).click();
  await wisher.getByRole("button", { name: "Next", exact: true }).click();
  await wisher.locator("#wish-story").fill("I need help with a course fee so I can finish my studies this year. Thank you!");
  await wisher.getByRole("button", { name: "Next", exact: true }).click();
  await wisher.locator("#wish-amount").fill("20");
  // The wisher's profile country is Pakistan, so another country in the city box gets a warning.
  await wisher.getByLabel("City or town").fill("India");
  await expect(wisher.getByRole("status").filter({ hasText: "“India” is a country, not a city." })).toContainText("🇵🇰 Pakistan");
  await wisher.getByLabel("City or town").fill("Lahore");
  await expect(wisher.getByText("is a country, not a city")).toHaveCount(0);
  await wisher.getByRole("button", { name: "Next", exact: true }).click();
  await expect(wisher.getByText("Uses 1 credit. You have 1.")).toBeVisible();
  await expect(wisher).toHaveURL(/\/wishes\/new$/);
  await wisher.getByRole("button", { name: "✨ Post my wish" }).click();

  await expect(wisher).toHaveURL(/\/wish\/[0-9a-f-]{36}\?new=1$/, ACTION_TIMEOUT);
  wishId = new URL(wisher.url()).pathname.split("/").pop()!;
  await expect(wisher.getByText("Your wish is live!")).toBeVisible();
  await expect(wisher.getByRole("heading", { level: 1 })).toHaveText(wishTitle);
  // The owner never gets a pledge form.
  await expect(wisher.getByRole("button", { name: /I promise|Promise to grant/ })).toHaveCount(0);

  // The header pill updates with the spend, no manual reload.
  await expect(creditPill(wisher)).toHaveText("🎟️ 0 credits");
  await wisher.goto("/credits");
  await expect(wisher.locator("main").getByText("🎟️ You have 0 credits")).toBeVisible();
  const history = wisher.getByRole("list", { name: "Credit history" }).getByRole("listitem");
  await expect(history).toHaveCount(2);
  await expect(history.nth(0)).toContainText(`−1Posted “${wishTitle}”`);
  await expect(history.nth(0)).toContainText("Balance0");
  await expect(history.nth(1)).toContainText("+1Free starter credit");
  await expect(history.nth(1)).toContainText("Balance1");
  await expect(creditPill(wisher)).toHaveText("🎟️ 0 credits");

  const db = adminClient();
  const { data: wish } = await db.from("wishes").select("amount_cents, status, user_id").eq("id", wishId).single();
  expect(wish).toMatchObject({ amount_cents: 2000, status: "live", user_id: runUsers().wisher.id });
  const { data: ledger } = await db.from("credit_ledger").select("delta, reason").eq("user_id", runUsers().wisher.id).order("id");
  expect(ledger).toEqual([
    { delta: 1, reason: "signup_bonus" },
    { delta: -1, reason: "post_wish" },
  ]);
});

// Guards a past bug where React reused the Next button as the submit button and posted mid-click.
test("clicking Next on the cost step shows the review step and does not post yet", async () => {
  const db = adminClient();
  const me = runUsers().admin;
  await db.from("payout_methods").insert({ user_id: me.id, kind: "wise", label: "Wise", details: "admin@example.com" });
  await admin.goto("/wishes/new");
  await admin.locator("#wish-title").fill(`E2E review step ${runId()}`);
  await admin.getByRole("button", { name: /Health/ }).click();
  await admin.getByRole("button", { name: "Next", exact: true }).click();
  await admin.locator("#wish-story").fill("Checking that the last step waits for the Post my wish button before posting.");
  await admin.getByRole("button", { name: "Next", exact: true }).click();
  await admin.locator("#wish-amount").fill("15");
  await admin.getByRole("button", { name: "Next", exact: true }).click();
  await expect(admin.getByText("Ready to pop?")).toBeVisible();
  await admin.waitForTimeout(1500);
  await expect(admin).toHaveURL(/\/wishes\/new$/);
  await expect(admin.getByRole("button", { name: "✨ Post my wish" })).toBeVisible();
  const { count } = await db.from("wishes").select("id", { count: "exact", head: true }).eq("user_id", me.id);
  expect(count).toBe(0);
});

test("signed-out visitors and granters without a gift never receive the payout details", async ({ browser, request }) => {
  const visitor = await newPage(browser);
  await visitor.goto(`/wish/${wishId}`);
  await expect(visitor.getByRole("heading", { level: 1 })).toHaveText(wishTitle);
  await expect(visitor.locator("aside").getByRole("link", { name: "🎈 Log in to grant" })).toBeVisible();
  expect(await visitor.content()).not.toContain(details);
  expect(await (await request.get(`/wish/${wishId}`)).text()).not.toContain(details);

  await granter.goto(`/wish/${wishId}`);
  await expect(granter.getByRole("button", { name: "🎈 I promise $20.00" })).toBeVisible();
  expect(await granter.content()).not.toContain(details);
  drainErrors(visitor).forEach((e) => consoleErrors.push(e));
});

test("granter checks amounts, promises, cancels, then promises part of the wish", async () => {
  await granter.goto(`/wish/${wishId}`);
  const aside = granter.locator("aside");
  await expect(aside.getByRole("button", { name: /All of it · \$20/ })).toHaveAttribute("aria-pressed", "true");
  await expect(aside.getByRole("button", { name: "$5", exact: true })).toBeVisible();
  await expect(aside.getByRole("button", { name: "$10", exact: true })).toBeVisible();
  await expect(aside.getByText(/^Wishpop does not hold or check gifts\./)).toBeVisible();

  const custom = granter.getByLabel("Custom amount in US dollars");
  await custom.fill("0.50");
  await expect(aside.getByText("The smallest gift is $1.00.")).toBeVisible();
  await expect(custom).toHaveAttribute("aria-invalid", "true");
  await expect(aside.getByRole("button", { name: "🎈 Promise to grant" })).toBeVisible();
  await custom.fill("500");
  await expect(aside.getByText("Only $20.00 is still needed for this wish.")).toBeVisible();
  await custom.fill("19.50");
  await expect(aside.getByText("Give $20.00 to finish it, or at most $19.00.")).toBeVisible();
  await custom.fill("7");
  await expect(aside.getByRole("button", { name: "🎈 I promise $7.00" })).toBeVisible();

  // Promise, then cancel it with two taps.
  await aside.getByRole("button", { name: "$5", exact: true }).click();
  await aside.getByRole("button", { name: "🎈 I promise $5.00" }).click();
  await expect(giftCard(granter)).toHaveCount(1, ACTION_TIMEOUT);
  await expect(giftCard(granter).locator("[data-gift-status]")).toHaveAttribute("data-gift-status", "pledged");
  const cancel = giftCard(granter).getByRole("button", { name: "Cancel my promise" });
  await cancel.click();
  await giftCard(granter).getByRole("button", { name: "Tap again to cancel it" }).click();
  await expect(giftCard(granter)).toHaveCount(0, ACTION_TIMEOUT);
  await expect(aside.getByRole("button", { name: "🎈 I promise $20.00" })).toBeVisible();
  expect(await granter.content()).not.toContain(details);
  const { data: cancelled } = await adminClient().from("grants").select("status").eq("wish_id", wishId);
  expect(cancelled).toEqual([{ status: "cancelled" }]);

  // The real promise.
  await aside.getByRole("button", { name: "$5", exact: true }).click();
  await granter.getByLabel("Add a note (optional)").fill("Good luck with the course!");
  await aside.getByRole("button", { name: "🎈 I promise $5.00" }).click();
  const card = giftCard(granter);
  await expect(card).toHaveCount(1, ACTION_TIMEOUT);
  giftA = (await card.getAttribute("data-gift-id"))!;
  await expect(card.getByRole("heading", { name: "Your gift · $5.00" })).toBeVisible();
  await expect(card.locator("[data-gift-status]")).toHaveText(/Promised/);
  await expect(card.getByText(details)).toBeVisible();
  await card.getByRole("button", { name: "Copy JazzCash details" }).click();
  await expect(card.getByRole("button", { name: "Copy JazzCash details" })).toHaveText(/Copied!/);
  expect(await granter.evaluate(() => navigator.clipboard.readText())).toBe(details);
  await expect(granter.getByTestId("on-the-way")).toHaveText(/\+ \$5 on the way/);
});

test("wisher cannot delete the last payout method while a gift is open", async () => {
  // src/app/payouts/actions.ts:87 now calls delete_payout_method from supabase/migrations/0003_gift_safety.sql:130.
  // Until 0003 is applied to the project, every delete fails with "We could not remove that".
  const { error: probe } = await adminClient().rpc("delete_payout_method", {
    p_method_id: "00000000-0000-4000-8000-000000000000",
    p_user_id: "00000000-0000-4000-8000-000000000000",
  });
  test.fixme(probe?.code === "PGRST202", "migration 0003 (delete_payout_method) is not applied to the Supabase project");
  await wisher.goto("/payouts");
  await wisher.getByRole("button", { name: "Delete JazzCash" }).click();
  await wisher.getByRole("button", { name: "Yes, remove it" }).click();
  await expect(wisher.locator("main").getByRole("alert")).toHaveText(
    "Someone is sending you a gift right now. Add another payment method before removing your last one.",
    ACTION_TIMEOUT,
  );
  await wisher.getByRole("button", { name: "Keep it" }).click();
  await expect(wisher.getByTestId("payout-count")).toHaveText("1 of 5");
  await wisher.reload();
  await expect(wisher.getByText(details)).toBeVisible();
});

test("granter marks the gift as sent with a reference", async () => {
  await granter.goto(`/wish/${wishId}`);
  const card = giftCard(granter, giftA);
  await card.getByLabel("Payment reference").fill(`TXN-${runId()}-A`);
  await card.getByRole("button", { name: "✅ Mark as sent" }).click();
  await expect(card.getByText("Waiting for the wisher to confirm")).toBeVisible(ACTION_TIMEOUT);
  await expect(card.locator("[data-gift-status]")).toHaveAttribute("data-gift-status", "sent");
  await expect(card.getByText(`TXN-${runId()}-A`)).toBeVisible();

  await granter.goto("/dashboard#my-gifts");
  await expect(granter.getByRole("heading", { name: "Gifts you are sending" })).toBeVisible();
  await expect(granter.locator(`#my-gifts li[data-gift-id="${giftA}"] [data-gift-status]`)).toHaveText(/Sent/);
});

test("wisher confirms Received and the jar and supporters update", async () => {
  await wisher.goto("/dashboard#gifts");
  await expect(wisher.getByRole("heading", { name: "Gifts for your wishes" })).toBeVisible();
  const row = incoming(wisher, giftA);
  await expect(row).toContainText("$5.00");
  await expect(row).toContainText(`Reference: TXN-${runId()}-A`);
  await expect(row).toContainText(runUsers().granter.name);
  await expect(row.locator("[data-gift-status]")).toHaveText(/Sent/);
  await row.getByRole("button", { name: "✅ Received" }).click();
  // The confirm form unmounts once the row turns Received, so the badge and hint are the feedback.
  await expect(row.locator("[data-gift-status]")).toHaveText(/Received/, ACTION_TIMEOUT);
  await expect(row).toContainText("Confirmed and counted toward your wish. 🎉");
  await expect(row.getByRole("button", { name: "✅ Received" })).toHaveCount(0);

  await wisher.goto(`/wish/${wishId}`);
  const aside = wisher.locator("aside");
  await expect(aside.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "25");
  await expect(aside.getByText("1 granter · $15 to go")).toBeVisible();
  await expect(wisher.getByRole("heading", { name: /Granters/ })).toContainText("(1)");
  await expect(wisher.getByText(runUsers().granter.name).last()).toBeVisible();
  await expect(wisher.getByText("gave $5")).toBeVisible();
  await expect(wisher.getByText("Good luck with the course!")).toBeVisible();

  await granter.goto(`/wish/${wishId}`);
  await expect(giftCard(granter, giftA).getByText("Gift received!")).toBeVisible();
  await expect(giftCard(granter, giftA).locator("[data-gift-status]")).toHaveText(/Received/);
});

test("granter cannot promise on their own wish", async () => {
  const db = adminClient();
  const me = runUsers().granter;
  await db.from("payout_methods").insert({ user_id: me.id, kind: "paypal", label: "PayPal", details: "granter@example.com" });
  const { data: ownId, error } = await db.rpc("post_wish", {
    p_user_id: me.id,
    p_title: `E2E granter own wish ${runId()}`,
    p_story: "A wish the granter posted, used to check they cannot grant it themselves.",
    p_category: "other",
    p_amount_cents: 1000,
    p_country: "PK",
    p_city: "",
    p_image_url: null,
  });
  expect(error).toBeNull();

  await granter.goto(`/wish/${ownId}`);
  await expect(granter.getByRole("heading", { name: "Your wish", exact: true })).toBeVisible();
  await expect(granter.getByRole("button", { name: /I promise|Promise to grant/ })).toHaveCount(0);
  await expect(granter.getByLabel("Custom amount in US dollars")).toHaveCount(0);
  await expect(granter.getByRole("link", { name: "🎈 Grant this wish" })).toHaveCount(0);

  // The database refuses it too, whatever the page shows.
  const { error: pledgeError } = await db.rpc("pledge_gift", {
    p_wish_id: ownId,
    p_granter_id: me.id,
    p_amount_cents: 500,
    p_anonymous: false,
    p_message: "",
    p_min_cents: 100,
  });
  expect(pledgeError?.message).toContain("own_wish");
});

test("granter promises the rest, wisher says not received, admin counts it", async () => {
  await granter.goto(`/wish/${wishId}`);
  await granter.getByText("🎈 Promise another gift").click();
  const aside = granter.locator("aside");
  await expect(aside.getByRole("button", { name: /All of it · \$15/ })).toHaveAttribute("aria-pressed", "true");
  await aside.getByRole("button", { name: "🎈 I promise $15.00" }).click();
  const card = giftCard(granter).filter({ has: granter.getByRole("heading", { name: "Your gift · $15.00" }) });
  await expect(card).toHaveCount(1, ACTION_TIMEOUT);
  giftB = (await card.getAttribute("data-gift-id"))!;
  await expect(card.getByText(details)).toBeVisible();
  await card.getByLabel("Payment reference").fill(`TXN-${runId()}-B`);
  await card.getByRole("button", { name: "✅ Mark as sent" }).click();
  await expect(card.getByText("Waiting for the wisher to confirm")).toBeVisible(ACTION_TIMEOUT);

  await wisher.goto("/dashboard#gifts");
  const row = incoming(wisher, giftB);
  await row.getByRole("button", { name: "🔎 Not received" }).click();
  await row.getByRole("button", { name: "Tap again: not received" }).click();
  await expect(row.locator("[data-gift-status]")).toHaveText(/Not received/, ACTION_TIMEOUT);
  await expect(row).toContainText("You said it has not arrived. Our team is looking into it.");

  await granter.goto(`/wish/${wishId}`);
  const disputed = giftCard(granter, giftB);
  await expect(disputed.getByText("The wisher has not received it yet")).toBeVisible();
  await expect(disputed.locator("[data-gift-status]")).toHaveAttribute("data-gift-status", "not_received");
  await expect(disputed.getByText(details)).toBeVisible();

  await admin.goto("/admin/gifts");
  const panel = admin.locator("section", { has: admin.getByRole("heading", { name: /^Not received \(\d+\)$/ }) });
  await expect(admin.getByRole("heading", { name: /^Open gifts \(\d+\)$/ })).toBeVisible();
  const item = panel.locator(`li[data-gift-id="${giftB}"]`);
  await expect(item).toContainText(wishTitle);
  await expect(item).toContainText(`TXN-${runId()}-B`);
  await item.getByRole("button", { name: "Count as received" }).click();
  await item.getByRole("button", { name: "Tap again to confirm" }).click();
  // A resolved gift leaves both queues, taking its result message with it.
  await expect(admin.locator(`li[data-gift-id="${giftB}"]`)).toHaveCount(0, ACTION_TIMEOUT);

  const { data: wish } = await adminClient().from("wishes").select("status, raised_cents, supporter_count").eq("id", wishId).single();
  expect(wish).toEqual({ status: "granted", raised_cents: 2000, supporter_count: 2 });

  await wisher.goto(`/wish/${wishId}`);
  await expect(wisher.locator("aside").getByRole("progressbar")).toHaveAttribute("aria-valuenow", "100");
  await expect(wisher.getByText("POPPED! 🎉")).toBeVisible();
  await expect(wisher.locator("aside").getByText("2 granters")).toBeVisible();

  await granter.goto(`/wish/${wishId}`);
  await expect(giftCard(granter, giftB).getByText("Gift received!")).toBeVisible();
  await expect(granter.getByText("🎉 This wish has been fully popped. Thank you, granters!")).toBeVisible();
});
