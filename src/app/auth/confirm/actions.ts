"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { nextFromRedirect } from "@/components/auth/safe-next";
import { siteUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { isConfirmType } from "./types";

const EXPIRED = "/login?error=link_expired";

// The one-time token is spent here, on a real tap, never on the GET that mail scanners make.
export async function confirmEmailLink(formData: FormData) {
  const tokenHash = String(formData.get("token_hash") ?? "");
  const type = String(formData.get("type") ?? "");
  const origin = (await headers()).get("origin") ?? siteUrl();
  const next = nextFromRedirect(String(formData.get("next") ?? ""), origin);
  if (!tokenHash || !isConfirmType(type)) redirect(EXPIRED);

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error) {
    // A double tap spends the token twice; the first tap already signed them in.
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims) redirect(EXPIRED);
  }
  redirect(next);
}
