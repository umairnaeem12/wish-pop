import type { Metadata } from "next";
import Link from "next/link";
import clsx from "clsx";
import { Search } from "lucide-react";
import { WishCard } from "@/components/wish-card";
import { Poppy } from "@/components/poppy";
import { ButtonLink } from "@/components/ui/button";
import { CATEGORIES, type CategoryId } from "@/lib/config";
import { listWishes } from "@/lib/data";

export const metadata: Metadata = {
  title: "Explore wishes",
  description: "Browse wishes from people around the world and pop one today.",
};

type Show = "live" | "granted";

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function ExplorePage(props: PageProps<"/explore">) {
  const params = await props.searchParams;
  const rawCategory = one(params.category);
  const category = CATEGORIES.some((c) => c.id === rawCategory) ? (rawCategory as CategoryId) : undefined;
  const show: Show = one(params.show) === "granted" ? "granted" : "live";
  const q = (one(params.q) ?? "").trim().slice(0, 80);

  const wishes = await listWishes({ category, q: q || undefined, show });

  const href = (next: { category?: string | null; show?: Show; q?: string | null }) => {
    const sp = new URLSearchParams();
    const c = next.category === undefined ? category : next.category;
    const s = next.show ?? show;
    const term = next.q === undefined ? q : next.q;
    if (c) sp.set("category", c);
    if (s !== "live") sp.set("show", s);
    if (term) sp.set("q", term);
    const qs = sp.toString();
    return qs ? `/explore?${qs}` : "/explore";
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-5xl font-bold sm:text-6xl">Explore wishes</h1>
          <p className="mt-3 max-w-xl text-lg text-ink-soft">Find a story that moves you. Grant it all, or chip in a little.</p>
        </div>
        <form action="/explore" method="get" className="flex w-full max-w-md gap-2" role="search">
          {category ? <input type="hidden" name="category" value={category} /> : null}
          {show !== "live" ? <input type="hidden" name="show" value={show} /> : null}
          <label htmlFor="wish-search" className="sr-only">
            Search wishes
          </label>
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2" size={18} strokeWidth={3} aria-hidden="true" />
            <input
              id="wish-search"
              name="q"
              defaultValue={q}
              placeholder="Search wishes..."
              className="h-12 w-full rounded-full border-3 border-ink bg-paper pl-11 pr-4 font-semibold shadow-pop-sm placeholder:text-ink-soft/60 focus:shadow-pop focus:outline-none focus:ring-4 focus:ring-sunny/70"
            />
          </div>
          <button type="submit" className="h-12 rounded-full border-3 border-ink bg-sunny px-5 font-display font-bold shadow-pop-sm transition active:translate-y-0.5 active:shadow-none">
            Go
          </button>
        </form>
      </div>

      <div className="mt-8 flex gap-2" role="tablist" aria-label="Wish status">
        {(["live", "granted"] as const).map((s) => (
          <Link
            key={s}
            href={href({ show: s })}
            role="tab"
            aria-selected={show === s}
            className={clsx(
              "rounded-full border-3 border-ink px-5 py-2 font-display font-bold transition",
              show === s ? "bg-ink text-paper shadow-pop-sm" : "bg-paper hover:bg-sunny/60",
            )}
          >
            {s === "live" ? "🎈 Waiting" : "🎉 Popped"}
          </Link>
        ))}
      </div>

      <nav aria-label="Categories" className="-mx-4 mt-5 overflow-x-auto px-4 pb-3 sm:mx-0 sm:px-0">
        <ul className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
          <li>
            <Chip href={href({ category: null })} active={!category} color="var(--color-paper)">
              🌍 All
            </Chip>
          </li>
          {CATEGORIES.map((c) => (
            <li key={c.id}>
              <Chip href={href({ category: c.id })} active={category === c.id} color={c.color}>
                {c.emoji} {c.label}
              </Chip>
            </li>
          ))}
        </ul>
      </nav>

      {q ? (
        <p className="mt-4 font-semibold">
          Results for &ldquo;{q}&rdquo;{" "}
          <Link href={href({ q: null })} className="ml-2 underline">
            Clear search
          </Link>
        </p>
      ) : null}

      {wishes.length > 0 ? (
        <div className="mt-8 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
          {wishes.map((wish, i) => (
            <WishCard key={wish.id} wish={wish} index={i} />
          ))}
        </div>
      ) : (
        <div className="sticker mx-auto mt-12 flex max-w-xl flex-col items-center gap-4 p-10 text-center">
          <Poppy size={120} mood="sad" />
          <h2 className="text-3xl font-bold">No wishes here yet</h2>
          <p className="text-ink-soft">
            {show === "granted" ? "No popped wishes match these filters yet." : "Nothing matches these filters right now. Try another category, or post the first one."}
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            <ButtonLink href="/explore" variant="white">
              Clear filters
            </ButtonLink>
            <ButtonLink href="/wishes/new">✨ Post a wish</ButtonLink>
          </div>
        </div>
      )}
    </div>
  );
}

function Chip({ href, active, color, children }: { href: string; active: boolean; color: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      style={{ backgroundColor: active ? color : undefined }}
      className={clsx(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full border-3 border-ink px-4 py-1.5 font-display font-semibold transition",
        active ? "-translate-y-0.5 shadow-pop" : "bg-paper hover:-translate-y-0.5 hover:shadow-pop-sm",
      )}
    >
      {children}
    </Link>
  );
}
