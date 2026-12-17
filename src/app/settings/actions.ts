"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getViewer } from "@/lib/auth";
import { COUNTRY_OPTIONS } from "@/lib/config";
import { createAdminClient } from "@/lib/supabase/admin";
import { textField } from "@/lib/text-field";

export type SettingsState = { ok: boolean; message: string } | null;

const COUNTRY_CODES = new Set(COUNTRY_OPTIONS.map((c) => c.code));

const schema = z.object({
  display_name: textField(1, 60, "Please add your name.", "Keep your name to 60 characters or fewer."),
  country: z
    .string()
    .trim()
    .toUpperCase()
    .refine((c) => COUNTRY_CODES.has(c), "Please pick your country."),
  bio: textField(0, 280, "", "Keep your bio to 280 characters or fewer."),
});

export async function updateSettings(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const viewer = await getViewer();
  if (!viewer) return { ok: false, message: "Please log in again." };
  if (viewer.profile.is_banned) return { ok: false, message: "Your account is suspended, so you can't change your profile right now." };

  const parsed = schema.safeParse({
    display_name: formData.get("display_name") ?? "",
    country: formData.get("country") ?? viewer.profile.country ?? "",
    bio: formData.get("bio") ?? "",
  });
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "Please check the form." };

  const { display_name, bio, country } = parsed.data;

  const { error } = await createAdminClient()
    .from("profiles")
    .update({ display_name, bio: bio || null, country })
    .eq("id", viewer.id);
  if (error) return { ok: false, message: "Could not save your settings. Please try again." };

  revalidatePath("/", "layout");
  return { ok: true, message: "Saved! Looking good. ✨" };
}
