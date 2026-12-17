import type { Metadata } from "next";
import Link from "next/link";
import clsx from "clsx";
import { BuyCredits } from "@/components/credits/buy-credits";
import { Poppy, Sparkle } from "@/components/poppy";
import { ButtonLink } from "@/components/ui/button";
import { timeAgo } from "@/components/wish/time-ago";
import { getViewer } from "@/lib/auth";
import { listCreditHistory } from "@/lib/data";

export const metadata: Metadata = { title: "Wish credits" };

const WAYS_TO_EARN = [
  { emoji: "🎁", title: "First wish free", body: "Every new account starts with 1 credit." },
  { emoji: "💌", title: "Say thank you", body: "Post a thank-you note on a granted wish and get 1 credit back." },
  { emoji: "🛡️", title: "Why credits?", body: "A tiny price keeps out spam and fake wishes, so real ones get seen." },
];

export default async function CreditsPage() {
  const viewer = await getViewer();
  const balance = viewer?.profile.credits ?? 0;
  const history = viewer ? await listCreditHistory(viewer.id, balance) : [];

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="relative mb-10 flex flex-col items-center text-center">
        <Sparkle className="absolute left-[12%] top-0 hidden sm:block" size={28} color="var(--color-sky)" />
        <Sparkle className="absolute right-[14%] top-10 hidden sm:block" size={22} color="var(--color-bubblegum)" />
        <Poppy size={110} mood="wink" />
        <h1 className="mt-3 text-4xl font-bold sm:text-5xl">Wish credits</h1>
        <p className="mt-3 max-w-xl text-lg text-ink-soft">
          One credit posts one wish. Granting wishes is always free of credits.
        </p>
        {viewer ? (
          <p className="mt-5 inline-flex items-center gap-2 rounded-full border-3 border-ink bg-sunny px-5 py-2 font-display text-lg font-bold shadow-pop">
            🎟️ You have {balance} {balance === 1 ? "credit" : "credits"}
          </p>
        ) : null}
        {history.length > 0 ? (
          <a href="#history" className="mt-3 text-sm font-bold underline decoration-2 underline-offset-4">
            See where your credits came from
          </a>
        ) : null}
      </header>

      <BuyCredits signedIn={!!viewer} returnTo="/credits" />

      {history.length > 0 ? (
        <section id="history" className="mt-16 scroll-mt-28">
          <h2 className="text-3xl font-bold">Your credit history</h2>
          <p className="mt-2 text-ink-soft">Every credit you got or used, newest first.</p>
          <ul className="mt-6 space-y-3" aria-label="Credit history">
            {history.map((row) => (
              <li key={row.id} className="sticker flex items-center gap-4 p-4">
                <span
                  className={clsx(
                    "w-14 shrink-0 rounded-full border-2 border-ink py-1 text-center font-display text-lg font-bold",
                    row.delta > 0 ? "bg-mint" : "bg-cloud",
                  )}
                >
                  {row.delta > 0 ? `+${row.delta}` : `−${Math.abs(row.delta)}`}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold wrap-break-word">
                    {row.wishId ? (
                      <Link href={`/wish/${row.wishId}`} className="hover:underline">
                        {row.label}
                      </Link>
                    ) : (
                      row.label
                    )}
                  </p>
                  <p className="text-xs font-semibold text-ink-soft">{timeAgo(row.created_at)}</p>
                </div>
                <p className="shrink-0 text-right text-xs font-semibold text-ink-soft">
                  Balance
                  <span className="block font-display text-lg font-bold text-ink">{row.balanceAfter}</span>
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-16 grid gap-5 sm:grid-cols-3">
        {WAYS_TO_EARN.map((w) => (
          <div key={w.title} className="sticker p-5">
            <p className="text-3xl" aria-hidden="true">
              {w.emoji}
            </p>
            <h2 className="mt-2 text-xl font-bold">{w.title}</h2>
            <p className="mt-1 text-ink-soft">{w.body}</p>
          </div>
        ))}
      </section>

      {!viewer ? (
        <div className="sticker mt-12 flex flex-col items-center gap-4 bg-sunny p-8 text-center">
          <h2 className="text-3xl font-bold">Sign up free, first wish is on us</h2>
          <ButtonLink href="/signup?next=/wishes/new" size="lg">
            Start free 🎈
          </ButtonLink>
        </div>
      ) : balance > 0 ? (
        <div className="mt-12 text-center">
          <ButtonLink href="/wishes/new" size="lg">
            ✨ Post a wish now
          </ButtonLink>
        </div>
      ) : null}
    </div>
  );
}
