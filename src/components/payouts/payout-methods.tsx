"use client";

import clsx from "clsx";
import { AnimatePresence, motion } from "motion/react";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { FormError, Input, Label, Textarea } from "@/components/ui/field";
import { deletePayoutMethod, savePayoutMethod, type PayoutActionState } from "@/app/payouts/actions";
import { MAX_PAYOUT_METHODS, PAYOUT_KINDS, countryName, payoutKindOf, payoutKindsFor, type PayoutKind, type PayoutKindEntry } from "@/lib/config";
import type { PayoutMethod } from "@/lib/types";

type Method = Pick<PayoutMethod, "id" | "kind" | "label" | "details">;

export function PayoutMethods({ methods, country }: { methods: Method[]; country: string | null }) {
  const [adding, setAdding] = useState(methods.length === 0);
  const [editing, setEditing] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const full = methods.length >= MAX_PAYOUT_METHODS;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-bold">Your payment details</h2>
        <span className="rounded-full border-3 border-ink bg-sunny px-3 py-0.5 font-display text-sm font-bold shadow-pop-sm" data-testid="payout-count">
          {methods.length} of {MAX_PAYOUT_METHODS}
        </span>
      </div>

      {flash ? (
        <p role="status" className="rounded-2xl border-3 border-ink bg-mint/50 px-4 py-3 text-sm font-bold">
          ✅ {flash}
        </p>
      ) : null}

      {methods.length === 0 && !adding ? (
        <p className="rounded-[1.5rem] border-3 border-dashed border-ink/40 p-6 text-center font-semibold text-ink-soft">
          No payment methods yet. Add one so granters know where to send gifts.
        </p>
      ) : null}

      <ul className="space-y-4">
        <AnimatePresence initial={false}>
          {methods.map((m) => (
            <motion.li
              key={m.id}
              layout
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 380, damping: 28 }}
              className="sticker p-5"
            >
              {editing === m.id ? (
                <MethodForm
                  method={m}
                  country={country}
                  onCancel={() => setEditing(null)}
                  onSaved={(msg) => {
                    setEditing(null);
                    setFlash(msg);
                  }}
                />
              ) : (
                <MethodRow method={m} onEdit={() => setEditing(m.id)} onRemoved={setFlash} />
              )}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      {adding && !full ? (
        <div className="sticker bg-cream p-5 sm:p-6">
          <h3 className="mb-4 text-xl font-bold">Add a payment method</h3>
          <MethodForm
            country={country}
            onCancel={methods.length > 0 ? () => setAdding(false) : undefined}
            onSaved={(msg) => {
              setAdding(false);
              setFlash(msg);
            }}
          />
        </div>
      ) : full ? (
        <p className="text-center text-sm font-semibold text-ink-soft">
          You have {MAX_PAYOUT_METHODS} payment methods, the most you can keep. Remove one to add another.
        </p>
      ) : (
        <Button
          type="button"
          size="lg"
          variant="sunny"
          className="w-full sm:w-auto"
          onClick={() => {
            setFlash(null);
            setAdding(true);
          }}
        >
          ➕ Add a payment method
        </Button>
      )}
    </div>
  );
}

function MethodRow({ method, onEdit, onRemoved }: { method: Method; onEdit: () => void; onRemoved: (msg: string) => void }) {
  const kind = payoutKindOf(method.kind);
  const [confirming, setConfirming] = useState(false);
  const [state, formAction, pending] = useActionState<PayoutActionState, FormData>(async (prev, fd) => {
    const result = await deletePayoutMethod(prev, fd);
    if (result?.ok) onRemoved(`${method.label} removed.`);
    return result;
  }, null);

  return (
    <div>
      <div className="flex items-start gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl border-3 border-ink bg-sunny text-2xl" aria-hidden="true">
          {kind.emoji}
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-bold leading-tight">{method.label}</p>
          <p className="text-xs font-extrabold uppercase tracking-wide text-ink-soft">{kind.label}</p>
          <p className="mt-2 whitespace-pre-wrap break-words rounded-xl border-2 border-dashed border-ink/30 bg-cream px-3 py-2 font-mono text-sm">
            {method.details}
          </p>
        </div>
      </div>

      {confirming ? (
        <form action={formAction} className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border-2 border-ink bg-cherry/15 p-3">
          <input type="hidden" name="id" value={method.id} />
          <p className="w-full text-sm font-bold">Remove {method.label}? Granters will no longer see it.</p>
          <Button type="submit" size="sm" variant="ink" disabled={pending}>
            {pending ? "Removing..." : "Yes, remove it"}
          </Button>
          <Button type="button" size="sm" variant="white" onClick={() => setConfirming(false)} disabled={pending}>
            Keep it
          </Button>
          {state && !state.ok ? (
            <p role="alert" className="w-full text-sm font-bold text-cherry">
              {state.message}
            </p>
          ) : null}
        </form>
      ) : (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="white" onClick={onEdit} aria-label={`Edit ${method.label}`}>
            ✏️ Edit
          </Button>
          <Button type="button" size="sm" variant="white" onClick={() => setConfirming(true)} aria-label={`Delete ${method.label}`}>
            🗑️ Delete
          </Button>
        </div>
      )}
    </div>
  );
}

function MethodForm({
  method,
  country,
  onCancel,
  onSaved,
}: {
  method?: Method;
  country: string | null;
  onCancel?: () => void;
  onSaved: (msg: string) => void;
}) {
  const [kind, setKind] = useState<PayoutKind>(method?.kind ?? "paypal");
  const [label, setLabel] = useState(method?.label ?? payoutKindOf(method?.kind ?? "paypal").label);
  const [details, setDetails] = useState(method?.details ?? "");
  const [state, formAction, pending] = useActionState<PayoutActionState, FormData>(async (prev, fd) => {
    const result = await savePayoutMethod(prev, fd);
    if (result?.ok) onSaved(result.message);
    return result;
  }, null);
  const prefix = method?.id ?? "new";
  const hint = payoutKindOf(kind).hint;
  const groups = payoutKindsFor(country);
  const shortList = [...groups.local, ...groups.worldwide];
  // A saved method outside the short list opens with everything showing, so its pick is visible.
  const [showAll, setShowAll] = useState(!shortList.some((k) => k.id === kind));
  const place = countryName(country);

  function pickKind(next: PayoutKind) {
    // Keep a custom name, but follow the picker while the name is still a default one.
    if (!label.trim() || PAYOUT_KINDS.some((k) => k.label === label.trim())) setLabel(payoutKindOf(next).label);
    setKind(next);
  }

  return (
    <form action={formAction} className="space-y-5">
      {method ? <input type="hidden" name="id" value={method.id} /> : null}
      <fieldset>
        <legend className="mb-2 font-display text-base font-semibold">How can people pay you?</legend>
        <div className="space-y-4">
          {groups.local.length > 0 ? (
            <KindGroup title={`Popular in ${place}`} kinds={groups.local} picked={kind} onPick={pickKind} />
          ) : null}
          <KindGroup title={groups.local.length > 0 ? "Works almost anywhere" : null} kinds={groups.worldwide} picked={kind} onPick={pickKind} />
          {showAll
            ? groups.rest.map((r) => <KindGroup key={r.id} title={r.label} kinds={r.kinds} picked={kind} onPick={pickKind} />)
            : null}
        </div>
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          aria-expanded={showAll}
          className="mt-3 font-display text-sm font-bold underline underline-offset-4 hover:text-ink-soft"
        >
          {showAll ? "Show fewer payment methods" : "Show all payment methods"}
        </button>
        {!country ? (
          <p className="mt-2 text-xs font-semibold text-ink-soft">
            Add your country in Settings to see the methods popular where you live first.
          </p>
        ) : null}
      </fieldset>

      <div>
        <Label htmlFor={`label-${prefix}`} hint={`${label.length}/40`}>
          Name it
        </Label>
        <Input id={`label-${prefix}`} name="label" maxLength={40} value={label} onChange={(e) => setLabel(e.target.value)} placeholder={payoutKindOf(kind).label} />
      </div>

      <div>
        <Label htmlFor={`details-${prefix}`} hint={`${details.length}/500`}>
          Details a granter needs
        </Label>
        <Textarea
          id={`details-${prefix}`}
          name="details"
          required
          minLength={3}
          maxLength={500}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder={hint}
          className="min-h-28"
        />
        <p className="mt-2 text-xs font-semibold text-ink-soft">🔒 Private. Only shown to someone who has promised money to one of your wishes.</p>
      </div>

      <FormError>{state && !state.ok ? state.message : null}</FormError>

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button type="submit" size="lg" disabled={pending}>
          {pending ? "Saving..." : method ? "Save changes" : "💸 Add it"}
        </Button>
        {onCancel ? (
          <Button type="button" size="lg" variant="white" onClick={onCancel} disabled={pending}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}

function KindGroup({
  title,
  kinds,
  picked,
  onPick,
}: {
  title: string | null;
  kinds: readonly PayoutKindEntry[];
  picked: PayoutKind;
  onPick: (next: PayoutKind) => void;
}) {
  return (
    <div>
      {title ? <p className="mb-2 text-xs font-extrabold uppercase tracking-wide text-ink-soft">{title}</p> : null}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {kinds.map((k) => (
          <label
            key={k.id}
            className={clsx(
              "flex min-h-12 cursor-pointer items-center gap-2 rounded-2xl border-3 border-ink px-3 py-2 font-display text-sm font-bold leading-tight transition",
              "has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-sunny/70",
              picked === k.id ? "-translate-y-0.5 bg-sunny shadow-pop" : "bg-paper shadow-pop-sm hover:bg-sunny/40",
            )}
          >
            <input type="radio" name="kind" value={k.id} checked={picked === k.id} onChange={() => onPick(k.id)} className="sr-only" />
            <span className="text-xl leading-none" aria-hidden="true">
              {k.emoji}
            </span>
            <span className="min-w-0 break-words">{k.label}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
