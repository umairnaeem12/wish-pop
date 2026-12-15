"use client";

import Link from "next/link";
import clsx from "clsx";
import { motion } from "motion/react";
import { useState } from "react";
import { CREDIT_PACKS, type CreditPack } from "@/lib/config";
import { formatUsd } from "@/lib/money";
import { CheckoutModal, startCheckout } from "@/components/checkout-modal";
import { buttonClass } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";

const PACK_COLORS: Record<CreditPack["id"], string> = {
  mini: "var(--color-sky)",
  popular: "var(--color-bubblegum)",
  super: "var(--color-mint)",
};

export function BuyCredits({
  returnTo = "/credits",
  signedIn,
  compact = false,
}: {
  returnTo?: "/credits" | "/wishes/new";
  signedIn: boolean;
  compact?: boolean;
}) {
  const [loading, setLoading] = useState<CreditPack["id"] | null>(null);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [error, setError] = useState("");

  async function buy(pack: CreditPack) {
    setError("");
    setLoading(pack.id);
    try {
      setClientSecret(await startCheckout("/api/checkout/credits", { packId: pack.id, returnTo }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start checkout. Please try again.");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div>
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
                    disabled={loading !== null}
                    className={buttonClass(pack.featured ? "pink" : "white", "md", "w-full")}
                    aria-label={`Buy ${pack.credits} wish credits for ${formatUsd(pack.priceCents)}`}
                  >
                    {loading === pack.id ? "Opening checkout..." : "Get it"}
                  </button>
                ) : (
                  <Link href={`/signup?next=${encodeURIComponent(returnTo)}`} className={buttonClass(pack.featured ? "pink" : "white", "md", "w-full")}>
                    Sign up free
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
      <p className="mt-3 text-center text-sm font-semibold text-ink-soft">
        Pay with card, Apple Pay, Google Pay or your local payment method. Credits never expire.
      </p>
      <CheckoutModal clientSecret={clientSecret} title="Get wish credits 🎟️" onClose={() => setClientSecret(null)} />
    </div>
  );
}
