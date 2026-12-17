"use client";

import clsx from "clsx";
import { useActionState, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { FormError, Label, Textarea } from "@/components/ui/field";
import { pledgeGiftAction, type GiftActionState } from "@/app/wish/[id]/gift-actions";
import { PLEDGE_HOURS } from "@/lib/config";
import { formatUsd, grantAmountProblem } from "@/lib/money";
import { TrustNote } from "./trust-note";

const PRESETS = [500, 1000, 2500];

export function PledgeForm({ wishId, remainingCents, demo = false }: { wishId: string; remainingCents: number; demo?: boolean }) {
  const [state, formAction, pending] = useActionState<GiftActionState, FormData>(pledgeGiftAction, null);
  const [amountCents, setAmountCents] = useState(remainingCents);
  const [custom, setCustom] = useState("");
  const [message, setMessage] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  // Same rule as the database: a gift must leave nothing or at least the minimum behind.
  const problem = grantAmountProblem(amountCents, remainingCents);
  const valid = problem === null;
  const presets = PRESETS.filter((p) => grantAmountProblem(p, remainingCents) === null && p < remainingCents);
  const customHint = custom && !valid ? problem : null;
  const error = localError ?? (state && !state.ok ? state.message : null);

  function pick(cents: number) {
    setAmountCents(cents);
    setCustom("");
    setLocalError(null);
  }

  function onCustom(value: string) {
    const clean = value.replace(/[^0-9.]/g, "");
    setCustom(clean);
    setLocalError(null);
    const dollars = Number.parseFloat(clean);
    setAmountCents(Number.isFinite(dollars) ? Math.round(dollars * 100) : 0);
  }

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    if (!valid) {
      e.preventDefault();
      setLocalError(problem);
    }
  }

  return (
    <form action={formAction} onSubmit={onSubmit} className="space-y-5">
      <input type="hidden" name="wishId" value={wishId} />
      <input type="hidden" name="amountCents" value={valid ? amountCents : ""} />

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
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-display text-lg font-bold" aria-hidden="true">
            $
          </span>
          <input
            id="custom-amount"
            inputMode="decimal"
            autoComplete="off"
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
          name="message"
          maxLength={280}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Cheering you on!"
          className="min-h-20"
        />
      </div>

      <div>
        <label className="flex cursor-pointer items-center gap-3 font-semibold">
          <input
            type="checkbox"
            name="anonymous"
            checked={anonymous}
            onChange={(e) => setAnonymous(e.target.checked)}
            aria-describedby="anonymous-note"
            className="size-5 accent-[var(--color-bubblegum)]"
          />
          Give anonymously
        </label>
        <p id="anonymous-note" className="mt-1 pl-8 text-xs font-semibold text-ink-soft">
          Your name is hidden on Wishpop. The wisher may still see it in their PayPal, bank or wallet when your money arrives.
        </p>
      </div>

      <ol className="space-y-1.5 rounded-2xl border-3 border-ink bg-cream p-4 text-sm font-semibold">
        <Step n={1}>Make a promise. We hold your share of the wish for {PLEDGE_HOURS} hours.</Step>
        <Step n={2}>See the wisher&apos;s payment details and send it straight to them.</Step>
        <Step n={3}>Tap &ldquo;Mark as sent&rdquo;. The wisher taps &ldquo;Received&rdquo; when it arrives.</Step>
      </ol>

      <TrustNote />

      <FormError>{error}</FormError>

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Saving your promise..." : valid ? `🎈 I promise ${formatUsd(amountCents)}` : "🎈 Promise to grant"}
      </Button>
      <p className="text-center text-xs font-semibold text-ink-soft">
        {demo ? "Gifts are switched off in demo mode." : "No fees from Wishpop. Your payment app may charge its own."}
      </p>
    </form>
  );
}

function Step({ n, children }: { n: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-2">
      <span className="grid size-5 shrink-0 place-items-center rounded-full border-2 border-ink bg-sunny text-[11px] font-extrabold" aria-hidden="true">
        {n}
      </span>
      <span>{children}</span>
    </li>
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
