import type { Metadata } from "next";
import { BuyCredits } from "@/components/credits/buy-credits";
import { CreditCheckoutResult } from "@/components/credits/checkout-result";
import { Poppy, Sparkle } from "@/components/poppy";
import { ButtonLink } from "@/components/ui/button";
import { getViewer } from "@/lib/auth";
import { verifyCheckoutSession, type CheckoutOutcome } from "@/lib/fulfil";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Wish credits" };

const WAYS_TO_EARN = [
  { emoji: "🎁", title: "First wish free", body: "Every new account starts with 1 credit." },
  { emoji: "💌", title: "Say thank you", body: "Post a thank-you note on a granted wish and get 1 credit back." },
  { emoji: "🛡️", title: "Why credits?", body: "A tiny price keeps out spam and fake wishes, so real ones get seen." },
];

export default async function CreditsPage({ searchParams }: PageProps<"/credits">) {
  const params = await searchParams;
  const sessionId = typeof params.session_id === "string" ? params.session_id : null;
  const viewer = await getViewer();

  let outcome: CheckoutOutcome | null = null;
  let balance = viewer?.profile.credits ?? 0;
  if (viewer && sessionId) {
    outcome = await verifyCheckoutSession(sessionId, viewer.id);
    const { data } = await createAdminClient().from("profiles").select("credits").eq("id", viewer.id).single();
    balance = (data?.credits as number | undefined) ?? balance;
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      {viewer && sessionId ? <CreditCheckoutResult outcome={outcome} balance={balance} /> : null}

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
      </header>

      <BuyCredits signedIn={!!viewer} returnTo="/credits" />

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
