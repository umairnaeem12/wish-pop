"use server";

import { redirect } from "next/navigation";
import { turnOffGiftEmails } from "@/lib/email/unsubscribe";

export async function confirmUnsubscribe(formData: FormData) {
  const outcome = await turnOffGiftEmails(String(formData.get("u") ?? ""), String(formData.get("t") ?? ""));
  redirect(`/email/unsubscribed?status=${outcome}`);
}
