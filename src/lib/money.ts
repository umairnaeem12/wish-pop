import { MIN_GRANT_CENTS, PLATFORM_FEE_RATE, PROCESSING } from "./config";

export function formatUsd(cents: number, opts: { compact?: boolean } = {}) {
  const dollars = cents / 100;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: opts.compact && Number.isInteger(dollars) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(dollars);
}

export type GrantBreakdown = {
  amountCents: number;
  feeCents: number;
  processingCents: number;
  totalCents: number;
};

// Processing is grossed up so Stripe's cut comes out of it, leaving the 5% fee intact.
export function grantBreakdown(amountCents: number): GrantBreakdown {
  const feeCents = Math.round(amountCents * PLATFORM_FEE_RATE);
  const base = amountCents + feeCents;
  const totalCents = Math.ceil((base + PROCESSING.fixedCents) / (1 - PROCESSING.rate));
  return { amountCents, feeCents, processingCents: totalCents - base, totalCents };
}

export function percentRaised(raised: number, goal: number) {
  if (goal <= 0) return 0;
  return Math.min(100, Math.round((raised / goal) * 100));
}

// A gift must leave nothing, or at least the minimum, so a wish never gets stuck a few cents short.
export function grantAmountProblem(amountCents: number, remainingCents: number, minCents = MIN_GRANT_CENTS): string | null {
  if (remainingCents <= 0) return "This wish is already fully granted.";
  if (!Number.isInteger(amountCents) || amountCents <= 0) return "Please choose an amount to give.";
  if (amountCents > remainingCents) return `Only ${formatUsd(remainingCents)} is still needed for this wish.`;
  if (amountCents < Math.min(minCents, remainingCents)) return `The smallest gift is ${formatUsd(Math.min(minCents, remainingCents))}.`;
  const left = remainingCents - amountCents;
  if (left > 0 && left < minCents) return finishHint(remainingCents, minCents);
  return null;
}

export function finishHint(remainingCents: number, minCents = MIN_GRANT_CENTS) {
  const most = remainingCents - minCents;
  if (most < minCents) return `Give ${formatUsd(remainingCents)} to finish this wish.`;
  return `Give ${formatUsd(remainingCents)} to finish it, or at most ${formatUsd(most)}.`;
}
