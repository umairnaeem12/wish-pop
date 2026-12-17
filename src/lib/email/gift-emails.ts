import "server-only";
import { createElement } from "react";
import { GiftNotificationEmail, subject } from "@/emails/gift-notification";
import { isSupabaseReady, siteUrl } from "../env";
import { createAdminClient } from "../supabase/admin";
import { sendEmail } from "./send";
import { unsubscribeUrl } from "./unsubscribe";

// Keys must match the notification titles written in supabase/migrations exactly. scripts/test-db.mjs reads this map.
export const GIFT_EMAILS: Record<string, { emoji: string; ctaLabel: string }> = {
  "Someone is granting your wish!": { emoji: "🎁", ctaLabel: "See your gift" },
  "A gift is on its way": { emoji: "💌", ctaLabel: "Confirm when it arrives" },
  "Your wish was granted!": { emoji: "🎉", ctaLabel: "Write a thank-you" },
  "Your gift arrived! 🎉": { emoji: "🎈", ctaLabel: "See the wish" },
  "Your gift has not arrived yet": { emoji: "🔎", ctaLabel: "Check your gift" },
  "Your promise was released": { emoji: "🕊️", ctaLabel: "See your gifts" },
  "A wish you promised to is under review": { emoji: "⏸️", ctaLabel: "See your gifts" },
};

const TITLES = Object.keys(GIFT_EMAILS);
const BATCH = 20;
const MAX_BATCHES = 5;

type Claimed = {
  id: string;
  user_id: string;
  email: string;
  display_name: string | null;
  title: string;
  body: string | null;
  link: string | null;
};

function absolute(link: string | null) {
  const path = link?.startsWith("/") && !link.startsWith("//") ? link : "/dashboard";
  return `${siteUrl()}${path}`;
}

async function deliver(row: Claimed) {
  const style = GIFT_EMAILS[row.title];
  if (!style) return false;
  const unsubscribe = unsubscribeUrl(row.user_id);
  const result = await sendEmail({
    to: row.email,
    subject: subject({ title: row.title }),
    react: createElement(GiftNotificationEmail, {
      name: row.display_name,
      emoji: style.emoji,
      title: row.title,
      body: row.body,
      ctaLabel: style.ctaLabel,
      ctaUrl: absolute(row.link),
      unsubscribeUrl: unsubscribe,
    }),
    headers: {
      "List-Unsubscribe": `<${unsubscribe}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  });
  return result.ok;
}

// Sends gift emails for pending notifications. Run it with after() from any action that can create one.
export async function deliverPendingEmails(): Promise<void> {
  if (!isSupabaseReady) return;
  try {
    const admin = createAdminClient();
    for (let round = 0; round < MAX_BATCHES; round += 1) {
      const { data, error } = await admin.rpc("claim_notification_emails", { p_titles: TITLES, p_limit: BATCH });
      if (error) {
        console.error("[email] claim_notification_emails failed", error.message);
        return;
      }
      const rows = (data ?? []) as Claimed[];
      for (const row of rows) {
        let ok = false;
        try {
          ok = await deliver(row);
        } catch (err) {
          console.error(`[email] gift email ${row.id} failed`, err instanceof Error ? err.message : err);
        }
        const { error: finishError } = await admin.rpc("finish_notification_email", { p_id: row.id, p_ok: ok });
        if (finishError) console.error(`[email] finish_notification_email ${row.id} failed`, finishError.message);
      }
      if (rows.length < BATCH) return;
    }
  } catch (err) {
    console.error("[email] gift email delivery failed", err instanceof Error ? err.message : err);
  }
}
