import type { ReactNode } from "react";
import { ConfettiOnMount } from "@/components/confetti";
import { Poppy } from "@/components/poppy";

export type PurchaseState =
  | { kind: "confirming" }
  | { kind: "credited"; credits: number }
  | { kind: "delayed" }
  | { kind: "failed"; message: string };

// Shown above the packs once a Paddle checkout finishes.
export function PurchaseBanner({ state }: { state: PurchaseState }) {
  if (state.kind === "confirming") {
    return (
      <Banner color="var(--color-sky)" mood="wink" title="Adding your credits...">
        Paddle has your payment. Hang on a second while we pop the credits into your account.
      </Banner>
    );
  }
  if (state.kind === "credited") {
    return (
      <>
        <ConfettiOnMount />
        <Banner color="var(--color-mint)" mood="happy" title={`Woohoo! ${state.credits} credits added 🎉`}>
          They are ready to use right now. Go make a wish!
        </Banner>
      </>
    );
  }
  if (state.kind === "delayed") {
    return (
      <Banner color="var(--color-sunny)" mood="wink" title="Payment received">
        Your credits will appear in a minute or two. Refresh this page to check.
      </Banner>
    );
  }
  return (
    <Banner color="var(--color-cherry)" mood="sad" title="That did not go through">
      {state.message}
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
    <div role="status" aria-live="polite" className="sticker mb-8 flex items-center gap-3 p-4 sm:gap-4 sm:p-5" style={{ backgroundColor: color }}>
      <Poppy size={64} mood={mood} float={false} className="shrink-0" />
      <div className="min-w-0">
        <p className="font-display text-lg font-bold sm:text-xl">{title}</p>
        <p className="mt-1 font-semibold">{children}</p>
      </div>
    </div>
  );
}
