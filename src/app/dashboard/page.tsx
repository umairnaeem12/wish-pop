import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Poppy } from "@/components/poppy";
import { ProgressJar } from "@/components/progress-jar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { requireViewer } from "@/lib/auth";
import { canReceivePayouts, categoryOf, countryName } from "@/lib/config";
import { after } from "next/server";
import { listMyGrants, listMyWishes, listNotifications, markNotificationsRead } from "@/lib/data";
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
  const [wishes, grants, notifications] = await Promise.all([
    listMyWishes(viewer.id),
    listMyGrants(viewer.id),
    listNotifications(viewer.id),
  ]);
  // Unread ones stay highlighted on this visit, then count as seen.
  if (notifications.some((n) => !n.read_at)) after(() => markNotificationsRead(viewer.id));

  const givenCents = grants.reduce((sum, g) => sum + g.amount_cents, 0);
  const countryOk = canReceivePayouts(profile.country);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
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
          Add your country so we can tell you if you can post wishes and receive payouts.{" "}
          <Link href="/settings?next=/dashboard" className="font-bold underline">
            Add my country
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
          color={profile.payouts_enabled ? "var(--color-mint)" : "var(--color-tangerine)"}
          emoji="💸"
          label="Payouts"
          value={profile.payouts_enabled ? "Ready" : !profile.country ? "Add country" : countryOk ? "Not ready" : "Coming soon"}
        >
          <Link href="/payouts" className="font-bold underline decoration-2 underline-offset-4">
            {profile.payouts_enabled ? "Manage" : countryOk ? "Set up now" : `Not yet in ${countryName(profile.country)}`}
          </Link>
        </StatCard>
        <StatCard color="var(--color-bubblegum)" emoji="💝" label="You have given" value={formatUsd(givenCents, { compact: true })}>
          <Link href="/explore" className="font-bold underline decoration-2 underline-offset-4">
            Grant a wish
          </Link>
        </StatCard>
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

          <h2 className="mt-12 text-3xl font-bold">Wishes I granted</h2>
          {grants.length === 0 ? (
            <Empty>
              You have not granted a wish yet. Even $5 makes someone&apos;s day.{" "}
              <Link href="/explore" className="font-bold underline">
                Explore wishes
              </Link>
            </Empty>
          ) : (
            <ul className="mt-5 space-y-3">
              {grants.map((g) => (
                <li key={g.id} className="sticker flex items-center gap-3 p-4">
                  <span className="text-2xl" aria-hidden="true">
                    {categoryOf(g.wish?.category ?? "other").emoji}
                  </span>
                  <div className="min-w-0 flex-1">
                    {g.wish ? (
                      <Link href={`/wish/${g.wish.id}`} className="block truncate font-bold hover:underline">
                        {g.wish.title}
                      </Link>
                    ) : (
                      <span className="font-bold">A wish</span>
                    )}
                    <p className="text-sm text-ink-soft">{g.paid_at ? timeAgo(g.paid_at) : ""}</p>
                  </div>
                  <span className="font-display text-lg font-bold">{formatUsd(g.amount_cents, { compact: true })}</span>
                </li>
              ))}
            </ul>
          )}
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
