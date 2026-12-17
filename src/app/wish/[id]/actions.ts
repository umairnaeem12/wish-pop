"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { getViewer } from "@/lib/auth";
import { isSupabaseReady } from "@/lib/env";
import { deliverPendingEmails } from "@/lib/email/gift-emails";
import { createAdminClient } from "@/lib/supabase/admin";
import { textField } from "@/lib/text-field";

export type ActionState = { ok: boolean; message: string } | null;

const REPORT_REASONS = ["scam", "inappropriate", "duplicate", "already_fulfilled", "other"] as const;

const reportSchema = z.object({
  wishId: z.uuid(),
  reason: z.enum(REPORT_REASONS),
  details: textField(0, 500, "", "Keep the details to 500 characters or fewer.").optional(),
});

export async function reportWishAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!isSupabaseReady) return { ok: false, message: "Reporting is switched off in demo mode." };
  const viewer = await getViewer();
  if (!viewer) return { ok: false, message: "Please log in to report a wish." };
  if (viewer.profile.is_banned) return { ok: false, message: "Your account can't send reports right now." };

  const parsed = reportSchema.safeParse({
    wishId: formData.get("wishId"),
    reason: formData.get("reason"),
    details: formData.get("details") || undefined,
  });
  if (!parsed.success) return { ok: false, message: "Please pick a reason for the report." };

  const admin = createAdminClient();
  const { data: wish } = await admin.from("wishes").select("user_id").eq("id", parsed.data.wishId).maybeSingle();
  if (!wish) return { ok: false, message: "That wish no longer exists." };
  if (wish.user_id === viewer.id) return { ok: false, message: "You can't report your own wish." };

  const { error } = await admin.rpc("report_wish", {
    p_user_id: viewer.id,
    p_wish_id: parsed.data.wishId,
    p_reason: parsed.data.reason,
    p_details: parsed.data.details ?? "",
  });
  if (error) {
    console.error("report_wish failed", error);
    return { ok: false, message: "We couldn't send your report. Please try again." };
  }

  after(deliverPendingEmails);
  revalidatePath("/explore");
  revalidatePath(`/wish/${parsed.data.wishId}`);
  return { ok: true, message: "Thanks for looking out! Our team will review this wish." };
}

const thankYouSchema = z.object({
  wishId: z.uuid(),
  note: textField(10, 1000, "Write at least a short sentence.", "Keep it to 1000 characters or fewer."),
});

export async function thankYouAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (!isSupabaseReady) return { ok: false, message: "Thank-you notes are switched off in demo mode." };
  const viewer = await getViewer();
  if (!viewer) return { ok: false, message: "Please log in first." };
  // The thank-you pays a credit back, so a suspended account must not earn it.
  if (viewer.profile.is_banned) return { ok: false, message: "Your account is suspended, so you can't post a thank-you right now." };

  const parsed = thankYouSchema.safeParse({ wishId: formData.get("wishId"), note: formData.get("note") });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check your note." };

  const { error } = await createAdminClient().rpc("submit_thank_you", {
    p_user_id: viewer.id,
    p_wish_id: parsed.data.wishId,
    p_note: parsed.data.note,
  });
  if (error) {
    if (error.message.includes("thank_you_not_allowed")) {
      return { ok: false, message: "A thank-you can only be posted once, after your wish is fully granted." };
    }
    console.error("submit_thank_you failed", error);
    return { ok: false, message: "We couldn't save your note. Please try again." };
  }

  // The bonus credit shows in the header, which lives in the root layout.
  revalidatePath("/", "layout");
  return { ok: true, message: "Your thank-you is live, and a free credit is on its way to you! 🎟️" };
}
