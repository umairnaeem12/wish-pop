"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getViewer } from "@/lib/auth";
import { isSupabaseReady } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

export type GiftEmailsState = { ok: boolean; message: string; enabled: boolean } | null;

const schema = z.object({ enabled: z.enum(["true", "false"]) });

export async function updateGiftEmails(prev: GiftEmailsState, formData: FormData): Promise<GiftEmailsState> {
  const parsed = schema.safeParse({ enabled: formData.get("enabled") });
  const requested = parsed.success && parsed.data.enabled === "true";
  // On failure the switch goes back to where it was.
  const unchanged = (message: string): GiftEmailsState => ({ ok: false, message, enabled: prev?.enabled ?? !requested });

  if (!isSupabaseReady) return unchanged("Email settings are switched off in demo mode.");
  const viewer = await getViewer();
  if (!viewer) return unchanged("Please log in again.");
  if (viewer.profile.is_banned) return unchanged("Your account is suspended, so you can't change settings right now.");
  if (!parsed.success) return unchanged("Please try that again.");

  const { error } = await createAdminClient()
    .from("profiles")
    .update({ email_gift_notifications: requested })
    .eq("id", viewer.id);
  if (error) {
    console.error("update email_gift_notifications failed", error.message);
    return unchanged("We couldn't save that. Please try again.");
  }

  revalidatePath("/settings");
  return {
    ok: true,
    enabled: requested,
    message: requested ? "Gift emails are on. 💌" : "Gift emails are off. You'll still see every update in the app.",
  };
}
