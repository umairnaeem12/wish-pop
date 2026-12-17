import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { categoryOf, countryFlag } from "@/lib/config";
import { formatUsd } from "@/lib/money";
import type { WishStatus } from "@/lib/types";
import { Poppy } from "@/components/poppy";
import { ActionButton, CreditForm } from "@/components/admin/action-button";
import { giftStatusOf } from "@/components/gifts/gift-status";
import { ADMIN_TABS, AdminTabs, Panel, StatCard, StatusPill, Table, Td, shortDate, type AdminTab } from "@/components/admin/admin-ui";
import { adjustCredits, hideWish, removeWish, restoreWish, setBanned } from "./actions";
import { getStats, listPayments, listReportQueue, listUsers, listWishes, type AdminWish } from "./queries";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

const WISH_FILTERS = ["all", "live", "granted", "hidden", "removed"] as const;

export default async function AdminPage(props: PageProps<"/admin">) {
  const viewer = await requireAdmin();
  const params = await props.searchParams;
  const tabParam = typeof params.tab === "string" ? params.tab : "overview";
  if (tabParam === "gifts") redirect("/admin/gifts");
  const tab: AdminTab = ADMIN_TABS.some((t) => t.id === tabParam) ? (tabParam as AdminTab) : "overview";
  const stats = await getStats();

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-center gap-4">
        <Poppy size={72} mood="wink" />
        <div>
          <h1 className="text-4xl font-bold">Admin HQ</h1>
          <p className="font-semibold text-ink-soft">Keep Wishpop kind, safe and honest.</p>
        </div>
      </div>

      <AdminTabs active={tab} openReports={stats.open_reports} disputedGifts={stats.gifts_disputed} />

      <div className="mt-6">
        {tab === "overview" ? <Overview stats={stats} /> : null}
        {tab === "reports" ? <Reports /> : null}
        {tab === "wishes" ? (
          <Wishes status={WISH_FILTERS.find((s) => s === params.status) ?? "all"} />
        ) : null}
        {tab === "users" ? <Users search={typeof params.q === "string" ? params.q.slice(0, 60) : ""} selfId={viewer.id} /> : null}
        {tab === "payments" ? <Payments /> : null}
      </div>
    </div>
  );
}

function Overview({ stats }: { stats: Awaited<ReturnType<typeof getStats>> }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      <StatCard label="Users" value={stats.users.toLocaleString()} hint={`${stats.banned} banned`} color="var(--color-sky)" />
      <StatCard label="Ready to receive" value={stats.payout_ready.toLocaleString()} hint="Users with a payment method" color="var(--color-cloud)" />
      <StatCard label="Live wishes" value={stats.live.toLocaleString()} hint={`${stats.hidden} hidden · ${stats.removed} removed`} color="var(--color-sunny)" />
      <StatCard label="Granted wishes" value={stats.granted.toLocaleString()} hint="Fully confirmed by the wisher" color="var(--color-mint)" />
      <StatCard label="Open reports" value={stats.open_reports.toLocaleString()} hint="Waiting for review" color={stats.open_reports ? "var(--color-tangerine)" : "var(--color-paper)"} />
      <StatCard label="Gifts received" value={stats.gifts_received.toLocaleString()} hint="Confirmed by wishers" color="var(--color-mint)" />
      <StatCard label="Gift volume" value={formatUsd(stats.gift_volume_cents)} hint="Sent straight to wishers, never held by Wishpop" color="var(--color-bubblegum)" />
      <StatCard label="Gifts pending" value={stats.gifts_pending.toLocaleString()} hint="Promised or sent, waiting for the wisher" color="var(--color-sky)" />
      <StatCard
        label="Disputed gifts"
        value={
          <Link href="/admin/gifts" className="hover:underline">
            {stats.gifts_disputed.toLocaleString()}
          </Link>
        }
        hint="Marked not received"
        color={stats.gifts_disputed ? "var(--color-cherry)" : "var(--color-paper)"}
      />
      <StatCard label="Credit sales" value={formatUsd(stats.credit_revenue_cents)} hint={`${stats.credits_sold.toLocaleString()} credits sold, before Paddle fees`} color="var(--color-grape)" />
    </div>
  );
}

function WishTitle({ wish }: { wish: AdminWish }) {
  const cat = categoryOf(wish.category);
  return (
    <div className="max-w-xs">
      <Link href={`/wish/${wish.id}`} className="font-bold hover:underline">
        {cat.emoji} {wish.title}
      </Link>
      <p className="text-xs font-semibold text-ink-soft">
        by {wish.owner?.display_name ?? "unknown"} · {countryFlag(wish.country)} · {shortDate(wish.created_at)}
      </p>
    </div>
  );
}

function WishActions({ wish }: { wish: AdminWish }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {wish.status === "hidden" || wish.status === "removed" || wish.report_count > 0 ? (
        <ActionButton action={restoreWish} fields={{ id: wish.id }} label="Restore" tone="mint" />
      ) : null}
      {wish.status === "live" || wish.status === "granted" ? (
        <ActionButton action={hideWish} fields={{ id: wish.id }} label="Hide" tone="sunny" />
      ) : null}
      {wish.status !== "removed" ? <ActionButton action={removeWish} fields={{ id: wish.id }} label="Remove" tone="cherry" confirm /> : null}
    </div>
  );
}

async function Reports() {
  const queue = await listReportQueue();
  return (
    <Panel title="Report queue">
      {queue.length === 0 ? (
        <p className="px-5 py-10 text-center font-semibold text-ink-soft">No reports. Everyone is being lovely. 💛</p>
      ) : (
        <ul className="divide-y-3 divide-ink">
          {queue.map((wish) => (
            <li key={wish.id} className="grid gap-4 p-5 md:grid-cols-[1fr_1.3fr_auto]">
              <div className="space-y-2">
                <WishTitle wish={wish} />
                <div className="flex items-center gap-2">
                  <StatusPill status={wish.status} />
                  <span className="text-xs font-extrabold">🚩 {wish.report_count} reports</span>
                </div>
                <p className="line-clamp-4 rounded-2xl border-2 border-dashed border-ink/30 bg-paper px-3 py-2 text-sm">
                  {wish.story.length > 320 ? `${wish.story.slice(0, 317)}...` : wish.story}
                </p>
                {wish.image_url ? (
                  <a href={wish.image_url} target="_blank" rel="noreferrer" className="text-xs font-bold underline">
                    📷 View the photo
                  </a>
                ) : null}
              </div>
              <ul className="space-y-2">
                {wish.reports.length === 0 ? (
                  <li className="text-sm font-semibold text-ink-soft">Hidden with no open reports.</li>
                ) : (
                  wish.reports.map((r) => (
                    <li key={r.id} className="rounded-2xl border-2 border-ink bg-cream px-3 py-2 text-sm">
                      <span className="font-extrabold capitalize">{r.reason}</span>
                      <span className="text-ink-soft"> · {r.reporter?.display_name ?? "someone"} · {shortDate(r.created_at)}</span>
                      {r.details ? <p className="mt-1">{r.details}</p> : null}
                    </li>
                  ))
                )}
              </ul>
              <WishActions wish={wish} />
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

async function Wishes({ status }: { status: WishStatus | "all" }) {
  const wishes = await listWishes(status);
  return (
    <Panel
      title="Wishes"
      actions={
        <div className="flex flex-wrap gap-1.5">
          {WISH_FILTERS.map((s) => (
            <Link
              key={s}
              href={`/admin?tab=wishes&status=${s}`}
              className={`rounded-full border-2 border-ink px-3 py-0.5 text-sm font-bold capitalize ${s === status ? "bg-sunny" : "bg-paper"}`}
            >
              {s}
            </Link>
          ))}
        </div>
      }
    >
      <Table head={["Wish", "Status", "Raised", "Reports", "Actions"]} empty={wishes.length === 0}>
        {wishes.map((w) => (
          <tr key={w.id}>
            <Td>
              <WishTitle wish={w} />
            </Td>
            <Td>
              <StatusPill status={w.status} />
            </Td>
            <Td className="whitespace-nowrap font-semibold">
              {formatUsd(w.raised_cents, { compact: true })} / {formatUsd(w.amount_cents, { compact: true })}
            </Td>
            <Td>{w.report_count ? `🚩 ${w.report_count}` : "0"}</Td>
            <Td>
              <WishActions wish={w} />
            </Td>
          </tr>
        ))}
      </Table>
    </Panel>
  );
}

async function Users({ search, selfId }: { search: string; selfId: string }) {
  const users = await listUsers(search);
  return (
    <Panel
      title="Users"
      actions={
        <form className="flex gap-2" action="/admin">
          <input type="hidden" name="tab" value="users" />
          <label htmlFor="user-search" className="sr-only">
            Search by name
          </label>
          <input
            id="user-search"
            name="q"
            defaultValue={search}
            placeholder="Search by name"
            className="h-9 w-44 rounded-full border-2 border-ink bg-paper px-3 text-sm font-semibold"
          />
          <button type="submit" className="rounded-full border-2 border-ink bg-sunny px-3 text-sm font-bold shadow-pop-sm">
            Search
          </button>
        </form>
      }
    >
      <Table head={["User", "Country", "Credits", "Payment methods", "Joined", "Actions"]} empty={users.length === 0}>
        {users.map((u) => (
          <tr key={u.id} className={u.is_banned ? "bg-cherry/10" : undefined}>
            <Td>
              <p className="font-bold">
                {u.display_name} {u.is_admin ? "🛡️" : ""} {u.is_banned ? "⛔" : ""}
              </p>
              <p className="text-xs font-semibold text-ink-soft">{u.email ?? u.id}</p>
            </Td>
            <Td>{u.country ? `${countryFlag(u.country)} ${u.country}` : "?"}</Td>
            <Td className="font-display text-lg font-bold">{u.credits}</Td>
            <Td>{u.payout_methods ? `✅ ${u.payout_methods}` : "None yet"}</Td>
            <Td className="whitespace-nowrap">{shortDate(u.created_at)}</Td>
            <Td>
              <div className="flex flex-wrap items-center gap-2">
                <CreditForm action={adjustCredits} userId={u.id} />
                {u.id === selfId ? null : u.is_banned ? (
                  <ActionButton action={setBanned} fields={{ id: u.id, banned: "false" }} label="Unban" tone="mint" />
                ) : (
                  <ActionButton action={setBanned} fields={{ id: u.id, banned: "true" }} label="Ban" tone="cherry" confirm />
                )}
              </div>
            </Td>
          </tr>
        ))}
      </Table>
    </Panel>
  );
}

async function Payments() {
  const { grants, purchases } = await listPayments();
  return (
    <div className="space-y-8">
      <Panel title="Latest gifts">
        <Table head={["Wish", "From", "Gift", "Reference", "Status", "Date"]} empty={grants.length === 0}>
          {grants.map((g) => (
            <tr key={g.id}>
              <Td>
                {g.wish ? (
                  <Link href={`/wish/${g.wish.id}`} className="font-bold hover:underline">
                    {g.wish.title}
                  </Link>
                ) : (
                  "Deleted wish"
                )}
              </Td>
              <Td>
                {g.granter?.display_name ?? "Deleted user"}
                {g.anonymous ? <span className="block text-xs font-semibold text-ink-soft">Anonymous on the wish</span> : null}
              </Td>
              <Td className="font-semibold">{formatUsd(g.amount_cents)}</Td>
              <Td className="max-w-48 break-words">{g.reference ?? "None"}</Td>
              <Td>
                <StatusPill status={giftStatusOf(g)} />
              </Td>
              <Td className="whitespace-nowrap">{shortDate(g.created_at)}</Td>
            </tr>
          ))}
        </Table>
      </Panel>

      <Panel title="Latest credit purchases">
        <Table head={["User", "Pack", "Credits", "Paid", "Status", "Date"]} empty={purchases.length === 0}>
          {purchases.map((p) => (
            <tr key={p.id}>
              <Td className="font-bold">{p.user?.display_name ?? "Deleted user"}</Td>
              <Td className="capitalize">{p.pack_id}</Td>
              <Td>{p.credits}</Td>
              <Td className="font-semibold">{formatUsd(p.amount_cents)}</Td>
              <Td>
                <StatusPill status={p.status} />
              </Td>
              <Td className="whitespace-nowrap">{shortDate(p.created_at)}</Td>
            </tr>
          ))}
        </Table>
      </Panel>
    </div>
  );
}
