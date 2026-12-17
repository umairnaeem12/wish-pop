import type { Metadata } from "next";
import Link from "next/link";
import { safeNext } from "@/components/auth/safe-next";
import { PayoutMethods } from "@/components/payouts/payout-methods";
import { Poppy } from "@/components/poppy";
import { ButtonLink } from "@/components/ui/button";
import { requireViewer } from "@/lib/auth";
import { listPayoutMethods } from "@/lib/data";

export const metadata: Metadata = { title: "Tell granters where to send gifts" };

const STEPS = [
  { emoji: "💸", title: "Add your payment details", body: "PayPal, Wise, a bank, Venmo, PIX, M-Pesa, GCash, UPI and many more." },
  { emoji: "🤝", title: "A granter promises", body: "Only then do they see your details, so they know where to send the money." },
  { emoji: "🎉", title: "Tap Received", body: "Once it lands, confirm it on your dashboard and it fills your wish jar." },
];

export default async function PayoutsPage({ searchParams }: PageProps<"/payouts">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? safeNext(params.next, "") || null : null;
  const viewer = await requireViewer(next ? `/payouts?next=${encodeURIComponent(next)}` : "/payouts");
  const methods = await listPayoutMethods(viewer.id);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="flex flex-col items-center text-center">
        <Poppy size={110} mood={methods.length ? "happy" : "wink"} />
        <h1 className="mt-3 text-4xl font-bold sm:text-5xl">Tell granters where to send gifts</h1>
        <p className="mt-3 max-w-xl text-lg text-ink-soft">
          Granters send gifts straight to you. Wishpop never holds your money and takes no fee from gifts.
        </p>
      </header>

      {next && methods.length > 0 ? (
        <div role="status" className="sticker mt-8 flex flex-col items-center gap-3 bg-mint p-5 text-center sm:flex-row sm:text-left">
          <span className="text-4xl" aria-hidden="true">
            🎈
          </span>
          <p className="flex-1 font-display text-xl font-bold">You are all set to receive gifts!</p>
          <ButtonLink href={next} size="lg" className="w-full sm:w-auto">
            {next.startsWith("/wishes/new") ? "✨ Back to posting my wish" : "Continue"}
          </ButtonLink>
        </div>
      ) : null}

      <section className="sticker mt-8 flex gap-3 bg-cloud p-5" aria-labelledby="privacy-title">
        <span className="text-3xl" aria-hidden="true">
          🔒
        </span>
        <div>
          <h2 id="privacy-title" className="text-xl font-bold">
            Your details stay private
          </h2>
          <p className="mt-1 text-ink-soft">
            Nobody browsing Wishpop can see them. A granter sees them only after they promise money to one of your wishes, so
            they know where to send it. Never ask anyone to pay you anywhere else.{" "}
            <Link href="/how-it-works#get-paid" className="font-bold text-ink underline underline-offset-4">
              How getting paid works
            </Link>
          </p>
        </div>
      </section>

      <section className="mt-8">
        <PayoutMethods
          country={viewer.profile.country}
          methods={methods.map(({ id, kind, label, details }) => ({ id, kind, label, details }))}
        />
      </section>

      <section className="mt-12 grid gap-5 sm:grid-cols-3">
        {STEPS.map((s, i) => (
          <div key={s.title} className="sticker p-5">
            <p className="font-display text-sm font-bold text-ink-soft">Step {i + 1}</p>
            <p className="mt-1 text-3xl" aria-hidden="true">
              {s.emoji}
            </p>
            <h2 className="mt-2 text-lg font-bold">{s.title}</h2>
            <p className="mt-1 text-sm text-ink-soft">{s.body}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
