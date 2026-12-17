"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getViewer } from "@/lib/auth";
import { CATEGORIES, MAX_WISH_CENTS, MIN_WISH_CENTS, type CategoryId } from "@/lib/config";
import { SUPABASE_URL } from "@/lib/env";
import { formatUsd } from "@/lib/money";
import { createAdminClient } from "@/lib/supabase/admin";
import { textField } from "@/lib/text-field";

export type PostWishState = { ok: boolean; message: string } | null;

const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as [CategoryId, ...CategoryId[]];

const schema = z.object({
  title: textField(5, 90, "Give your wish a title of at least 5 characters.", "Keep the title to 90 characters or fewer."),
  category: z.enum(CATEGORY_IDS, "Pick a category for your wish."),
  story: textField(30, 3000, "Tell us a little more: at least 30 characters.", "Keep your story to 3000 characters or fewer."),
  amount: z.coerce
    .number("Enter how much your wish costs.")
    .transform((dollars) => Math.round(dollars * 100))
    .pipe(
      z
        .number()
        .int()
        .min(MIN_WISH_CENTS, `Wishes start at ${formatUsd(MIN_WISH_CENTS, { compact: true })}.`)
        .max(MAX_WISH_CENTS, `Wishes can be up to ${formatUsd(MAX_WISH_CENTS, { compact: true })}.`),
    ),
  city: textField(0, 80, "", "Keep the city to 80 characters or fewer."),
  image_url: z.string().trim(),
});

const ERRORS: Record<string, string> = {
  no_credits: "You are out of credits. Grab a pack to post this wish.",
  banned: "Your account is suspended, so you cannot post wishes.",
  profile_not_found: "We could not find your profile. Please log out and back in.",
  no_payout_method: "Add your payment details first, so granters know where to send gifts. No credit was used.",
};

export async function createWish(_prev: PostWishState, formData: FormData): Promise<PostWishState> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, message: "Please log in again to post your wish." };
  const { profile } = viewer;

  if (profile.is_banned) return { ok: false, message: ERRORS.banned };
  if (!profile.country) return { ok: false, message: "Add your country in Settings first, so it can show on your wish." };
  if (profile.credits < 1) return { ok: false, message: ERRORS.no_credits };

  const parsed = schema.safeParse({
    title: formData.get("title") ?? "",
    category: formData.get("category") ?? "",
    story: formData.get("story") ?? "",
    amount: formData.get("amount") ?? "",
    city: formData.get("city") ?? "",
    image_url: formData.get("image_url") ?? "",
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check your wish." };

  const data = parsed.data;
  // Only accept photos the user uploaded into their own folder in our bucket.
  const allowedPrefix = `${SUPABASE_URL}/storage/v1/object/public/wish-images/${viewer.id}/`;
  if (data.image_url && !data.image_url.startsWith(allowedPrefix)) {
    return { ok: false, message: "That photo could not be used. Please upload it again." };
  }

  const { data: wishId, error } = await createAdminClient().rpc("post_wish", {
    p_user_id: viewer.id,
    p_title: data.title,
    p_story: data.story,
    p_category: data.category,
    p_amount_cents: data.amount,
    p_country: profile.country,
    p_city: data.city,
    p_image_url: data.image_url || null,
  });

  if (error || !wishId) {
    const known = Object.keys(ERRORS).find((code) => error?.message.includes(code));
    if (!known) console.error("post_wish failed", error);
    return { ok: false, message: known ? ERRORS[known] : "Your wish could not be posted. No credit was used. Please try again." };
  }

  // The header credit count lives in the root layout, so refresh it with the spend.
  revalidatePath("/", "layout");
  redirect(`/wish/${wishId as string}?new=1`);
}
