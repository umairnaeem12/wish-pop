import { Plus } from "lucide-react";
import type { Metadata } from "next";
import { ButtonLink } from "@/components/ui/button";
import { Poppy } from "@/components/poppy";
import { Reveal } from "@/components/landing/reveal";
import { SectionTitle } from "@/components/landing/section-title";
import { CREDIT_PACKS, MAX_PAYOUT_METHODS, PLEDGE_HOURS, payoutKindsByRegion } from "@/lib/config";
import { formatUsd } from "@/lib/money";

export const metadata: Metadata = {
  title: "How it works",
  description: "How posting, credits and direct gifts work on Wishpop, and why Wishpop takes no fee on gifts.",
};

const EXAMPLE_GIFT_CENTS = 5000;

const WISHER_STEPS = [
  { emoji: "🎈", title: "Sign up free", body: "Create an account and get one free wish credit." },
  { emoji: "💸", title: "Tell granters where to send gifts", body: "Add your PayPal, Wise, bank, Venmo, PIX, M-Pesa, GCash, UPI or other payment details. Only a granter who promises you a gift sees them." },
  { emoji: "✍️", title: "Post your wish", body: "Tell your story, set the amount and add a photo. It goes live instantly." },
  { emoji: "💌", title: "Confirm and say thanks", body: "Tap Received when a gift lands. Once your wish pops, post a thank-you note and get a free credit back." },
];

const GRANTER_STEPS = [
  { emoji: "🔍", title: "Find a wish", body: "Browse by category or search for something close to your heart." },
  { emoji: "🤝", title: "Promise your gift", body: "Grant it all or chip in from $1. Add a note, or stay anonymous. You then see how the wisher gets paid." },
  { emoji: "⚡", title: "Send it directly", body: `Send the money through one of the wisher's methods, in any currency, within ${PLEDGE_HOURS} hours. Then mark it sent.` },
  { emoji: "🎉", title: "Watch it pop", body: "Your gift fills the jar once the wisher confirms it arrived. Then look out for the thank-you." },
];

const FAQ = [
  {
    q: "Why does posting a wish cost a credit?",
    a: "Credits keep Wishpop free of spam and fake wishes, and they are how Wishpop pays its bills. Your first credit is free, and packs start at $3 for 10 wishes. Posting a thank-you note after your wish pops gives you a credit back.",
  },
  {
    q: "How do I receive money?",
    a: `Open "Tell granters where to send gifts" from your menu and add up to ${MAX_PAYOUT_METHODS} payment methods from more than 40 options, such as PayPal, Wise, bank transfer, Venmo, Cash App, PIX, Revolut, M-Pesa, GCash, UPI or something else. Granters send money straight to you through those. When a gift lands, tap Received and it counts toward your jar.`,
  },
  {
    q: "Is my payment info public?",
    a: "No. Your payment details are hidden from everyone except you and a granter who has promised money to one of your wishes. Your wish page never shows them.",
  },
  {
    q: "How do I send a gift?",
    a: `Sign in, pick an amount and promise it. You'll see the wisher's payment details. Send the money through one of those methods in any currency, then tap Mark as sent. A promise not marked sent within ${PLEDGE_HOURS} hours lapses, and that share of the wish opens up again.`,
  },
  {
    q: "Does Wishpop take a cut?",
    a: "No. Wishpop takes no fee on gifts, and the wisher gets whatever you send. Your payment app or bank may charge its own fee, which is between you and them. Wishpop earns money only from credit packs.",
  },
  {
    q: "What if a gift never arrives?",
    a: "The wisher taps Not received, and the gift goes to our team, who can mark it received or cancel it. Gifts are sent directly between people, so Wishpop does not hold, check, guarantee or refund them. Please only send money through the methods shown on Wishpop, and never pay a wisher who asks you to pay some other way.",
  },
  {
    q: "Which countries can post?",
    a: "All of them. Anyone 18 or over, in any country, can post a wish once they add at least one payment method. Granters can give from anywhere too.",
  },
  {
    q: "How do I pay for credits?",
    a: "Credit packs are sold through Paddle, our online reseller. Paddle shows the payment options for your country, such as cards, PayPal, Apple Pay and Google Pay.",
  },
  {
    q: "Are credits refundable?",
    a: "Credits you haven't used can be refunded within 14 days of purchase. Credits already spent on a posted wish can't be refunded. Paddle handles credit refunds, and we can point you the right way.",
  },
  {
    q: "Are gifts tax-deductible?",
    a: "No. Gifts on Wishpop are personal gifts from one person to another. Wishers are responsible for any tax on gifts they receive where they live.",
  },
  {
    q: "How do you stop fake wishes?",
    a: "Posting costs a credit, which keeps spam away. Anyone can report a wish, and three reports hide it until our team reviews it. Gifts only count once the wisher confirms them, and accounts that break the rules are banned.",
  },
];

export default function HowItWorksPage() {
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
          One credit posts one wish. Your first one is free. Packs are sold through Paddle, our online reseller.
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
          A worked example for a {formatUsd(EXAMPLE_GIFT_CENTS, { compact: true })} gift.
        </SectionTitle>
        <Reveal>
          <div className="sticker mx-auto mt-10 max-w-xl p-6 sm:p-8">
            <dl className="space-y-3 text-lg">
              <FeeRow emoji="🎁" label="Granter sends" value={formatUsd(EXAMPLE_GIFT_CENTS)} />
              <FeeRow emoji="⭐" label="Wishpop fee" value={formatUsd(0)} />
              <div className="border-t-3 border-dashed border-ink/30" />
              <FeeRow emoji="🧾" label="Wisher receives" value={formatUsd(EXAMPLE_GIFT_CENTS)} strong />
            </dl>
            <p className="mt-5 rounded-2xl border-3 border-ink bg-mint px-4 py-3 font-semibold">
              Wishpop takes nothing from gifts. Your payment app or bank may charge its own fee. Wishpop earns money only from
              credit packs.
            </p>
          </div>
        </Reveal>
      </section>

      <section id="get-paid" className="mt-24 scroll-mt-28">
        <SectionTitle kicker="Receiving gifts" title="Where granters can send gifts">
          Anyone in any country can post a wish. Add up to {MAX_PAYOUT_METHODS} payment methods, and granters send gifts
          straight to you. Your country&apos;s favourites show first when you add one.
        </SectionTitle>
        <div className="mt-10 space-y-8">
          {payoutKindsByRegion().map((group) => (
            <div key={group.id}>
              <h3 className="mb-3 text-center text-lg font-bold">{group.label}</h3>
              <ul aria-label={group.label} className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {group.kinds.map((kind) => (
                  <li key={kind.id} className="flex items-center gap-2 rounded-2xl border-3 border-ink bg-paper px-3 py-2 font-semibold shadow-pop-sm">
                    <span className="text-xl" aria-hidden="true">
                      {kind.emoji}
                    </span>
                    <span className="truncate">{kind.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mx-auto mt-8 max-w-2xl rounded-2xl border-3 border-ink bg-sunny px-4 py-3 text-center font-semibold">
          Your payment details stay private. Wishpop does not check, hold or guarantee gifts. Granters, please only send money
          through the methods shown on Wishpop.
        </p>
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
