import Link from "next/link";
import { getViewer } from "@/lib/auth";
import { envProblems, isSupabaseReady } from "@/lib/env";
import { ButtonLink } from "./ui/button";
import { Poppy } from "./poppy";
import { UserMenu } from "./user-menu";

const NAV = [
  { href: "/explore", label: "Explore wishes" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/credits", label: "Credits" },
];

export async function SiteHeader() {
  const viewer = await getViewer();
  const problems = envProblems();

  return (
    <header className="sticky top-0 z-40 border-b-3 border-ink bg-cream/90 backdrop-blur">
      {problems.length > 0 ? (
        <div role="alert" className="border-b-3 border-ink bg-cherry px-4 py-2 text-sm font-bold text-paper">
          <p className="mx-auto max-w-4xl">⚠️ Setup problem in .env.local (save the file and refresh after fixing):</p>
          <ul className="mx-auto mt-1 max-w-4xl list-disc pl-6 font-semibold">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {!isSupabaseReady && problems.length === 0 ? (
        <div className="border-b-3 border-ink bg-grape px-4 py-1.5 text-center text-xs font-bold text-paper">
          Demo mode: showing sample wishes. Add your Supabase and Stripe keys to go live.
        </div>
      ) : null}
      <div className="mx-auto flex h-18 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-1.5" aria-label="Wishpop home">
          <Poppy size={46} float={false} />
          <span className="font-display text-2xl font-bold tracking-tight">
            Wish<span className="text-bubblegum-deep">pop</span>
          </span>
        </Link>

        <nav className="ml-6 hidden items-center gap-1 lg:flex" aria-label="Main">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-full border-3 border-transparent px-4 py-1.5 font-display font-semibold transition hover:border-ink hover:bg-paper hover:shadow-pop-sm"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          {viewer ? (
            <>
              <Link
                href="/credits"
                className="hidden items-center gap-1 rounded-full border-3 border-ink bg-sunny px-3 py-1 font-display text-sm font-bold shadow-pop-sm sm:flex"
                title="Your wish credits"
              >
                🎟️ {viewer.profile.credits} {viewer.profile.credits === 1 ? "credit" : "credits"}
              </Link>
              {/* Wrapped because buttonClass sets inline-flex, which would beat "hidden". */}
              <span className="hidden sm:inline-flex">
                <ButtonLink href="/wishes/new" size="sm">
                  ✨ Post a wish
                </ButtonLink>
              </span>
            </>
          ) : (
            <>
              <Link href="/login" className="hidden px-2 font-display font-semibold hover:underline sm:block">
                Log in
              </Link>
              <span className="hidden sm:inline-flex">
                <ButtonLink href="/signup" size="sm">
                  Start free
                </ButtonLink>
              </span>
            </>
          )}
          <UserMenu
            nav={NAV}
            viewer={
              viewer
                ? {
                    name: viewer.profile.display_name,
                    avatarUrl: viewer.profile.avatar_url,
                    credits: viewer.profile.credits,
                    isAdmin: viewer.profile.is_admin,
                    unread: viewer.unreadNotifications,
                  }
                : null
            }
          />
        </div>
      </div>
    </header>
  );
}
