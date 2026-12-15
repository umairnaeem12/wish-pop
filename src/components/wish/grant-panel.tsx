"use client";

import clsx from "clsx";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FormError, Label, Textarea } from "@/components/ui/field";
import { CheckoutModal, startCheckout } from "@/components/checkout-modal";
import { Modal } from "@/components/modal";
import { Poppy } from "@/components/poppy";
import { formatUsd, grantAmountProblem, grantBreakdown } from "@/lib/money";

const PRESETS = [500, 1000, 2500];

export function GrantPanel({
  wishId,
  remainingCents,
  disabledReason,
  paymentsReady,
}: {
  wishId: string;
  remainingCents: number;
  disabledReason: string | null;
  paymentsReady: boolean;
}) {
  const [amountCents, setAmountCents] = useState(remainingCents);
  const [custom, setCustom] = useState("");
  const [message, setMessage] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [demoOpen, setDemoOpen] = useState(false);

  if (disabledReason) {
    return <p className="rounded-2xl border-3 border-dashed border-ink/40 bg-cloud px-4 py-4 text-center font-semibold">{disabledReason}</p>;
  }

  // Same rule as the server: a gift must leave nothing or at least the minimum behind.
  const problem = grantAmountProblem(amountCents, remainingCents);
  const valid = problem === null;
  // No price is quoted for an amount we would refuse.
  const breakdown = valid ? grantBreakdown(amountCents) : null;
  const presets = PRESETS.filter((p) => grantAmountProblem(p, remainingCents) === null && p < remainingCents);
  const customHint = custom && !valid ? problem : null;

  function pick(cents: number) {
    setAmountCents(cents);
    setCustom("");
    setError(null);
  }

  function onCustom(value: string) {
    const clean = value.replace(/[^0-9.]/g, "");
    setCustom(clean);
    setError(null);
    const dollars = Number.parseFloat(clean);
    setAmountCents(Number.isFinite(dollars) ? Math.round(dollars * 100) : 0);
  }

  async function grant() {
    if (!valid) {
      setError(problem);
      return;
    }
    if (!paymentsReady) {
      setDemoOpen(true);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const secret = await startCheckout("/api/checkout/grant", {
        wishId,
        amountCents,
        message: message.trim() || undefined,
        anonymous,
      });
      setClientSecret(secret);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="mb-2 font-display text-base font-semibold">How much would you like to give?</legend>
        <div className="grid grid-cols-2 gap-2">
          {presets.map((cents) => (
            <AmountChip key={cents} active={!custom && amountCents === cents} onClick={() => pick(cents)}>
              {formatUsd(cents, { compact: true })}
            </AmountChip>
          ))}
          <AmountChip active={!custom && amountCents === remainingCents} onClick={() => pick(remainingCents)} wide={presets.length % 2 === 0}>
            🎉 All of it · {formatUsd(remainingCents, { compact: true })}
          </AmountChip>
        </div>
        <div className="relative mt-3">
          <label htmlFor="custom-amount" className="sr-only">
            Custom amount in US dollars
          </label>
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-display text-lg font-bold">$</span>
          <input
            id="custom-amount"
            inputMode="decimal"
            placeholder="Other amount"
            value={custom}
            onChange={(e) => onCustom(e.target.value)}
            aria-invalid={customHint ? true : undefined}
            aria-describedby={customHint ? "custom-amount-hint" : undefined}
            className="h-12 w-full rounded-2xl border-3 border-ink bg-paper pl-9 pr-4 font-display text-lg font-semibold shadow-pop-sm placeholder:font-sans placeholder:text-base placeholder:font-normal placeholder:text-ink-soft/60 focus:shadow-pop focus:outline-none focus:ring-4 focus:ring-sunny/70"
          />
        </div>
        {customHint && !error ? (
          <p id="custom-amount-hint" className="mt-2 text-sm font-bold text-cherry">
            {customHint}
          </p>
        ) : null}
      </fieldset>

      <div>
        <Label htmlFor="grant-message" hint={`${message.length}/280`}>
          Add a note (optional)
        </Label>
        <Textarea
          id="grant-message"
          maxLength={280}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Cheering you on!"
          className="min-h-20"
        />
      </div>

      <label className="flex cursor-pointer items-center gap-3 font-semibold">
        <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} className="size-5 accent-[var(--color-bubblegum)]" />
        Give anonymously
      </label>

      <dl className="space-y-1.5 rounded-2xl border-3 border-ink bg-cream p-4 text-sm">
        <Row label="Gift to the wisher" value={breakdown ? formatUsd(breakdown.amountCents) : "..."} />
        <Row label="Wishpop fee (5%)" value={breakdown ? formatUsd(breakdown.feeCents) : "..."} />
        <Row label="Payment processing" value={breakdown ? formatUsd(breakdown.processingCents) : "..."} />
        <div className="my-2 border-t-2 border-dashed border-ink/30" />
        <Row label="You pay" value={breakdown ? formatUsd(breakdown.totalCents) : "..."} strong />
        <p className="pt-1 text-xs font-semibold text-ink-soft">
          {breakdown ? `The wisher receives the full ${formatUsd(breakdown.amountCents)}.` : "Pick an amount to see your total."}
        </p>
      </dl>

      <FormError>{error}</FormError>

      <Button type="button" size="lg" className="w-full" onClick={grant} disabled={loading || !breakdown}>
        {loading ? "Opening checkout..." : breakdown ? `🎈 Pop this wish · ${formatUsd(breakdown.totalCents)}` : "🎈 Pop this wish"}
      </Button>
      <p className="text-center text-xs font-semibold text-ink-soft">Card, Apple Pay, Google Pay, Link and local payment methods. No account needed.</p>

      <CheckoutModal clientSecret={clientSecret} title="Grant this wish" onClose={() => setClientSecret(null)} />

      <Modal open={demoOpen} onClose={() => setDemoOpen(false)} title="Payments aren't switched on yet">
        <div className="flex flex-col items-center gap-3 p-8 text-center">
          <Poppy size={110} mood="wow" />
          <p className="font-display text-xl font-bold">Almost there!</p>
          <p className="text-ink-soft">
            This copy of Wishpop is running in demo mode. Once the Stripe and Supabase keys are added, this button opens a secure checkout.
          </p>
          <Button type="button" variant="sunny" onClick={() => setDemoOpen(false)}>
            Got it
          </Button>
        </div>
      </Modal>
    </div>
  );
}

function AmountChip({ active, onClick, wide, children }: { active: boolean; onClick: () => void; wide?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={clsx(
        "min-h-12 rounded-2xl border-3 border-ink px-3 py-2 font-display font-bold leading-tight transition",
        wide && "col-span-2",
        active ? "-translate-y-0.5 bg-sunny shadow-pop" : "bg-paper shadow-pop-sm hover:bg-sunny/40 active:translate-y-0.5 active:shadow-none",
      )}
    >
      {children}
    </button>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={clsx("flex justify-between gap-3", strong && "font-display text-lg font-bold")}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
