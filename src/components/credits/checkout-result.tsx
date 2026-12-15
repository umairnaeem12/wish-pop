import type { ReactNode } from "react";
import type { CheckoutOutcome } from "@/lib/fulfil";
import { ConfettiOnMount } from "@/components/confetti";
import { Poppy } from "@/components/poppy";

// Banner for the page Stripe sends people back to after paying for credits.
export function CreditCheckoutResult({ outcome: raw, balance }: { outcome: CheckoutOutcome | null; balance: number }) {
  // A grant session pasted into this page is not a credit purchase.
  const outcome = raw?.kind === "credits" ? raw : null;
  if (!outcome) {
    return (
      <Banner color="var(--color-cloud)" mood="wow" title="We could not find that payment">
        If you were charged, your credits will appear within a minute. Refresh this page to check.
      </Banner>
    );
  }
  if (outcome.status === "paid") {
    return (
      <>
        <ConfettiOnMount />
        <Banner color="var(--color-mint)" mood="happy" title={outcome.credits ? `Woohoo! ${outcome.credits} credits added 🎉` : "Woohoo! Credits added 🎉"}>
          You now have <strong>{balance}</strong> wish {balance === 1 ? "credit" : "credits"} ready to use.
        </Banner>
      </>
    );
  }
  if (outcome.status === "processing") {
    return (
      <Banner color="var(--color-sunny)" mood="wink" title="Payment on its way">
        Your bank is still confirming the payment. Credits land automatically as soon as it clears.
      </Banner>
    );
  }
  return (
    <Banner color="var(--color-cherry)" mood="sad" title="That payment did not go through">
      No money was taken. Pick a pack below to try again.
    </Banner>
  );
}

function Banner({
  color,
  mood,
  title,
  children,
}: {
  color: string;
  mood: "happy" | "wow" | "sad" | "wink";
  title: string;
  children: ReactNode;
}) {
  return (
    <div role="status" className="sticker mb-8 flex items-center gap-4 p-5" style={{ backgroundColor: color }}>
      <Poppy size={72} mood={mood} float={false} className="shrink-0" />
      <div>
        <p className="font-display text-xl font-bold">{title}</p>
        <p className="mt-1 font-semibold">{children}</p>
      </div>
    </div>
  );
}
