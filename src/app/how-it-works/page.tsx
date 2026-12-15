import { Plus } from "lucide-react";
import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { Poppy } from "@/components/poppy";
import { Reveal } from "@/components/landing/reveal";
import { SectionTitle } from "@/components/landing/section-title";
import { CREDIT_PACKS, PAYOUT_COUNTRIES, countryFlag, countryName } from "@/lib/config";
import { formatUsd, grantBreakdown } from "@/lib/money";

export const metadata: Metadata = {
  title: "How it works",
  description: "How posting, granting, credits, fees and payouts work on Wishpop.",
};

const WISHER_STEPS = [
  { emoji: "🎈", title: "Sign up free", body: "Create an account and get one free wish credit." },
  { emoji: "💸", title: "Set up payouts", body: "Connect your bank through Stripe. They check your identity so granters can trust you." },
  { emoji: "✍️", title: "Post your wish", body: "Tell your story, set the amount and add a photo. It goes live instantly." },
  { emoji: "💌", title: "Say thank you", body: "Once your wish pops, post a thank-you note and get a free credit back." },
];

const GRANTER_STEPS = [
  { emoji: "🔍", title: "Find a wish", body: "Browse by category or search for something close to your heart." },
  { emoji: "🎁", title: "Choose your gift", body: "Grant it all or chip in from $1. Add a note, or stay anonymous." },
  { emoji: "⚡", title: "Pay in one step", body: "Card, Apple Pay, Google Pay, Link or your local method. No account needed." },
  { emoji: "🎉", title: "Watch it pop", body: "The money goes straight to the wisher and you get to see the thank-you." },
];

const FAQ = [
  {
    q: "Why does posting a wish cost a credit?",
    a: "Credits keep Wishpop free of spam and fake wishes. Your first credit is free, and packs start at $1 for 3 wishes. Posting a thank-you note after your wish pops gives you a credit back.",
  },
  {
    q: "Where does the money go?",
    a: "Straight to the wisher. Payments run through Stripe Connect, which pays the wish amount into the wisher's own bank account. Wishpop only keeps its 5% fee.",
  },
  {
    q: "Who pays the fees?",
    a: "The granter. You see the wish amount, the 5% Wishpop fee and card processing as separate lines before you pay, so the wisher always receives the full amount they asked for.",
  },
  {
    q: "Are gifts tax-deductible?",
    a: "No. Gifts on Wishpop are personal gifts from one person to another, not charitable donations.",
  },
  {
    q: "How do you stop fake wishes?",
    a: "Every wisher must pass Stripe's identity and bank checks before they can receive money. Anyone can report a wish, and three reports hide it until our team reviews it. Accounts that break the rules are banned.",
  },
  {
    q: "Can I give from any country?",
    a: "Yes. Granters can give from anywhere Stripe accepts payments. Wishers currently need to live in one of the payout countries listed below.",
  },
  {
    q: "Are credits refundable?",
    a: "Credits you haven't used can be refunded within 14 days of purchase by contacting us. Credits already spent on a posted wish can't be refunded.",
  },
];

export default function HowItWorksPage() {
  const example = grantBreakdown(5000);

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <div className="flex flex-col items-center gap-6 text-center">
        <Poppy size={130} />
        <h1 className="text-5xl font-bold sm:text-6xl">How Wishpop works</h1>
        <p className="max-w-2xl text-lg text-ink-soft">Wishers share what they need. Granters make it happen. Here&apos;s everything in plain words.</p>
      </div>

      <section className="mt-20 grid gap-10 lg:grid-cols-2">
        <Steps title="For wishers" color="bg-sky" steps={WISHER_STEPS} />
        <Steps title="For granters" color="bg-bubblegum" steps={GRANTER_STEPS} />
      </section>

      <section className="mt-24">
        <SectionTitle kicker="Credits" title="Wish credit packs">
          One credit posts one wish. Your first one is free.
        </SectionTitle>
        <div className="sticker mx-auto mt-10 max-w-2xl overflow-hidden">
          <table className="w-full text-left">
            <thead className="border-b-3 border-ink bg-sunny font-display">
              <tr>
                <th scope="col" className="px-5 py-3">Pack</th>
                <th scope="col" className="px-5 py-3">Price</th>
                <th scope="col" className="px-5 py-3">Wishes</th>
                <th scope="col" className="hidden px-5 py-3 sm:table-cell">Per wish</th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-ink/15 font-semibold">
              <tr>
                <td className="px-5 py-3">🎁 Welcome</td>
                <td className="px-5 py-3">Free</td>
                <td className="px-5 py-3">1</td>
                <td className="hidden px-5 py-3 sm:table-cell">$0</td>
              </tr>
              {CREDIT_PACKS.map((pack) => (
                <tr key={pack.id} className={pack.featured ? "bg-sunny/30" : undefined}>
                  <td className="px-5 py-3">
                    {pack.name}
                    {pack.featured ? " ⭐" : ""}
                  </td>
                  <td className="px-5 py-3">{formatUsd(pack.priceCents, { compact: true })}</td>
                  <td className="px-5 py-3">{pack.credits}</td>
                  <td className="hidden px-5 py-3 sm:table-cell">{formatUsd(Math.round(pack.priceCents / pack.credits))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-24">
        <SectionTitle kicker="Fees" title="Where every dollar goes">
          A worked example for a {formatUsd(example.amountCents, { compact: true })} gift.
        </SectionTitle>
        <Reveal>
          <div className="sticker mx-auto mt-10 max-w-xl p-6 sm:p-8">
            <dl className="space-y-3 text-lg">
              <FeeRow emoji="🎁" label="Gift to the wisher" value={formatUsd(example.amountCents)} />
              <FeeRow emoji="⭐" label="Wishpop fee (5%)" value={formatUsd(example.feeCents)} />
              <FeeRow emoji="💳" label="Payment processing" value={formatUsd(example.processingCents)} />
              <div className="border-t-3 border-dashed border-ink/30" />
              <FeeRow emoji="🧾" label="Granter pays" value={formatUsd(example.totalCents)} strong />
            </dl>
            <p className="mt-5 rounded-2xl border-3 border-ink bg-mint px-4 py-3 font-semibold">
              The wisher receives the full {formatUsd(example.amountCents)}. Processing covers the card network&apos;s cost, so the 5% fee keeps Wishpop running.
            </p>
          </div>
        </Reveal>
      </section>

      <section id="countries" className="mt-24 scroll-mt-28">
        <SectionTitle kicker="Payouts" title="Where wishers can get paid">
          Wishers in these {PAYOUT_COUNTRIES.length} countries can receive gifts today. Granters can give from almost anywhere. More countries are coming.
        </SectionTitle>
        <ul className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {[...PAYOUT_COUNTRIES]
            .sort((a, b) => countryName(a).localeCompare(countryName(b)))
            .map((code) => (
              <li key={code} className="flex items-center gap-2 rounded-2xl border-3 border-ink bg-paper px-3 py-2 font-semibold shadow-pop-sm">
                <span className="text-xl" aria-hidden="true">
                  {countryFlag(code)}
                </span>
                <span className="truncate">{countryName(code)}</span>
              </li>
            ))}
        </ul>
      </section>

      <section className="mt-24">
        <SectionTitle kicker="FAQ" title="Questions people ask" />
        <div className="mx-auto mt-10 max-w-3xl space-y-4">
          {FAQ.map((item) => (
            <details key={item.q} className="sticker group p-0 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-6 py-4 font-display text-lg font-bold">
                {item.q}
                <span className="grid size-9 shrink-0 place-items-center rounded-full border-3 border-ink bg-sunny shadow-pop-sm transition-transform duration-200 group-open:rotate-45" aria-hidden="true">
                  <Plus size={18} strokeWidth={3.5} />
                </span>
              </summary>
              <p className="border-t-2 border-dashed border-ink/30 px-6 py-4 text-ink-soft">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      <div className="mt-20 flex flex-wrap justify-center gap-4">
        <ButtonLink href="/wishes/new" size="lg">
          ✨ Post a wish
        </ButtonLink>
        <ButtonLink href="/explore" size="lg" variant="sky">
          🎁 Grant a wish
        </ButtonLink>
      </div>
    </div>
  );
}

function Steps({ title, color, steps }: { title: string; color: string; steps: { emoji: string; title: string; body: string }[] }) {
  return (
    <Reveal>
      <div className={`sticker h-full p-7 sm:p-9 ${color}`}>
        <h2 className="text-3xl font-bold">{title}</h2>
        <ol className="mt-6 space-y-4">
          {steps.map((step, i) => (
            <li key={step.title} className="flex gap-4 rounded-2xl border-3 border-ink bg-paper p-4 shadow-pop-sm">
              <span className="grid size-12 shrink-0 place-items-center rounded-xl border-3 border-ink bg-cream text-2xl" aria-hidden="true">
                {step.emoji}
              </span>
              <div>
                <p className="font-display text-lg font-bold">
                  {i + 1}. {step.title}
                </p>
                <p className="text-ink-soft">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </Reveal>
  );
}

function FeeRow({ emoji, label, value, strong }: { emoji: string; label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 ${strong ? "font-display text-2xl font-bold" : "font-semibold"}`}>
      <dt>
        <span aria-hidden="true">{emoji}</span> {label}
      </dt>
      <dd>{value}</dd>
    </div>
  );
}
