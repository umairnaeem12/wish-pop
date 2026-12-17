"use client";

import Link from "next/link";
import clsx from "clsx";
import { motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CheckoutEventNames, type CheckoutOpenOptions } from "@paddle/paddle-js";
import { CREDIT_PACKS, type CreditPack } from "@/lib/config";
import { isPaddleReady } from "@/lib/env";
import { formatUsd } from "@/lib/money";
import { buttonClass } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";
import { PurchaseBanner, type PurchaseState } from "./checkout-result";
import { loadPaddle, onPaddleEvent } from "./paddle-client";

const PACK_COLORS: Record<CreditPack["id"], string> = {
  starter: "var(--color-sky)",
  popular: "var(--color-bubblegum)",
  mega: "var(--color-mint)",
};

// Webhooks can lag a few seconds behind the browser, so confirm retries before giving up.
// The server answers 429 to checks under 3 seconds apart, so every gap stays above that.
const CONFIRM_DELAYS_MS = [0, 3500, 3500, 5000, 7000, 10000];

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export function BuyCredits({
  returnTo = "/credits",
  signedIn,
  compact = false,
}: {
  returnTo?: "/credits" | "/wishes/new";
  signedIn: boolean;
  compact?: boolean;
}) {
  const router = useRouter();
  const [opening, setOpening] = useState<CreditPack["id"] | null>(null);
  const [purchase, setPurchase] = useState<PurchaseState | null>(null);
  const [error, setError] = useState("");
  const canBuy = signedIn && isPaddleReady;
  const busy = opening !== null || purchase?.kind === "confirming";

  useEffect(() => {
    if (!canBuy) return;
    let confirmed: string | null = null;

    async function confirm(transactionId: string) {
      setPurchase({ kind: "confirming" });
      for (const delay of CONFIRM_DELAYS_MS) {
        await sleep(delay);
        try {
          const res = await fetch("/api/checkout/credits/confirm", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ transactionId }),
          });
          const json = (await res.json().catch(() => ({}))) as { credited?: boolean; credits?: number };
          if (res.ok && json.credited) {
            setPurchase({ kind: "credited", credits: json.credits ?? 0 });
            router.refresh();
            return;
          }
          // 429 means a check is already under way; the next attempt waits long enough.
          if (res.status >= 400 && res.status < 500 && res.status !== 429) break;
        } catch {
          // Network blip: the next attempt or the webhook will catch up.
        }
      }
      setPurchase({ kind: "delayed" });
      router.refresh();
    }

    const off = onPaddleEvent((event) => {
      if (event.name === CheckoutEventNames.CHECKOUT_COMPLETED) {
        const transactionId = event.data?.transaction_id;
        if (!transactionId || confirmed === transactionId) return;
        confirmed = transactionId;
        // Give Paddle's own tick a moment, then hand over to our success state.
        setTimeout(() => void loadPaddle().then((paddle) => paddle?.Checkout.close()), 1500);
        void confirm(transactionId);
      } else if (event.name === CheckoutEventNames.CHECKOUT_ERROR) {
        console.warn("Paddle checkout error", event.code, event.detail);
        setError("Checkout hit a snag. Please try again.");
      }
    });
    // Warm up so the first click opens fast. It also opens a Paddle payment link (?_ptxn=) on its own.
    void loadPaddle();
    return off;
  }, [canBuy, router]);

  async function buy(pack: CreditPack) {
    setError("");
    setPurchase(null);
    setOpening(pack.id);
    try {
      const paddle = await loadPaddle();
      if (!paddle) {
        setError("The checkout could not load. Check your connection, allow this site in any ad blocker, and try again.");
        return;
      }
      const res = await fetch("/api/checkout/credits", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ packId: pack.id }),
      });
      const json = (await res.json().catch(() => ({}))) as { transactionId?: string; customerEmail?: string | null; error?: string };
      if (!res.ok || !json.transactionId) {
        setError(json.error ?? "Could not start checkout. Please try again.");
        return;
      }
      const options: CheckoutOpenOptions = {
        transactionId: json.transactionId,
        settings: { displayMode: "overlay", theme: "light", allowLogout: false },
      };
      if (json.customerEmail) options.customer = { email: json.customerEmail };
      paddle.Checkout.open(options);
    } catch {
      setError("Could not start checkout. Please try again.");
    } finally {
      setOpening(null);
    }
  }

  return (
    <div>
      {purchase ? <PurchaseBanner state={purchase} /> : null}
      <div className={clsx("grid gap-8 pt-4", compact ? "sm:grid-cols-3 sm:gap-5" : "md:grid-cols-3 md:gap-7")}>
        {CREDIT_PACKS.map((pack, i) => (
          <motion.div
            key={pack.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0, rotate: pack.featured ? 0 : i === 0 ? -1.5 : 1.5 }}
            whileHover={{ y: -6, rotate: 0, scale: 1.03 }}
            transition={{ type: "spring", stiffness: 260, damping: 16, delay: i * 0.08 }}
            className={clsx("sticker relative flex flex-col overflow-visible", pack.featured && "md:-mt-3 md:shadow-pop-lg")}
          >
            {pack.featured ? (
              <span className="absolute -top-4 left-1/2 z-10 -translate-x-1/2 -rotate-3 whitespace-nowrap rounded-full border-3 border-ink bg-sunny px-3 py-0.5 font-display text-sm font-bold shadow-pop-sm">
                ⭐ Most popular
              </span>
            ) : null}
            <div
              className="rounded-t-3xl border-b-3 border-ink px-5 pb-4 pt-6 text-center"
              style={{ backgroundColor: PACK_COLORS[pack.id] }}
            >
              <p className="font-display text-xl font-bold">{pack.name}</p>
              <p className={clsx("font-display font-bold leading-none", compact ? "mt-1 text-4xl" : "mt-2 text-5xl")}>
                {formatUsd(pack.priceCents, { compact: true })}
              </p>
            </div>
            <div className="flex flex-1 flex-col items-center gap-1 p-5 text-center">
              <p className="font-display text-2xl font-bold">🎟️ {pack.credits} wishes</p>
              <p className="text-sm font-semibold text-ink-soft">
                {formatUsd(Math.round(pack.priceCents / pack.credits))} per wish · {pack.tagline}
              </p>
              <div className="mt-auto w-full pt-4">
                {signedIn ? (
                  <button
                    type="button"
                    onClick={() => buy(pack)}
                    disabled={!canBuy || busy}
                    className={buttonClass(pack.featured ? "pink" : "white", "md", "w-full")}
                    aria-label={`Buy ${pack.credits} wish credits for ${formatUsd(pack.priceCents)}`}
                  >
                    {opening === pack.id ? "Opening checkout..." : "Get it"}
                  </button>
                ) : (
                  <Link
                    href={`/signup?next=${encodeURIComponent(returnTo)}`}
                    className={buttonClass(pack.featured ? "pink" : "white", "md", "w-full")}
                  >
                    Sign up to buy
                  </Link>
                )}
              </div>
            </div>
          </motion.div>
        ))}
      </div>
      <div className="mt-5">
        <FormError>{error}</FormError>
      </div>
      {signedIn && !isPaddleReady ? (
        <p className="mt-3 text-center font-semibold">Buying credits opens soon. Please check back shortly.</p>
      ) : null}
      <p className="mt-3 text-center text-sm font-semibold text-ink-soft">
        Pay with card, PayPal, Apple Pay, Google Pay or your local payment method. Credits never expire.
      </p>
      <p className="mt-1 text-center text-xs font-semibold text-ink-soft">
        Payments are processed by Paddle, our reseller and Merchant of Record.
      </p>
    </div>
  );
}
