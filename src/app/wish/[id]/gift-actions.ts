"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { getViewer } from "@/lib/auth";
import { MIN_GRANT_CENTS } from "@/lib/config";
import { isSupabaseReady } from "@/lib/env";
import { formatUsd, grantAmountProblem } from "@/lib/money";
import { deliverPendingEmails } from "@/lib/email/gift-emails";
import { createAdminClient } from "@/lib/supabase/admin";
import { textField } from "@/lib/text-field";

export type GiftActionState = { ok: boolean; message: string } | null;

const DEMO = "Gifts are switched off in demo mode. Add the Supabase keys to try the real flow.";
const SUSPENDED = "Your account is suspended, so you can't change gifts right now.";

// The dashboard and the wish page both use these, and the wish may be hidden, so refresh both.
function refreshGift(wishId?: string) {
  revalidatePath("/dashboard");
  if (wishId) revalidatePath(`/wish/${wishId}`);
}

const PLEDGE_ERRORS: Record<string, string> = {
  wish_not_live: "This wish is not open for gifts right now.",
  banned: "Your account is suspended, so you can't grant wishes right now.",
  own_wish: "This is your own wish, so you can't grant it. Share it instead!",
  no_payout_method: "This wisher has not added payment details yet. Check back soon!",
  already_pledged: "You already have a promise open on this wish. Send it or cancel it first.",
  too_many_open: "You have 5 promises waiting to be sent. Send or cancel one before making another.",
  rate_limited: "That is a lot of promises in one hour! Take a breather and try again a little later.",
  fully_granted: "This wish is already fully granted. 🎉",
  fully_reserved: "Every dollar of this wish is promised right now. If a promise lapses, it opens up again.",
  profile_not_found: "We could not find your profile. Please log out and back in.",
};

const AMOUNT_ERRORS = ["amount_too_high", "amount_too_low", "bad_remainder"];

const pledgeSchema = z.object({
  wishId: z.uuid(),
  amountCents: z.coerce.number("Please choose an amount to give.").int("Please choose an amount to give.").positive("Please choose an amount to give."),
  message: textField(0, 280, "", "Keep your note to 280 characters or fewer."),
  anonymous: z.boolean(),
});

function codeOf(message: string | undefined, codes: string[]) {
  return codes.find((c) => message?.includes(c));
}

export async function pledgeGiftAction(_prev: GiftActionState, formData: FormData): Promise<GiftActionState> {
  if (!isSupabaseReady) return { ok: false, message: DEMO };
  const viewer = await getViewer();
  if (!viewer) return { ok: false, message: "Please log in to grant this wish." };
  if (viewer.profile.is_banned) return { ok: false, message: PLEDGE_ERRORS.banned };

  const parsed = pledgeSchema.safeParse({
    wishId: formData.get("wishId"),
    amountCents: formData.get("amountCents"),
    message: formData.get("message") ?? "",
    anonymous: formData.get("anonymous") === "on",
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check your gift." };
  const { wishId, amountCents, message, anonymous } = parsed.data;

  const { error } = await createAdminClient().rpc("pledge_gift", {
    p_wish_id: wishId,
    p_granter_id: viewer.id,
    p_amount_cents: amountCents,
    p_anonymous: anonymous,
    p_message: message,
    p_min_cents: MIN_GRANT_CENTS,
  });

  if (error) {
    const amountCode = codeOf(error.message, AMOUNT_ERRORS);
    if (amountCode) {
      // DETAIL carries the cents still open, so the hint matches what the database saw.
      const open = Number.parseInt(error.details ?? "", 10);
      const hint = Number.isFinite(open) ? grantAmountProblem(amountCents, open) : null;
      revalidatePath(`/wish/${wishId}`);
      return { ok: false, message: hint ?? "That amount does not fit this wish any more. Please pick another." };
    }
    const code = codeOf(error.message, Object.keys(PLEDGE_ERRORS));
    if (!code) console.error("pledge_gift failed", error);
    if (code === "fully_reserved" || code === "fully_granted") revalidatePath(`/wish/${wishId}`);
    return { ok: false, message: code ? PLEDGE_ERRORS[code] : "We could not save your promise. Please try again." };
  }

  after(deliverPendingEmails);
  revalidatePath(`/wish/${wishId}`);
  revalidatePath("/dashboard");
  return { ok: true, message: `You promised ${formatUsd(amountCents)}. Here is how to send it.` };
}

const sentSchema = z.object({
  grantId: z.uuid(),
  wishId: z.uuid().optional(),
  reference: textField(0, 120, "", "Keep the reference to 120 characters or fewer."),
});

export async function markGiftSentAction(_prev: GiftActionState, formData: FormData): Promise<GiftActionState> {
  if (!isSupabaseReady) return { ok: false, message: DEMO };
  const viewer = await getViewer();
  if (!viewer) return { ok: false, message: "Please log in again." };
  if (viewer.profile.is_banned) return { ok: false, message: SUSPENDED };

  const parsed = sentSchema.safeParse({
    grantId: formData.get("grantId"),
    wishId: formData.get("wishId") || undefined,
    reference: formData.get("reference") ?? "",
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the reference." };

  // The function only matches gifts owned by this granter, which is the ownership check.
  const { error } = await createAdminClient().rpc("mark_gift_sent", {
    p_grant_id: parsed.data.grantId,
    p_granter_id: viewer.id,
    p_reference: parsed.data.reference,
  });
  if (error) {
    if (!error.message.includes("gift_not_open")) console.error("mark_gift_sent failed", error);
    refreshGift(parsed.data.wishId);
    return {
      ok: false,
      message: error.message.includes("gift_not_open")
        ? "This gift can't be marked as sent any more. Refresh the page to see where it stands."
        : "We could not update your gift. Please try again.",
    };
  }

  after(deliverPendingEmails);
  refreshGift(parsed.data.wishId);
  return { ok: true, message: "Thank you! We told the wisher it is on its way." };
}

const cancelSchema = z.object({ grantId: z.uuid(), wishId: z.uuid().optional() });

export async function cancelGiftAction(_prev: GiftActionState, formData: FormData): Promise<GiftActionState> {
  if (!isSupabaseReady) return { ok: false, message: DEMO };
  const viewer = await getViewer();
  if (!viewer) return { ok: false, message: "Please log in again." };
  if (viewer.profile.is_banned) return { ok: false, message: SUSPENDED };

  const parsed = cancelSchema.safeParse({ grantId: formData.get("grantId"), wishId: formData.get("wishId") || undefined });
  if (!parsed.success) return { ok: false, message: "That gift could not be found." };

  const { error } = await createAdminClient().rpc("cancel_gift", { p_grant_id: parsed.data.grantId, p_granter_id: viewer.id });
  if (error) {
    if (!error.message.includes("gift_not_open")) console.error("cancel_gift failed", error);
    refreshGift(parsed.data.wishId);
    return {
      ok: false,
      message: error.message.includes("gift_not_open")
        ? "This promise is already closed. It was marked as sent or released by the wisher."
        : "We could not cancel your gift. Please try again.",
    };
  }

  refreshGift(parsed.data.wishId);
  return { ok: true, message: "Your promise is cancelled and its share is open again." };
}
