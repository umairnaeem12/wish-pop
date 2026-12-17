import "server-only";
import { getViewer } from "./auth";
import { isSupabaseReady } from "./env";
import { createClient } from "./supabase/server";
import { createAdminClient } from "./supabase/admin";
import { DEMO_HOLDS, DEMO_SUPPORTERS, DEMO_WISHES } from "./demo-data";
import { buildCreditHistory, type CreditHistoryRow, type LedgerEntry } from "./credit-history";
import type { AppNotification, Gift, PayoutMethod, Supporter, Wish } from "./types";
import type { CategoryId } from "./config";

const WISH_SELECT = "*, owner:profiles!wishes_user_id_fkey(display_name, avatar_url)";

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
    .order("received_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(`listSupporters: ${error.message}`);
  return (data ?? []) as Supporter[];
}

export async function platformStats() {
  if (!isSupabaseReady) return { granted: 1284, raisedCents: 41_230_000, wishers: 3920 };
  const { data, error } = await createAdminClient().rpc("admin_stats");
  if (error) throw new Error(`platformStats: ${error.message}`);
  const stats = data as { granted: number; gift_volume_cents: number; users: number };
  return { granted: Number(stats.granted), raisedCents: Number(stats.gift_volume_cents), wishers: Number(stats.users) };
}

export async function listMyWishes(userId: string): Promise<Wish[]> {
  if (!isSupabaseReady) return [];
  const { data, error } = await createAdminClient()
    .from("wishes")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });
  if (error) throw new Error(`listMyWishes: ${error.message}`);
  return (data ?? []) as Wish[];
}

type WishRef = Pick<Wish, "id" | "title" | "status" | "category">;

export type MyGift = Gift & { wish: WishRef | null };

// Gifts the viewer is sending or has sent. Cancelled ones are noise, so they are left out.
export async function listMyGifts(userId: string): Promise<MyGift[]> {
  if (!isSupabaseReady) return [];
  const { data, error } = await createAdminClient()
    .from("grants")
    .select("*, wish:wishes(id, title, status, category)")
    .eq("granter_id", userId)
    .neq("status", "cancelled")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) throw new Error(`listMyGifts: ${error.message}`);
  return (data ?? []) as unknown as MyGift[];
}

export type IncomingGift = Gift & {
  wish: Pick<Wish, "id" | "title" | "status"> | null;
  // Null when the granter chose to stay anonymous, so their name never reaches the page.
  granter: { display_name: string; avatar_url: string | null } | null;
};

const RECENT_MS = 14 * 86_400_000;

// Gifts promised to the viewer's wishes that still need an answer, plus the ones confirmed lately.
export async function listGiftsForMyWishes(userId: string): Promise<IncomingGift[]> {
  if (!isSupabaseReady) return [];
  const { data, error } = await createAdminClient()
    .from("grants")
    .select("*, wish:wishes!inner(id, title, status, user_id), granter:profiles!grants_granter_id_fkey(display_name, avatar_url)")
    .eq("wish.user_id", userId)
    .in("status", ["pledged", "sent", "not_received", "expired", "received"])
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(`listGiftsForMyWishes: ${error.message}`);

  const since = Date.now() - RECENT_MS;
  return ((data ?? []) as unknown as (IncomingGift & { wish: { user_id: string } })[])
    .filter((g) => {
      if (g.status === "received") return !!g.received_at && Date.parse(g.received_at) > since;
      if (g.status === "expired" || g.status === "pledged") return Date.parse(g.expires_at) > since;
      return true;
    })
    .map(({ wish, ...g }) => ({
      ...g,
      wish: wish ? { id: wish.id, title: wish.title, status: wish.status } : null,
      granter: g.anonymous ? null : g.granter,
    }));
}

// Money promised or sent but not yet confirmed. Lapsed pledges no longer hold their share.
export async function openHoldCents(wishId: string): Promise<number> {
  if (!isSupabaseReady) return DEMO_HOLDS[wishId] ?? 0;
  const { data, error } = await createAdminClient()
    .from("grants")
    .select("amount_cents, status, expires_at")
    .eq("wish_id", wishId)
    .in("status", ["pledged", "sent"]);
  if (error) throw new Error(`openHoldCents: ${error.message}`);
  const now = Date.now();
  return (data ?? []).reduce(
    (sum, g) => (g.status === "sent" || Date.parse(g.expires_at as string) > now ? sum + (g.amount_cents as number) : sum),
    0,
  );
}

// The viewer's own gifts on one wish, newest first.
export async function listMyGiftsOnWish(wishId: string, userId: string): Promise<Gift[]> {
  if (!isSupabaseReady) return [];
  const { data, error } = await createAdminClient()
    .from("grants")
    .select("*")
    .eq("wish_id", wishId)
    .eq("granter_id", userId)
    .neq("status", "cancelled")
    .order("created_at", { ascending: false })
    .limit(20);
  if (error) throw new Error(`listMyGiftsOnWish: ${error.message}`);
  return (data ?? []) as Gift[];
}

export type GiftPayoutMethod = Pick<PayoutMethod, "id" | "kind" | "label" | "details">;

// The only path to another user's payout details: the database checks the gift belongs to this granter.
// Callers check canSeePayoutDetails first, so a closed gift never costs a round trip.
export async function giftPayoutMethods(grantId: string, granterId: string): Promise<GiftPayoutMethod[]> {
  if (!isSupabaseReady) return [];
  const { data, error } = await createAdminClient().rpc("gift_payout_methods", { p_grant_id: grantId, p_granter_id: granterId });
  if (error) throw new Error(`giftPayoutMethods: ${error.message}`);
  return (data ?? []) as GiftPayoutMethod[];
}

export async function listPayoutMethods(userId: string): Promise<PayoutMethod[]> {
  if (!isSupabaseReady) return [];
  const { data, error } = await createAdminClient()
    .from("payout_methods")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: true });
  if (error) throw new Error(`listPayoutMethods: ${error.message}`);
  return (data ?? []) as PayoutMethod[];
}

export async function countPayoutMethods(userId: string): Promise<number> {
  if (!isSupabaseReady) return 0;
  const { count, error } = await createAdminClient()
    .from("payout_methods")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);
  if (error) throw new Error(`countPayoutMethods: ${error.message}`);
  return count ?? 0;
}

export async function listNotifications(userId: string): Promise<AppNotification[]> {
  if (!isSupabaseReady) return [];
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

// Sample wishers count as ready so the demo grant panel can be explored.
export async function hasPayoutMethod(userId: string): Promise<boolean> {
  if (!isSupabaseReady) return true;
  return (await countPayoutMethods(userId)) > 0;
}

// Newest first. Wish titles are looked up for rows that point at a wish, which may since be hidden or deleted.
export async function listCreditHistory(userId: string, currentBalance: number, limit = 30): Promise<CreditHistoryRow[]> {
  if (!isSupabaseReady) return [];
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("credit_ledger")
    .select("id, delta, reason, ref_id, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`listCreditHistory: ${error.message}`);
  const entries = (data ?? []) as LedgerEntry[];

  const wishIds = [
    ...new Set(
      entries
        .filter((e) => (e.reason === "post_wish" || e.reason === "thank_you_bonus") && e.ref_id && /^[0-9a-f-]{36}$/i.test(e.ref_id))
        .map((e) => e.ref_id as string),
    ),
  ];
  const titles = new Map<string, string>();
  if (wishIds.length) {
    const { data: wishes, error: wishError } = await admin.from("wishes").select("id, title").eq("user_id", userId).in("id", wishIds);
    if (wishError) throw new Error(`listCreditHistory wishes: ${wishError.message}`);
    for (const w of wishes ?? []) titles.set(w.id as string, w.title as string);
  }
  return buildCreditHistory(entries, currentBalance, titles);
}
