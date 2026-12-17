import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { Poppy, Sparkle } from "@/components/poppy";
import { FloatingBubbles } from "@/components/floating-bubbles";
import { WishCard } from "@/components/wish-card";
import { Reveal } from "@/components/landing/reveal";
import { SectionTitle } from "@/components/landing/section-title";
import { listWishes, platformStats } from "@/lib/data";
import { isSupabaseReady } from "@/lib/env";
import { CREDIT_PACKS } from "@/lib/config";
import { formatUsd } from "@/lib/money";

const STEPS = [
  { emoji: "✍️", title: "Post your wish", body: "Tell your story, set the amount and add a photo. Your first wish is on us.", color: "var(--color-sky)" },
  { emoji: "👀", title: "Get seen", body: "Your wish floats onto Explore, where kind people from around the world can find it.", color: "var(--color-sunny)" },
  { emoji: "🎉", title: "Pop!", body: "Granters chip in or grant it all, sending it straight to you. Tap Received and watch your jar fill.", color: "var(--color-mint)" },
];

const TRUST = [
  { emoji: "💸", title: "Straight to the wisher", body: "Granters send gifts directly to the wisher. Wishpop never holds the money and takes no fee on gifts." },
  { emoji: "🔒", title: "Private payment details", body: "A wisher's payment details stay hidden. Only a granter who has promised a gift can see them." },
  { emoji: "✅", title: "Counts when it lands", body: "A gift fills the jar only after the wisher taps Received. Missing gifts go to our team." },
  { emoji: "🚩", title: "Community watch", body: "Anyone can report a wish. Three reports hide it until our team takes a look." },
];

export default async function HomePage() {
  const [wishes, stats] = await Promise.all([listWishes({ show: "live", limit: 6 }), platformStats()]);
  const showStats = !isSupabaseReady || stats.granted >= 10;

  return (
    <>
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-16 pt-12 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pb-24 lg:pt-20">
          <div>
            <Reveal>
              <span className="inline-flex -rotate-2 items-center gap-2 rounded-full border-3 border-ink bg-paper px-4 py-1.5 font-display text-sm font-bold shadow-pop-sm">
                <Sparkle size={18} color="var(--color-sunny)" /> Your first wish is free
              </span>
            </Reveal>
            <Reveal delay={0.05}>
              <h1 className="mt-6 text-5xl font-bold leading-[1.02] sm:text-6xl lg:text-7xl">
                Post a wish.
                <br />
                <span className="relative inline-block">
                  <span className="relative z-10">Pop a wish.</span>
                  <span className="absolute inset-x-0 bottom-1 -z-0 h-4 -rotate-1 rounded-full bg-bubblegum sm:h-5" aria-hidden="true" />
                </span>
              </h1>
            </Reveal>
            <Reveal delay={0.1}>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-ink-soft sm:text-xl">
                Wishpop connects people who need a hand with people who can give one. Share what you need, and every gift goes
                straight to you.
              </p>
            </Reveal>
            <Reveal delay={0.15}>
              <div className="mt-8 flex flex-wrap gap-4">
                <ButtonLink href="/wishes/new" size="lg">
                  ✨ Post a wish
                </ButtonLink>
                <ButtonLink href="/explore" size="lg" variant="sky">
                  🎁 Grant a wish
                </ButtonLink>
              </div>
            </Reveal>
          </div>

          <div className="relative mx-auto h-[380px] w-full max-w-[480px] sm:h-[440px]">
            <div className="absolute inset-10 rounded-full border-3 border-dashed border-ink/25" aria-hidden="true" />
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 scale-75 sm:scale-100">
              <Poppy size={230} />
            </div>
            <FloatingBubbles />
          </div>
        </div>
      </section>

      {showStats ? (
        <section className="border-y-3 border-ink bg-ink text-paper">
          <div className="mx-auto grid max-w-7xl grid-cols-1 divide-y-2 divide-paper/15 px-4 sm:grid-cols-3 sm:divide-x-2 sm:divide-y-0 sm:px-6">
            <Stat value={stats.granted.toLocaleString("en-US")} label="wishes popped" color="text-sunny" />
            <Stat value={formatUsd(stats.raisedCents, { compact: true })} label="gifted to wishers" color="text-bubblegum" />
            <Stat value={stats.wishers.toLocaleString("en-US")} label="people on Wishpop" color="text-sky" />
          </div>
          {!isSupabaseReady ? <p className="pb-3 text-center text-xs text-paper/60">Sample numbers shown in demo mode.</p> : null}
        </section>
      ) : null}

      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <SectionTitle kicker="How it works" title="Three steps to a popped wish" />
        <ol className="mt-12 grid gap-6 md:grid-cols-3">
          {STEPS.map((step, i) => (
            <Reveal key={step.title} delay={i * 0.08}>
              <li className="sticker relative h-full p-7">
                <span className="absolute -top-5 right-6 grid size-11 place-items-center rounded-full border-3 border-ink bg-ink font-display text-lg font-bold text-paper">
                  {i + 1}
                </span>
                <span className="grid size-16 place-items-center rounded-2xl border-3 border-ink text-3xl shadow-pop-sm" style={{ backgroundColor: step.color }} aria-hidden="true">
                  {step.emoji}
                </span>
                <h3 className="mt-5 text-2xl font-bold">{step.title}</h3>
                <p className="mt-2 text-ink-soft">{step.body}</p>
              </li>
            </Reveal>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionTitle center={false} kicker="Fresh wishes" title="Waiting for a little magic" />
          <ButtonLink href="/explore" variant="white">
            See all wishes →
          </ButtonLink>
        </div>
        {wishes.length > 0 ? (
          <div className="mt-10 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
            {wishes.map((wish, i) => (
              <WishCard key={wish.id} wish={wish} index={i} />
            ))}
          </div>
        ) : (
          <div className="sticker mt-10 flex flex-col items-center gap-4 p-10 text-center">
            <Poppy size={110} mood="wow" />
            <p className="font-display text-2xl font-bold">No wishes yet. Be the very first!</p>
            <ButtonLink href="/wishes/new">✨ Post the first wish</ButtonLink>
          </div>
        )}
      </section>

      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-2">
          <Reveal>
            <div className="sticker relative h-full overflow-hidden bg-sky p-8 sm:p-10">
              <span className="text-5xl" aria-hidden="true">🙋</span>
              <h2 className="mt-4 text-4xl font-bold">For wishers</h2>
              <ul className="mt-5 space-y-3 text-lg font-semibold">
                <li className="flex gap-2">
                  <span aria-hidden="true">⭐</span>
                  <span>Your first wish is free, then packs from $3 for 10 wishes</span>
                </li>
                <li className="flex gap-2">
                  <span aria-hidden="true">⭐</span>
                  <span>Ask for exactly what you need, from $5 to $10,000</span>
                </li>
                <li className="flex gap-2">
                  <span aria-hidden="true">⭐</span>
                  <span>Receive gifts your way: PayPal, Wise, bank, Venmo, PIX, M-Pesa, GCash, UPI and more</span>
                </li>
                <li className="flex gap-2">
                  <span aria-hidden="true">⭐</span>
                  <span>Wishpop takes no fee on your gifts</span>
                </li>
                <li className="flex gap-2">
                  <span aria-hidden="true">⭐</span>
                  <span>Say thank you and get a free credit back</span>
                </li>
              </ul>
              <ButtonLink href="/signup" variant="white" className="mt-8">
                Start my wish
              </ButtonLink>
            </div>
          </Reveal>
          <Reveal delay={0.08}>
            <div className="sticker relative h-full overflow-hidden bg-bubblegum p-8 sm:p-10">
              <span className="text-5xl" aria-hidden="true">🦸</span>
              <h2 className="mt-4 text-4xl font-bold">For granters</h2>
              <ul className="mt-5 space-y-3 text-lg font-semibold">
                <li className="flex gap-2">
                  <span aria-hidden="true">⭐</span>
                  <span>Grant a whole wish or chip in from $1</span>
                </li>
                <li className="flex gap-2">
                  <span aria-hidden="true">⭐</span>
                  <span>Send it directly through the wisher&apos;s own PayPal, Wise, bank or wallet</span>
                </li>
                <li className="flex gap-2">
                  <span aria-hidden="true">⭐</span>
                  <span>Give in any currency, with no Wishpop fee</span>
                </li>
                <li className="flex gap-2">
                  <span aria-hidden="true">⭐</span>
                  <span>Give anonymously if you like</span>
                </li>
              </ul>
              <ButtonLink href="/explore" variant="white" className="mt-8">
                Find a wish to pop
              </ButtonLink>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <SectionTitle kicker="Wish credits" title="Pennies to post, priceless to pop">
          Credits keep Wishpop free of spam and keep the lights on, so gifts stay fee free. Each wish uses one credit, and your
          first one is a gift from us.
        </SectionTitle>
        <div className="mx-auto mt-12 grid max-w-4xl gap-6 sm:grid-cols-3">
          {CREDIT_PACKS.map((pack, i) => (
            <Reveal key={pack.id} delay={i * 0.06}>
              <div className={`sticker relative flex h-full flex-col items-center p-6 text-center ${pack.featured ? "bg-sunny sm:-translate-y-3" : ""}`}>
                {pack.featured ? (
                  <span className="absolute -top-4 rotate-3 rounded-full border-3 border-ink bg-bubblegum px-3 py-0.5 font-display text-sm font-bold">
                    Most popular
                  </span>
                ) : null}
                <p className="font-display text-xl font-bold">{pack.name}</p>
                <p className="mt-2 font-display text-5xl font-bold">{formatUsd(pack.priceCents, { compact: true })}</p>
                <p className="mt-1 font-semibold">{pack.credits} wishes</p>
                <p className="mt-3 text-sm text-ink-soft">{pack.tagline}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <p className="mt-8 text-center">
          <Link href="/credits" className="font-display font-semibold underline decoration-3 underline-offset-4 hover:text-bubblegum-deep">
            See credit packs
          </Link>
        </p>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6">
        <SectionTitle kicker="Trust & safety" title="Kindness, with guard rails" />
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {TRUST.map((item, i) => (
            <Reveal key={item.title} delay={i * 0.06}>
              <div className="sticker h-full p-6">
                <span className="text-4xl" aria-hidden="true">{item.emoji}</span>
                <h3 className="mt-3 text-xl font-bold">{item.title}</h3>
                <p className="mt-2 text-ink-soft">{item.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <p className="mt-8 text-center text-sm font-semibold text-ink-soft">
          Anyone in any country can post a wish, and granters can give from anywhere.{" "}
          <Link href="/how-it-works#get-paid" className="underline">
            See where granters can send gifts
          </Link>
        </p>
        <p className="mx-auto mt-3 max-w-2xl text-center text-sm text-ink-soft">
          Wishpop does not check, hold or guarantee gifts. Granters, please only send money through the methods shown on
          Wishpop.
        </p>
      </section>

      <section className="mx-auto max-w-5xl px-4 sm:px-6">
        <Reveal>
          <div className="sticker relative flex flex-col items-center gap-6 overflow-hidden bg-grape p-10 text-center sm:flex-row sm:p-12 sm:text-left">
            <Poppy size={140} mood="wink" />
            <div className="flex-1">
              <h2 className="text-4xl font-bold text-paper [text-shadow:3px_3px_0_var(--color-ink)]">Somebody&apos;s wish is one tap away</h2>
              <p className="mt-3 text-lg font-semibold text-paper">Post yours for free, or make someone&apos;s day today.</p>
            </div>
            <div className="flex flex-col gap-3">
              <ButtonLink href="/wishes/new" variant="sunny">
                ✨ Post a wish
              </ButtonLink>
              <ButtonLink href="/explore" variant="white">
                🎁 Grant a wish
              </ButtonLink>
            </div>
          </div>
        </Reveal>
      </section>
    </>
  );
}

function Stat({ value, label, color }: { value: string; label: string; color: string }) {
  return (
    <div className="py-7 text-center">
      <p className={`font-display text-4xl font-bold ${color}`}>{value}</p>
      <p className="mt-1 font-semibold text-paper/80">{label}</p>
    </div>
  );
}
