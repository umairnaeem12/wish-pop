import "server-only";
import { getViewer } from "./auth";
import { isSupabaseReady } from "./env";
import { createClient } from "./supabase/server";
import { createAdminClient } from "./supabase/admin";
import { DEMO_SUPPORTERS, DEMO_WISHES } from "./demo-data";
import type { AppNotification, Supporter, Wish } from "./types";
import type { CategoryId } from "./config";

const WISH_SELECT = "*, owner:profiles!wishes_user_id_fkey(display_name, avatar_url, payouts_enabled)";

export type WishFilter = {
  category?: CategoryId;
  q?: string;
  show?: "live" | "granted" | "all";
  limit?: number;
};

export async function listWishes(filter: WishFilter = {}): Promise<Wish[]> {
  const { category, q, show = "live", limit = 60 } = filter;
  if (!isSupabaseReady) {
    return DEMO_WISHES.filter(
      (w) =>
        (show === "all" || w.status === show) &&
        (!category || w.category === category) &&
        (!q || w.title.toLowerCase().includes(q.toLowerCase())),
    ).slice(0, limit);
  }

  const supabase = await createClient();
  let query = supabase.from("wishes").select(WISH_SELECT).order("created_at", { ascending: false }).limit(limit);
  query = show === "all" ? query.in("status", ["live", "granted"]) : query.eq("status", show);
  if (category) query = query.eq("category", category);
  if (q) query = query.ilike("title", `%${q.replace(/[%_\\]/g, "\\$&")}%`);

  const { data, error } = await query;
  if (error) throw new Error(`listWishes: ${error.message}`);
  return (data ?? []) as Wish[];
}

export async function getWish(id: string): Promise<Wish | null> {
  if (!isSupabaseReady) return DEMO_WISHES.find((w) => w.id === id) ?? null;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;

  // Admins read past RLS so hidden and removed wishes can be reviewed.
  const viewer = await getViewer();
  const client = viewer?.profile.is_admin ? createAdminClient() : await createClient();
  const { data, error } = await client.from("wishes").select(WISH_SELECT).eq("id", id).maybeSingle();
  if (error) throw new Error(`getWish: ${error.message}`);
  return data as Wish | null;
}

export async function listSupporters(wishId: string): Promise<Supporter[]> {
  if (!isSupabaseReady) return DEMO_SUPPORTERS.filter((s) => s.wish_id === wishId);
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("wish_supporters")
    .select("*")
    .eq("wish_id", wishId)
    .order("paid_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(`listSupporters: ${error.message}`);
  return (data ?? []) as Supporter[];
}

export async function platformStats() {
  if (!isSupabaseReady) return { granted: 1284, raisedCents: 41_230_000, wishers: 3920 };
  const { data, error } = await createAdminClient().rpc("admin_stats");
  if (error) throw new Error(`platformStats: ${error.message}`);
  const stats = data as { granted: number; grant_volume_cents: number; users: number };
  return { granted: Number(stats.granted), raisedCents: Number(stats.grant_volume_cents), wishers: Number(stats.users) };
}

export async function listMyWishes(userId: string): Promise<Wish[]> {
  const { data, error } = await createAdminClient()
    .from("wishes")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`listMyWishes: ${error.message}`);
  return (data ?? []) as Wish[];
}

export type MyGrant = {
  id: string;
  amount_cents: number;
  paid_at: string | null;
  wish: Pick<Wish, "id" | "title" | "status" | "category"> | null;
};

export async function listMyGrants(userId: string): Promise<MyGrant[]> {
  const { data, error } = await createAdminClient()
    .from("grants")
    .select("id, amount_cents, paid_at, wish:wishes(id, title, status, category)")
    .eq("granter_id", userId)
    .eq("status", "paid")
    .order("paid_at", { ascending: false });
  if (error) throw new Error(`listMyGrants: ${error.message}`);
  return (data ?? []) as unknown as MyGrant[];
}

export async function listNotifications(userId: string): Promise<AppNotification[]> {
  const { data, error } = await createAdminClient()
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw new Error(`listNotifications: ${error.message}`);
  return (data ?? []) as AppNotification[];
}

export async function markNotificationsRead(userId: string) {
  const { error } = await createAdminClient()
    .from("notifications")
    .update({ read_at: new Date().toISOString() })
    .eq("user_id", userId)
    .is("read_at", null);
  if (error) console.error("markNotificationsRead failed", error);
}
