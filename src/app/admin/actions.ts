"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { deliverPendingEmails } from "@/lib/email/gift-emails";
import { createAdminClient } from "@/lib/supabase/admin";
import { REPORTS_TO_HIDE } from "@/lib/config";

export type AdminActionResult = { ok: boolean; message: string } | null;

const Id = z.uuid();

// Server errors reach the browser as a generic digest, so every action returns its message instead of throwing.
function fail(message: string, detail?: unknown): AdminActionResult {
  if (detail) console.error(message, detail);
  return { ok: false, message };
}

function idFrom(formData: FormData, key = "id") {
  const parsed = Id.safeParse(formData.get(key));
  return parsed.success ? parsed.data : null;
}

function done(message: string): AdminActionResult {
  revalidatePath("/admin");
  revalidatePath("/explore");
  return { ok: true, message };
}

async function resolveReports(wishId: string) {
  const { error } = await createAdminClient().from("reports").update({ resolved: true }).eq("wish_id", wishId);
  return error;
}

export async function hideWish(_prev: AdminActionResult, formData: FormData): Promise<AdminActionResult> {
  await requireAdmin();
  const id = idFrom(formData);
  if (!id) return fail("That wish id looks wrong.");
  const { error } = await createAdminClient().from("wishes").update({ status: "hidden" }).eq("id", id);
  if (error) return fail("Could not hide the wish. Try again.", error);
  after(deliverPendingEmails);
  revalidatePath(`/wish/${id}`);
  return done("Wish hidden.");
}

// Restoring clears the reports, and a fully funded wish goes back to granted.
export async function restoreWish(_prev: AdminActionResult, formData: FormData): Promise<AdminActionResult> {
  await requireAdmin();
  const id = idFrom(formData);
  if (!id) return fail("That wish id looks wrong.");
  const admin = createAdminClient();
  const { data: wish, error: readError } = await admin
    .from("wishes")
    .select("amount_cents, raised_cents")
    .eq("id", id)
    .maybeSingle<{ amount_cents: number; raised_cents: number }>();
  if (readError) return fail("Could not load the wish. Try again.", readError);
  if (!wish) return fail("That wish no longer exists.");

  const status = wish.raised_cents >= wish.amount_cents ? "granted" : "live";
  const { error } = await admin.from("wishes").update({ status, report_count: 0 }).eq("id", id);
  if (error) return fail("Could not restore the wish. Try again.", error);
  const reportError = await resolveReports(id);
  if (reportError) return fail("Wish restored, but its reports could not be cleared.", reportError);
  revalidatePath(`/wish/${id}`);
  return done(`Wish restored as ${status}.`);
}

export async function removeWish(_prev: AdminActionResult, formData: FormData): Promise<AdminActionResult> {
  await requireAdmin();
  const id = idFrom(formData);
  if (!id) return fail("That wish id looks wrong.");
  const { error } = await createAdminClient().from("wishes").update({ status: "removed" }).eq("id", id);
  if (error) return fail("Could not remove the wish. Try again.", error);
  after(deliverPendingEmails);
  const reportError = await resolveReports(id);
  if (reportError) return fail("Wish removed, but its reports could not be cleared.", reportError);
  revalidatePath(`/wish/${id}`);
  return done("Wish removed.");
}

// Banning also hides the user's live wishes so granters never hit a dead "Pop this wish" button.
export async function setBanned(_prev: AdminActionResult, formData: FormData): Promise<AdminActionResult> {
  const viewer = await requireAdmin();
  const id = idFrom(formData);
  if (!id) return fail("That user id looks wrong.");
  const banned = formData.get("banned") === "true";
  if (id === viewer.id) return fail("You can't ban yourself.");

  const admin = createAdminClient();
  const { error } = await admin.from("profiles").update({ is_banned: banned }).eq("id", id);
  if (error) return fail("Could not update the user. Try again.", error);

  if (banned) {
    after(deliverPendingEmails);
    const { data, error: hideError } = await admin
      .from("wishes")
      .update({ status: "hidden" })
      .eq("user_id", id)
      .eq("status", "live")
      .select("id");
    if (hideError) return fail("User banned, but their wishes could not be hidden. Hide them from the Wishes tab.", hideError);
    return done(`User banned. ${data?.length ?? 0} live ${data?.length === 1 ? "wish" : "wishes"} hidden.`);
  }

  // Wishes hidden by enough reports stay in the queue; the rest come back.
  const { data: hidden, error: readError } = await admin
    .from("wishes")
    .select("id, amount_cents, raised_cents")
    .eq("user_id", id)
    .eq("status", "hidden")
    .lt("report_count", REPORTS_TO_HIDE);
  if (readError) return fail("User unbanned, but their wishes could not be checked.", readError);

  const rows = (hidden ?? []) as { id: string; amount_cents: number; raised_cents: number }[];
  const granted = rows.filter((w) => w.raised_cents >= w.amount_cents).map((w) => w.id);
  const live = rows.filter((w) => w.raised_cents < w.amount_cents).map((w) => w.id);
  for (const [status, ids] of [["granted", granted], ["live", live]] as const) {
    if (!ids.length) continue;
    const { error: restoreError } = await admin.from("wishes").update({ status }).in("id", ids);
    if (restoreError) return fail("User unbanned, but some wishes could not be restored.", restoreError);
  }
  return done(`User unbanned. ${rows.length} ${rows.length === 1 ? "wish" : "wishes"} restored.`);
}

export async function adjustCredits(_prev: AdminActionResult, formData: FormData): Promise<AdminActionResult> {
  const viewer = await requireAdmin();
  const id = idFrom(formData);
  if (!id) return fail("That user id looks wrong.");
  const delta = z.coerce.number().int().min(-1000).max(1000).refine((n) => n !== 0).safeParse(formData.get("delta"));
  if (!delta.success) return fail("Enter a whole number between -1000 and 1000, but not 0.");

  const { error } = await createAdminClient().rpc("admin_adjust_credits", {
    p_user_id: id,
    p_delta: delta.data,
    p_ref: `admin:${viewer.id}:${crypto.randomUUID()}`,
  });
  if (error) {
    return error.message.includes("credits_check") || error.message.includes("negative")
      ? fail("That would take the balance below zero.")
      : fail("Could not adjust credits. Try again.", error);
  }
  return done(`${delta.data > 0 ? "Added" : "Removed"} ${Math.abs(delta.data)} ${Math.abs(delta.data) === 1 ? "credit" : "credits"}.`);
}

const outcomeSchema = z.enum(["received", "cancelled"]);

// Counting a gift moves the wish total, so it runs through the same function as the wisher's confirmation.
export async function resolveGift(_prev: AdminActionResult, formData: FormData): Promise<AdminActionResult> {
  await requireAdmin();
  const id = idFrom(formData);
  if (!id) return fail("That gift id looks wrong.");
  const outcome = outcomeSchema.safeParse(formData.get("outcome"));
  if (!outcome.success) return fail("Pick received or cancelled.");

  const { error } = await createAdminClient().rpc("admin_resolve_gift", { p_grant_id: id, p_outcome: outcome.data });
  if (error) {
    return error.message.includes("gift_not_open")
      ? fail("This gift was already settled. Refresh to see the latest.")
      : fail("Could not resolve the gift. Try again.", error);
  }
  after(deliverPendingEmails);
  revalidatePath("/admin/gifts");
  revalidatePath("/dashboard");
  revalidatePath("/wish/[id]", "page");
  return done(outcome.data === "received" ? "Counted as received." : "Gift cancelled.");
}
