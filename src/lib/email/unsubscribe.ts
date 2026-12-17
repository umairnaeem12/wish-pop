import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { clean, isSupabaseReady, siteUrl } from "../env";
import { createAdminClient } from "../supabase/admin";

// Changing the label invalidates every unsubscribe link already sent.
const LABEL = "wishpop:email-unsubscribe:v1";

function sign(userId: string) {
  const key = clean(process.env.SUPABASE_SECRET_KEY);
  if (!key) throw new Error("SUPABASE_SECRET_KEY is not set");
  return createHmac("sha256", `${LABEL}:${key}`).update(userId).digest("base64url");
}

export function unsubscribeToken(userId: string) {
  return sign(userId);
}

export function unsubscribeUrl(userId: string) {
  const params = new URLSearchParams({ u: userId, t: sign(userId) });
  return `${siteUrl()}/api/email/unsubscribe?${params}`;
}

export function verifyUnsubscribe(userId: string | null | undefined, token: string | null | undefined) {
  if (!userId || !token || !clean(process.env.SUPABASE_SECRET_KEY)) return false;
  const expected = Buffer.from(sign(userId));
  const given = Buffer.from(token);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export type UnsubscribeOutcome = "done" | "invalid" | "error";

export async function turnOffGiftEmails(userId: string | null | undefined, token: string | null | undefined): Promise<UnsubscribeOutcome> {
  const id = z.uuid().safeParse(userId);
  if (!isSupabaseReady || !id.success) return "invalid";
  try {
    if (!verifyUnsubscribe(id.data, token)) return "invalid";
    const { error } = await createAdminClient().from("profiles").update({ email_gift_notifications: false }).eq("id", id.data);
    if (error) {
      console.error("unsubscribe failed", error.message);
      return "error";
    }
    return "done";
  } catch (err) {
    console.error("unsubscribe failed", err instanceof Error ? err.message : err);
    return "error";
  }
}
