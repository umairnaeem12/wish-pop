"use server";

import { after } from "next/server";
import { createElement } from "react";
import { z } from "zod";
import { getViewer } from "@/lib/auth";
import { isSupabaseReady, siteUrl, SUPPORT_EMAIL } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { sendEmail } from "@/lib/email/send";
import { PasswordChangedEmail, subject as passwordChangedSubject } from "@/emails/password-changed";

export type PasswordState = { ok: boolean; message: string } | null;

const MIN = 8;

const schema = z
  .object({
    password: z.string().min(MIN, `Use at least ${MIN} characters.`).max(72, "Keep your password to 72 characters or fewer."),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, "The two passwords don't match.");

// "17 Dec 2026, 1:57 AM UTC"
function formatChangedAt(date: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "UTC",
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  return `${parts.day} ${parts.month} ${parts.year}, ${parts.hour}:${parts.minute} ${String(parts.dayPeriod).toUpperCase()} UTC`;
}

function friendlyError(error: { code?: string; message: string; status?: number }) {
  const text = `${error.code ?? ""} ${error.message}`.toLowerCase();
  if (text.includes("same_password") || text.includes("different")) return "That's your current password. Pick a new one.";
  if (text.includes("weak")) return "That password is too easy to guess. Try a longer one.";
  if (text.includes("session") || error.status === 401) return "Please log in again.";
  return "We couldn't save your password. Please try again.";
}

export async function changePassword(_prev: PasswordState, formData: FormData): Promise<PasswordState> {
  if (!isSupabaseReady) return { ok: false, message: "Passwords are switched off in demo mode." };
  const viewer = await getViewer();
  if (!viewer) return { ok: false, message: "Please log in again." };

  const parsed = schema.safeParse({ password: formData.get("password") ?? "", confirm: formData.get("confirm") ?? "" });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the form." };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, message: friendlyError(error) };

  const to = viewer.email;
  if (to) {
    const props = {
      name: viewer.profile.display_name || null,
      changedAt: formatChangedAt(new Date()),
      resetUrl: `${siteUrl()}/login?mode=reset`,
      supportEmail: SUPPORT_EMAIL || null,
    };
    after(async () => {
      await sendEmail({ to, subject: passwordChangedSubject, react: createElement(PasswordChangedEmail, props) });
    });
  }

  return { ok: true, message: "Password saved. You can use it next time you log in." };
}
