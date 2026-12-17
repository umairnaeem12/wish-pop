"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getViewer } from "@/lib/auth";
import { MAX_PAYOUT_METHODS, PAYOUT_KINDS, payoutKindOf, type PayoutKind } from "@/lib/config";
import { isSupabaseReady } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { textField } from "@/lib/text-field";

export type PayoutActionState = { ok: boolean; message: string } | null;

const KIND_IDS = PAYOUT_KINDS.map((k) => k.id) as [PayoutKind, ...PayoutKind[]];

const saveSchema = z.object({
  id: z.uuid().optional(),
  kind: z.enum(KIND_IDS, "Pick how people can pay you."),
  label: textField(0, 40, "", "Keep the name to 40 characters or fewer."),
  details: textField(3, 500, "Add the details someone needs to send you money.", "Keep the details to 500 characters or fewer."),
});

const SUSPENDED = "Your account is suspended, so you can't change your payment details right now.";

function refresh() {
  revalidatePath("/payouts");
  revalidatePath("/dashboard");
  revalidatePath("/wishes/new");
}

export async function savePayoutMethod(_prev: PayoutActionState, formData: FormData): Promise<PayoutActionState> {
  if (!isSupabaseReady) return { ok: false, message: "Payment details are switched off in demo mode." };
  const viewer = await getViewer();
  if (!viewer) return { ok: false, message: "Please log in again." };
  if (viewer.profile.is_banned) return { ok: false, message: SUSPENDED };

  const parsed = saveSchema.safeParse({
    id: formData.get("id") || undefined,
    kind: formData.get("kind") ?? "",
    label: formData.get("label") ?? "",
    details: formData.get("details") ?? "",
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the form." };

  const { id, kind, details } = parsed.data;
  const label = parsed.data.label || payoutKindOf(kind).label;
  const admin = createAdminClient();

  if (id) {
    // Matching on user_id too means nobody can edit someone else's method by guessing an id.
    const { data, error } = await admin
      .from("payout_methods")
      .update({ kind, label, details })
      .eq("id", id)
      .eq("user_id", viewer.id)
      .select("id");
    if (error) {
      console.error("update payout method failed", error);
      return { ok: false, message: "We could not save that change. Please try again." };
    }
    if (!data?.length) return { ok: false, message: "That payment method no longer exists. Refresh the page." };
    refresh();
    return { ok: true, message: `${label} updated.` };
  }

  const { error } = await admin.from("payout_methods").insert({ user_id: viewer.id, kind, label, details });
  if (error) {
    if (error.message.includes("too_many_payout_methods")) {
      return { ok: false, message: `You can keep up to ${MAX_PAYOUT_METHODS} payment methods. Remove one to add another.` };
    }
    console.error("insert payout method failed", error);
    return { ok: false, message: "We could not add that. Please try again." };
  }
  refresh();
  return { ok: true, message: `${label} added. Granters will see it once they promise a gift.` };
}

export async function deletePayoutMethod(_prev: PayoutActionState, formData: FormData): Promise<PayoutActionState> {
  if (!isSupabaseReady) return { ok: false, message: "Payment details are switched off in demo mode." };
  const viewer = await getViewer();
  if (!viewer) return { ok: false, message: "Please log in again." };
  if (viewer.profile.is_banned) return { ok: false, message: SUSPENDED };

  const id = z.uuid().safeParse(formData.get("id"));
  if (!id.success) return { ok: false, message: "That payment method could not be found." };

  // Locked in the database, so two tabs cannot remove the last method while a gift is on its way.
  const { error } = await createAdminClient().rpc("delete_payout_method", { p_method_id: id.data, p_user_id: viewer.id });
  if (error) {
    if (error.message.includes("method_not_found")) {
      refresh();
      return { ok: false, message: "That payment method was already removed." };
    }
    if (error.message.includes("last_method_open_gifts")) {
      return {
        ok: false,
        message: "Someone is sending you a gift right now. Add another payment method before removing your last one.",
      };
    }
    console.error("delete_payout_method failed", error);
    return { ok: false, message: "We could not remove that. Please try again." };
  }
  refresh();
  return { ok: true, message: "Removed." };
}
