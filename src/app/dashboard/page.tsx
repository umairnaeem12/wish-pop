import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Poppy } from "@/components/poppy";
import { ProgressJar } from "@/components/progress-jar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { requireViewer } from "@/lib/auth";
import { ConfirmGiftButtons, ReleasePledgeButton } from "@/components/gifts/confirm-gift-buttons";
import { RefreshAt } from "@/components/gifts/countdown";
import { UNDER_REVIEW } from "@/components/gifts/gift-card";
import { CancelGiftButton, MarkSentForm } from "@/components/gifts/gift-controls";
import { GiftStatusBadge, giftStatusOf } from "@/components/gifts/gift-status";
import { MAX_PAYOUT_METHODS, PLEDGE_HOURS, categoryOf } from "@/lib/config";
import { after } from "next/server";
import {
  countPayoutMethods,
  listGiftsForMyWishes,
  listMyGifts,
  listMyWishes,
  listNotifications,
  markNotificationsRead,
  type IncomingGift,
  type MyGift,
} from "@/lib/data";
import { formatUsd } from "@/lib/money";
import type { WishStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Dashboard" };

const STATUS: Record<WishStatus, [string, string]> = {
  live: ["Live", "var(--color-sky)"],
  granted: ["Popped! 🎉", "var(--color-mint)"],
  hidden: ["Under review", "var(--color-tangerine)"],
  removed: ["Removed", "var(--color-cloud)"],
};

function timeAgo(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export default async function DashboardPage() {
  const viewer = await requireViewer("/dashboard");
  const { profile } = viewer;
  const [wishes, myGifts, incoming, notifications, payoutCount] = await Promise.all([
    listMyWishes(viewer.id),
    listMyGifts(viewer.id),
    listGiftsForMyWishes(viewer.id),
    listNotifications(viewer.id),
    countPayoutMethods(viewer.id),
  ]);
  // Unread ones stay highlighted on this visit, then count as seen.
  if (notifications.some((n) => !n.read_at)) after(() => markNotificationsRead(viewer.id));

  const givenCents = myGifts.filter((g) => g.status === "received").reduce((sum, g) => sum + g.amount_cents, 0);
  const hasLiveWish = wishes.some((w) => w.status === "live");
  const waiting = incoming.filter((g) => giftStatusOf(g) !== "received").length;
  // Gifts that need an answer come first, newest first within each group.
  const order = { sent: 0, not_received: 1, pledged: 2, expired: 3, received: 4, cancelled: 5 } as const;
  const sortedIncoming = [...incoming].sort(
    (a, b) => order[giftStatusOf(a)] - order[giftStatusOf(b)] || Date.parse(b.created_at) - Date.parse(a.created_at),
  );
  // When the next open promise lapses, refresh so its badge and buttons catch up.
  const deadlines = [...myGifts, ...incoming].filter((g) => giftStatusOf(g) === "pledged").map((g) => Date.parse(g.expires_at));
  const nextDeadline = deadlines.length > 0 ? new Date(Math.min(...deadlines)).toISOString() : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      <RefreshAt at={nextDeadline} />
      <header className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
        <Poppy size={96} mood="happy" />
        <div className="flex-1">
          <h1 className="text-4xl font-bold sm:text-5xl">Hi, {profile.display_name}! 👋</h1>
          <p className="mt-1 text-lg text-ink-soft">Here is everything happening with your wishes.</p>
        </div>
        {!profile.is_banned ? (
          <ButtonLink href="/wishes/new" size="lg">
            ✨ Post a wish
          </ButtonLink>
        ) : null}
      </header>

      {profile.is_banned ? (
        <Notice color="var(--color-cherry)" title="Your account is suspended">
          You cannot post, grant or report wishes right now. If you think this is a mistake, contact support.
        </Notice>
      ) : null}

      {!profile.country ? (
        <Notice color="var(--color-sunny)" title="Where in the world are you?">
          Add your country so it can show on the wishes you post.{" "}
          <Link href="/settings?next=/dashboard" className="font-bold underline">
            Add my country
          </Link>
        </Notice>
      ) : null}

      {hasLiveWish && payoutCount === 0 ? (
        <Notice color="var(--color-tangerine)" title="Tell granters where to send gifts">
          Nobody can grant your live wishes until you tell granters how to pay you.{" "}
          <Link href="/payouts" className="font-bold underline">
            Add one now
          </Link>
        </Notice>
      ) : null}

      <section className="mt-10 grid gap-5 md:grid-cols-3">
        <StatCard color="var(--color-sunny)" emoji="🎟️" label="Wish credits" value={String(profile.credits)}>
          <Link href="/credits" className="font-bold underline decoration-2 underline-offset-4">
            Get more
          </Link>
        </StatCard>
        <StatCard
          color={payoutCount ? "var(--color-mint)" : "var(--color-tangerine)"}
          emoji="💸"
          label="Payment methods"
          value={`${payoutCount} of ${MAX_PAYOUT_METHODS}`}
        >
          <Link href="/payouts" className="font-bold underline decoration-2 underline-offset-4">
            {payoutCount ? "Manage" : "Add one"}
          </Link>
        </StatCard>
        <StatCard color="var(--color-bubblegum)" emoji="💝" label="You have given" value={formatUsd(givenCents, { compact: true })}>
          <Link href="/explore" className="font-bold underline decoration-2 underline-offset-4">
            Grant a wish
          </Link>
        </StatCard>
      </section>

      <section id="gifts" className="mt-12 scroll-mt-28" aria-labelledby="gifts-title">
        <div className="flex flex-wrap items-baseline gap-3">
          <h2 id="gifts-title" className="text-3xl font-bold">
            Gifts for your wishes
          </h2>
          {waiting > 0 ? (
            <span className="rounded-full border-2 border-ink bg-cherry px-2.5 text-sm font-extrabold text-paper">{waiting} to check</span>
          ) : null}
        </div>
        <p className="mt-1 text-ink-soft">
          Gifts go straight to your own PayPal, bank or wallet, never through Wishpop. When you can see the money there, tap
          Received so it counts toward your wish.
        </p>
        {sortedIncoming.length === 0 ? (
          <Empty>No gifts on the way yet. Share your wish so kind people can find it! 🎈</Empty>
        ) : (
          <ul className="mt-5 grid gap-4 md:grid-cols-2">
            {sortedIncoming.map((g) => (
              <IncomingGiftCard key={g.id} gift={g} suspended={profile.is_banned} />
            ))}
          </ul>
        )}
      </section>

      <div className="mt-12 grid gap-10 lg:grid-cols-[1.6fr_1fr]">
        <section>
          <h2 className="text-3xl font-bold">My wishes</h2>
          {wishes.length === 0 ? (
            <Empty>
              No wishes yet. Your first one is free!{" "}
              <Link href="/wishes/new" className="font-bold underline">
                Post a wish
              </Link>
            </Empty>
          ) : (
            <ul className="mt-5 space-y-4">
              {wishes.map((w) => {
                const [label, color] = STATUS[w.status];
                const cat = categoryOf(w.category);
                return (
                  <li key={w.id} className="sticker p-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge color={color}>{label}</Badge>
                      <Badge color={cat.color}>
                        {cat.emoji} {cat.label}
                      </Badge>
                      <span className="ml-auto text-sm text-ink-soft">{timeAgo(w.created_at)}</span>
                    </div>
                    <Link href={`/wish/${w.id}`} className="mt-3 block text-xl font-bold hover:underline">
                      {w.title}
                    </Link>
                    <div className="mt-3">
                      <ProgressJar raised={w.raised_cents} goal={w.amount_cents} size="sm" />
                    </div>
                    {w.status === "granted" && !w.thank_you_note ? (
                      <p className="mt-4 rounded-2xl border-2 border-ink bg-sunny/50 px-3 py-2 text-sm font-semibold">
                        💌 Say thank you to your granters and get 1 free credit back.{" "}
                        <Link href={`/wish/${w.id}#thank-you`} className="font-bold underline">
                          Write a note
                        </Link>
                      </p>
                    ) : null}
                    {w.status === "hidden" ? (
                      <p className="mt-4 text-sm font-semibold text-ink-soft">
                        A few people reported this wish, so our team is taking a quick look. It is hidden until then.
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}

          <section id="my-gifts" className="mt-12 scroll-mt-28" aria-labelledby="my-gifts-title">
            <h2 id="my-gifts-title" className="text-3xl font-bold">
              Gifts you are sending
            </h2>
            {myGifts.length === 0 ? (
              <Empty>
                You have not promised a gift yet. Even $5 makes someone&apos;s day.{" "}
                <Link href="/explore" className="font-bold underline">
                  Explore wishes
                </Link>
              </Empty>
            ) : (
              <ul className="mt-5 space-y-3">
                {myGifts.map((g) => (
                  <MyGiftRow key={g.id} gift={g} suspended={profile.is_banned} />
                ))}
              </ul>
            )}
          </section>
        </section>

        <aside>
          <h2 className="text-3xl font-bold">Notifications</h2>
          {notifications.length === 0 ? (
            <Empty>All quiet for now. 🌙</Empty>
          ) : (
            <ul className="mt-5 space-y-3">
              {notifications.map((n) => {
                const body = (
                  <>
                    <p className="font-bold">{n.title}</p>
                    {n.body ? <p className="mt-0.5 text-sm text-ink-soft">{n.body}</p> : null}
                    <p className="mt-1 text-xs font-semibold text-ink-soft">{timeAgo(n.created_at)}</p>
                  </>
                );
                return (
                  <li key={n.id} className={`sticker relative p-4 ${n.read_at ? "" : "bg-sunny/30"}`}>
                    {n.read_at ? null : (
                      <span className="absolute -right-2 -top-2 rounded-full border-2 border-ink bg-cherry px-2 text-[10px] font-extrabold uppercase text-paper">
                        New
                      </span>
                    )}
                    {n.link ? (
                      <Link href={n.link} className="block hover:underline">
                        {body}
                      </Link>
                    ) : (
                      body
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </aside>
      </div>
    </div>
  );
}

function IncomingGiftCard({ gift, suspended }: { gift: IncomingGift; suspended: boolean }) {
  const status = giftStatusOf(gift);
  const name = gift.granter?.display_name ?? "A kind stranger";
  return (
    <li className="sticker flex flex-col gap-3 p-5" data-gift-id={gift.id}>
      <div className="flex flex-wrap items-center gap-2">
        <GiftStatusBadge status={status} />
        <span className="ml-auto text-sm text-ink-soft">{timeAgo(gift.sent_at ?? gift.created_at)}</span>
      </div>
      <p className="font-display text-3xl font-bold leading-none">{formatUsd(gift.amount_cents)}</p>
      <p className="font-semibold">
        From <span className="font-bold">{name}</span>
        {gift.wish ? (
          <>
            {" "}for{" "}
            <Link href={`/wish/${gift.wish.id}`} className="font-bold underline underline-offset-2">
              {gift.wish.title}
            </Link>
          </>
        ) : null}
      </p>
      {gift.reference ? (
        <p className="break-words text-sm">
          <span className="font-bold">Reference:</span> {gift.reference}
        </p>
      ) : null}
      {gift.message ? <p className="break-words text-sm text-ink-soft">&ldquo;{gift.message}&rdquo;</p> : null}
      <p className="text-sm font-semibold text-ink-soft">{incomingHint(status)}</p>
      {status === "received" || status === "cancelled" || suspended ? null : (
        <ConfirmGiftButtons grantId={gift.id} canDecline={status === "sent"} />
      )}
      {status === "pledged" && !suspended ? <ReleasePledgeButton grantId={gift.id} /> : null}
    </li>
  );
}

function incomingHint(status: ReturnType<typeof giftStatusOf>) {
  switch (status) {
    case "pledged":
      return `They promised this gift and have ${PLEDGE_HOURS} hours to send it. If it already arrived, you can tap Received now. Not expecting it? Release the promise.`;
    case "sent":
      return "They say it is on its way. Check your account, then let us know.";
    case "not_received":
      return "You said it has not arrived. Our team is looking into it. If it turns up, tap Received.";
    case "expired":
      return "This promise lapsed before it was marked as sent. If the money arrived anyway, tap Received.";
    case "received":
      return "Confirmed and counted toward your wish. 🎉";
    default:
      return "";
  }
}

function MyGiftRow({ gift, suspended }: { gift: MyGift; suspended: boolean }) {
  const status = giftStatusOf(gift);
  const open = status === "pledged" || status === "expired";
  // Hidden and removed wishes 404 for granters, so the row is the only place to manage the gift.
  const isPublic = gift.wish?.status === "live" || gift.wish?.status === "granted";
  return (
    <li className="sticker p-4" data-gift-id={gift.id}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-2xl" aria-hidden="true">
          {categoryOf(gift.wish?.category ?? "other").emoji}
        </span>
        <div className="min-w-0 flex-1">
          {gift.wish && isPublic ? (
            <Link href={`/wish/${gift.wish.id}#grant`} className="block truncate font-bold hover:underline">
              {gift.wish.title}
            </Link>
          ) : (
            <span className="block truncate font-bold">{gift.wish?.title ?? "A wish"}</span>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-soft">
            <GiftStatusBadge status={status} />
            <span>{timeAgo(gift.created_at)}</span>
            {open && gift.wish && isPublic ? (
              <Link href={`/wish/${gift.wish.id}#grant`} className="font-bold text-ink underline">
                {status === "pledged" ? "Send it now" : "Open gift"}
              </Link>
            ) : null}
          </div>
        </div>
        <span className="font-display text-lg font-bold">{formatUsd(gift.amount_cents, { compact: true })}</span>
      </div>
      {!isPublic && status !== "received" ? (
        <p role="status" className="mt-3 rounded-2xl border-2 border-ink bg-tangerine/40 px-3 py-2 text-sm font-semibold">
          🛡️ {UNDER_REVIEW}
        </p>
      ) : null}
      {open && !suspended ? (
        <div className="mt-3 space-y-3 border-t-2 border-dashed border-ink/30 pt-3">
          <MarkSentForm grantId={gift.id} wishId={gift.wish_id} compact />
          <CancelGiftButton grantId={gift.id} wishId={gift.wish_id} />
        </div>
      ) : null}
    </li>
  );
}

function StatCard({
  color,
  emoji,
  label,
  value,
  children,
}: {
  color: string;
  emoji: string;
  label: string;
  value: string;
  children: ReactNode;
}) {
  return (
    <div className="sticker flex items-center gap-4 p-5" style={{ backgroundColor: color }}>
      <span className="grid size-14 shrink-0 place-items-center rounded-2xl border-3 border-ink bg-paper text-3xl" aria-hidden="true">
        {emoji}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-bold">{label}</p>
        <p className="font-display text-3xl font-bold leading-tight">{value}</p>
        <div className="text-sm">{children}</div>
      </div>
    </div>
  );
}

function Notice({ color, title, children }: { color: string; title: string; children: ReactNode }) {
  return (
    <div role="status" className="sticker mt-8 p-5" style={{ backgroundColor: color }}>
      <p className="font-display text-xl font-bold">{title}</p>
      <p className="mt-1 font-semibold">{children}</p>
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <p className="mt-5 rounded-[1.75rem] border-3 border-dashed border-ink/40 p-6 text-center font-semibold text-ink-soft">{children}</p>;
}
