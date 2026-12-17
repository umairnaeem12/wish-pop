import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Gift, GiftStatus, WishStatus } from "@/lib/types";

export type AdminStats = {
  users: number;
  banned: number;
  payout_ready: number;
  live: number;
  granted: number;
  hidden: number;
  removed: number;
  open_reports: number;
  credits_sold: number;
  credit_revenue_cents: number;
  gifts_received: number;
  gift_volume_cents: number;
  gifts_pending: number;
  gifts_disputed: number;
};

export async function getStats(): Promise<AdminStats> {
  const { data, error } = await createAdminClient().rpc("admin_stats");
  if (error) throw new Error(`admin_stats: ${error.message}`);
  // jsonb counts can arrive as strings, so coerce every value once here.
  const raw = data as Record<keyof AdminStats, number | string>;
  return Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Number(v) || 0])) as AdminStats;
}

export type AdminWish = {
  id: string;
  title: string;
  status: WishStatus;
  category: string;
  country: string;
  amount_cents: number;
  raised_cents: number;
  report_count: number;
  created_at: string;
  story: string;
  image_url: string | null;
  owner: { display_name: string } | null;
};

const WISH_COLUMNS =
  "id, title, status, category, country, amount_cents, raised_cents, report_count, created_at, story, image_url, owner:profiles!wishes_user_id_fkey(display_name)";

export async function listWishes(status: WishStatus | "all"): Promise<AdminWish[]> {
  let query = createAdminClient().from("wishes").select(WISH_COLUMNS).order("created_at", { ascending: false }).limit(100);
  if (status !== "all") query = query.eq("status", status);
  const { data, error } = await query;
  if (error) throw new Error(`admin listWishes: ${error.message}`);
  return (data ?? []) as unknown as AdminWish[];
}

export type ReportRow = {
  id: string;
  wish_id: string;
  reason: string;
  details: string | null;
  created_at: string;
  reporter: { display_name: string } | null;
};

export type ReportedWish = AdminWish & { reports: ReportRow[] };

// Hidden wishes plus any wish with open reports, most reported first.
export async function listReportQueue(): Promise<ReportedWish[]> {
  const admin = createAdminClient();
  const { data: reports, error } = await admin
    .from("reports")
    .select("id, wish_id, reason, details, created_at, reporter:profiles!reports_reporter_id_fkey(display_name)")
    .eq("resolved", false)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw new Error(`admin reports: ${error.message}`);
  const open = (reports ?? []) as unknown as ReportRow[];

  const reportedIds = [...new Set(open.map((r) => r.wish_id))];
  let query = admin.from("wishes").select(WISH_COLUMNS).limit(200);
  query = reportedIds.length ? query.or(`status.eq.hidden,id.in.(${reportedIds.join(",")})`) : query.eq("status", "hidden");
  const { data: wishes, error: wishError } = await query;
  if (wishError) throw new Error(`admin report wishes: ${wishError.message}`);

  return ((wishes ?? []) as unknown as AdminWish[])
    .filter((w) => w.status !== "removed")
    .map((w) => ({ ...w, reports: open.filter((r) => r.wish_id === w.id) }))
    .sort((a, b) => b.report_count - a.report_count);
}

export type AdminUser = {
  id: string;
  display_name: string;
  country: string | null;
  credits: number;
  payout_methods: number;
  is_admin: boolean;
  is_banned: boolean;
  created_at: string;
  email: string | null;
};

export async function listUsers(search: string): Promise<AdminUser[]> {
  const admin = createAdminClient();
  let query = admin
    .from("profiles")
    .select("id, display_name, country, credits, is_admin, is_banned, created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (search) query = query.ilike("display_name", `%${search.replace(/[%_\\]/g, "\\$&")}%`);
  const { data, error } = await query;
  if (error) throw new Error(`admin listUsers: ${error.message}`);

  // Emails live in auth.users; one page covers an early-stage user base.
  const emails = new Map<string, string>();
  const { data: authData } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  authData?.users.forEach((u) => u.email && emails.set(u.id, u.email));

  const ids = (data ?? []).map((p) => p.id as string);
  const counts = new Map<string, number>();
  if (ids.length) {
    const { data: methods, error: methodError } = await admin.from("payout_methods").select("user_id").in("user_id", ids);
    if (methodError) throw new Error(`admin payout methods: ${methodError.message}`);
    (methods ?? []).forEach((m) => counts.set(m.user_id as string, (counts.get(m.user_id as string) ?? 0) + 1));
  }

  return (data ?? []).map((p) => ({
    ...(p as Omit<AdminUser, "email" | "payout_methods">),
    payout_methods: counts.get(p.id as string) ?? 0,
    email: emails.get(p.id as string) ?? null,
  }));
}

export type AdminGrant = {
  id: string;
  amount_cents: number;
  status: GiftStatus;
  anonymous: boolean;
  reference: string | null;
  expires_at: string;
  created_at: string;
  wish: { id: string; title: string } | null;
  granter: { display_name: string } | null;
};

export type AdminPurchase = {
  id: string;
  pack_id: string;
  credits: number;
  amount_cents: number;
  status: string;
  created_at: string;
  user: { display_name: string } | null;
};

export async function listPayments(): Promise<{ grants: AdminGrant[]; purchases: AdminPurchase[] }> {
  const admin = createAdminClient();
  const [grants, purchases] = await Promise.all([
    admin
      .from("grants")
      .select(
        "id, amount_cents, status, anonymous, reference, expires_at, created_at, wish:wishes(id, title), granter:profiles!grants_granter_id_fkey(display_name)",
      )
      .order("created_at", { ascending: false })
      .limit(50),
    admin
      .from("credit_purchases")
      .select("id, pack_id, credits, amount_cents, status, created_at, user:profiles!credit_purchases_user_id_fkey(display_name)")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  if (grants.error) throw new Error(`admin grants: ${grants.error.message}`);
  if (purchases.error) throw new Error(`admin purchases: ${purchases.error.message}`);
  return {
    grants: (grants.data ?? []) as unknown as AdminGrant[],
    purchases: (purchases.data ?? []) as unknown as AdminPurchase[],
  };
}

export type QueueGift = Gift & {
  wish: { id: string; title: string; owner: { display_name: string } | null } | null;
  granter: { display_name: string } | null;
};

// Disputed gifts first, then open ones. Lapsed pledges hold nothing, so they are left out.
export async function listGiftQueue(): Promise<{ disputed: QueueGift[]; open: QueueGift[] }> {
  const { data, error } = await createAdminClient()
    .from("grants")
    .select(
      "*, wish:wishes(id, title, owner:profiles!wishes_user_id_fkey(display_name)), granter:profiles!grants_granter_id_fkey(display_name)",
    )
    .in("status", ["not_received", "sent", "pledged"])
    .order("created_at", { ascending: false })
    .limit(300);
  if (error) throw new Error(`admin gift queue: ${error.message}`);
  const rows = (data ?? []) as unknown as QueueGift[];
  const now = Date.now();
  return {
    disputed: rows.filter((g) => g.status === "not_received"),
    open: rows.filter((g) => g.status === "sent" || (g.status === "pledged" && Date.parse(g.expires_at) > now)),
  };
}
