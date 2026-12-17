"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { getViewer } from "@/lib/auth";
import { isSupabaseReady } from "@/lib/env";
import { deliverPendingEmails } from "@/lib/email/gift-emails";
import { createAdminClient } from "@/lib/supabase/admin";

export type ConfirmGiftState = { ok: boolean; message: string; granted?: boolean } | null;

const schema = z.object({ grantId: z.uuid(), received: z.enum(["yes", "no"]) });

const SUSPENDED = "Your account is suspended, so you can't answer gifts right now.";

function refreshGifts() {
  revalidatePath("/dashboard");
  revalidatePath("/wish/[id]", "page");
}

export async function confirmGiftAction(_prev: ConfirmGiftState, formData: FormData): Promise<ConfirmGiftState> {
  if (!isSupabaseReady) return { ok: false, message: "Gifts are switched off in demo mode." };
  const viewer = await getViewer();
  if (!viewer) return { ok: false, message: "Please log in again." };
  if (viewer.profile.is_banned) return { ok: false, message: SUSPENDED };

  const parsed = schema.safeParse({ grantId: formData.get("grantId"), received: formData.get("received") });
  if (!parsed.success) return { ok: false, message: "That gift could not be found." };
  const received = parsed.data.received === "yes";

  // The function only finds gifts on wishes this viewer owns, which is the ownership check.
  const { data, error } = await createAdminClient().rpc("confirm_gift", {
    p_grant_id: parsed.data.grantId,
    p_wisher_id: viewer.id,
    p_received: received,
  });
  if (error) {
    const known = error.message.includes("gift_not_found") || error.message.includes("gift_not_open");
    if (!known) console.error("confirm_gift failed", error);
    revalidatePath("/dashboard");
    return {
      ok: false,
      message: error.message.includes("gift_not_found")
        ? "That gift could not be found on your wishes."
        : error.message.includes("gift_not_open")
          ? "This gift was already answered. Refresh the page to see where it stands."
          : "We could not save your answer. Please try again.",
    };
  }

  after(deliverPendingEmails);
  revalidatePath("/dashboard");
  revalidatePath("/wish/[id]", "page");
  revalidatePath("/explore");
  if (!received) return { ok: true, message: "Thanks for telling us. The granter and our team have been told." };
  const granted = data === "granted";
  return { ok: true, granted, message: granted ? "Your wish is fully granted! 🎉" : "Marked as received. Your jar just got fuller! 🎉" };
}

export type ReleaseGiftState = { ok: boolean; message: string } | null;

// The wisher frees a promise nobody sent, so its share of the wish opens up again.
export async function declinePledgeAction(_prev: ReleaseGiftState, formData: FormData): Promise<ReleaseGiftState> {
  if (!isSupabaseReady) return { ok: false, message: "Gifts are switched off in demo mode." };
  const viewer = await getViewer();
  if (!viewer) return { ok: false, message: "Please log in again." };
  if (viewer.profile.is_banned) return { ok: false, message: SUSPENDED };

  const grantId = z.uuid().safeParse(formData.get("grantId"));
  if (!grantId.success) return { ok: false, message: "That gift could not be found." };

  // The function only matches unsent gifts on wishes this viewer owns, which is the ownership check.
  const { error } = await createAdminClient().rpc("decline_pledge", { p_grant_id: grantId.data, p_wisher_id: viewer.id });
  if (error) {
    const closed = error.message.includes("gift_not_open");
    if (!closed) console.error("decline_pledge failed", error);
    refreshGifts();
    return {
      ok: false,
      message: closed
        ? "This promise can't be released any more. It may already be marked as sent. Refresh the page to see where it stands."
        : "We could not release that promise. Please try again.",
    };
  }

  after(deliverPendingEmails);
  refreshGifts();
  return { ok: true, message: "Promise released. We told the granter not to send it." };
}
