import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/admin/action-button";
import { AdminTabs, Panel, StatusPill, shortDate } from "@/components/admin/admin-ui";
import { Poppy } from "@/components/poppy";
import { requireAdmin } from "@/lib/auth";
import { formatUsd } from "@/lib/money";
import { resolveGift } from "../actions";
import { getStats, listGiftQueue, type QueueGift } from "../queries";

export const metadata: Metadata = { title: "Gifts · Admin", robots: { index: false } };

export default async function AdminGiftsPage() {
  await requireAdmin();
  const [stats, { disputed, open }] = await Promise.all([getStats(), listGiftQueue()]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-center gap-4">
        <Poppy size={72} mood="wink" />
        <div>
          <h1 className="text-4xl font-bold">Gifts</h1>
          <p className="font-semibold text-ink-soft">Wishpop never holds the money, so check with both sides before deciding.</p>
        </div>
      </div>

      <AdminTabs active="gifts" openReports={stats.open_reports} disputedGifts={stats.gifts_disputed} />

      <div className="mt-6 space-y-8">
        <Panel title={`Not received (${disputed.length})`}>
          {disputed.length === 0 ? (
            <p className="px-5 py-10 text-center font-semibold text-ink-soft">No disputed gifts. Everyone got their money. 💛</p>
          ) : (
            <GiftList gifts={disputed} />
          )}
        </Panel>

        <Panel title={`Open gifts (${open.length})`}>
          {open.length === 0 ? (
            <p className="px-5 py-10 text-center font-semibold text-ink-soft">No gifts waiting right now. 🌤️</p>
          ) : (
            <GiftList gifts={open} />
          )}
        </Panel>
      </div>
    </div>
  );
}

function GiftList({ gifts }: { gifts: QueueGift[] }) {
  return (
    <ul className="divide-y-3 divide-ink">
      {gifts.map((g) => (
        <li key={g.id} data-gift-id={g.id} className="grid gap-4 p-5 md:grid-cols-[1.4fr_1fr_auto]">
          <div className="min-w-0 space-y-1">
            {g.wish ? (
              <Link href={`/wish/${g.wish.id}`} className="block break-words font-bold hover:underline">
                {g.wish.title}
              </Link>
            ) : (
              <span className="font-bold">Deleted wish</span>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <StatusPill status={g.status} />
              <span className="font-display text-xl font-bold">{formatUsd(g.amount_cents)}</span>
            </div>
            <p className="text-sm">
              <span className="font-bold">From</span> {g.granter?.display_name ?? "Deleted user"}
              {g.anonymous ? <span className="text-ink-soft"> (anonymous on the wish)</span> : null}
              <span className="font-bold"> to</span> {g.wish?.owner?.display_name ?? "unknown"}
            </p>
            {g.message ? <p className="break-words text-sm text-ink-soft">&ldquo;{g.message}&rdquo;</p> : null}
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="font-bold">Reference</dt>
            <dd className="break-words">{g.reference ?? "None"}</dd>
            <dt className="font-bold">Promised</dt>
            <dd>{shortDate(g.created_at)}</dd>
            {g.sent_at ? (
              <>
                <dt className="font-bold">Sent</dt>
                <dd>{shortDate(g.sent_at)}</dd>
              </>
            ) : (
              <>
                <dt className="font-bold">Lapses</dt>
                <dd>{shortDate(g.expires_at)}</dd>
              </>
            )}
            {g.resolved_at && g.status === "not_received" ? (
              <>
                <dt className="font-bold">Disputed</dt>
                <dd>{shortDate(g.resolved_at)}</dd>
              </>
            ) : null}
          </dl>
          <div className="flex flex-wrap items-start gap-1.5">
            <ActionButton action={resolveGift} fields={{ id: g.id, outcome: "received" }} label="Count as received" tone="mint" confirm />
            <ActionButton action={resolveGift} fields={{ id: g.id, outcome: "cancelled" }} label="Cancel gift" tone="cherry" confirm />
          </div>
        </li>
      ))}
    </ul>
  );
}
