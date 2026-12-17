import { createHmac } from "node:crypto";
import { test, expect, login } from "./fixtures";
import { adminClient, runUsers } from "./supabase-admin";

// Spec 002. Uses the seed user and only flips a profile flag; no email is sent (e2e users are @example.com).
test.describe.configure({ mode: "serial" });

// Same signature as src/lib/email/unsubscribe.ts.
function token(userId: string) {
  adminClient();
  const key = (process.env.SUPABASE_SECRET_KEY ?? "").trim().replace(/^["']|["']$/g, "").trim();
  return createHmac("sha256", `wishpop:email-unsubscribe:v1:${key}`).update(userId).digest("base64url");
}

async function giftEmailsOn(userId: string) {
  const { data, error } = await adminClient().from("profiles").select("email_gift_notifications").eq("id", userId).single();
  if (error) throw error;
  return data.email_gift_notifications as boolean;
}

async function setGiftEmails(userId: string, on: boolean) {
  const { error } = await adminClient().from("profiles").update({ email_gift_notifications: on }).eq("id", userId);
  if (error) throw error;
}

test.describe("gift email settings", () => {
  test.skip(({ isMobile }) => isMobile, "writes to a shared user, so it runs once on desktop");

  const seed = () => runUsers().seed;

  test.beforeEach(async () => setGiftEmails(seed().id, true));
  test.afterAll(async () => setGiftEmails(seed().id, true));

  test("the Settings switch turns gift emails off and on", async ({ page }) => {
    await login(page, seed(), "/settings");
    await page.goto("/settings#emails");
    const toggle = page.getByRole("switch", { name: "Gift emails" });
    await expect(toggle).toHaveAttribute("aria-checked", "true");

    await toggle.click();
    await expect(page.getByRole("status").filter({ hasText: "Gift emails are off" })).toBeVisible();
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    await expect.poll(() => giftEmailsOn(seed().id)).toBe(false);

    await page.reload();
    await expect(page.getByRole("switch", { name: "Gift emails" })).toHaveAttribute("aria-checked", "false");
    await page.getByRole("switch", { name: "Gift emails" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Gift emails are on" })).toBeVisible();
    await expect.poll(() => giftEmailsOn(seed().id)).toBe(true);
  });

  test("the unsubscribe link asks first, then turns gift emails off while signed out", async ({ page }) => {
    const { id } = seed();
    await page.goto(`/api/email/unsubscribe?u=${id}&t=${token(id)}`);
    // Opening the link only asks, so a mail scanner following it changes nothing.
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Turn off gift emails?");
    expect(await giftEmailsOn(id)).toBe(true);
    await page.getByRole("button", { name: "Turn off gift emails" }).click();
    await expect(page).toHaveURL(/\/email\/unsubscribed\?status=done$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Gift emails are off");
    await expect(page.getByRole("link", { name: "Turn emails back on" })).toHaveAttribute("href", "/settings#emails");
    await expect.poll(() => giftEmailsOn(id)).toBe(false);
  });

  test("one-click unsubscribe answers 200 to the mail app", async ({ request }) => {
    const { id } = seed();
    const res = await request.post(`/api/email/unsubscribe?u=${id}&t=${token(id)}`, {
      form: { "List-Unsubscribe": "One-Click" },
      maxRedirects: 0,
    });
    expect(res.status()).toBe(200);
    await expect.poll(() => giftEmailsOn(id)).toBe(false);
  });

  test("a wrong token changes nothing", async ({ page, request }) => {
    const { id } = seed();
    const other = runUsers().wisher.id;
    await page.goto(`/api/email/unsubscribe?u=${id}&t=${token(other)}`);
    await expect(page).toHaveURL(/\/email\/unsubscribed\?status=invalid$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("That link didn't work");

    const res = await request.post(`/api/email/unsubscribe?u=${id}&t=nope`, { maxRedirects: 0 });
    expect(res.status()).toBe(400);
    expect(await giftEmailsOn(id)).toBe(true);
  });
});
