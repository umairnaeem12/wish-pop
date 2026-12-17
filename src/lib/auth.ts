import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { isSupabaseReady } from "./env";
import { createClient } from "./supabase/server";
import { createAdminClient } from "./supabase/admin";
import type { Profile, Viewer } from "./types";

// Verified against Supabase's signing keys, so it is safe to trust on the server.
export const getViewer = cache(async (): Promise<Viewer | null> => {
  // The header is per user, so pages must never be prerendered with someone's session.
  await connection();
  if (!isSupabaseReady) return null;
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;

  const admin = createAdminClient();
  const [{ data: profile }, { count }] = await Promise.all([
    admin.from("profiles").select("*").eq("id", claims.sub).maybeSingle<Profile>(),
    admin.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", claims.sub).is("read_at", null),
  ]);
  if (!profile) return null;

  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    profile,
    unreadNotifications: count ?? 0,
  };
});

export async function requireViewer(next: string) {
  const viewer = await getViewer();
  if (!viewer) redirect(`/login?next=${encodeURIComponent(next)}`);
  return viewer;
}

export async function requireAdmin() {
  const viewer = await requireViewer("/admin");
  // A suspended admin loses admin powers too.
  if (!viewer.profile.is_admin || viewer.profile.is_banned) redirect("/");
  return viewer;
}
