"use client";

import clsx from "clsx";
import { useActionState, useOptimistic } from "react";
import { FormError } from "@/components/ui/field";
import { updateGiftEmails, type GiftEmailsState } from "./email-actions";

export function GiftEmailsSwitch({ enabled }: { enabled: boolean }) {
  const [state, action, pending] = useActionState<GiftEmailsState, FormData>(updateGiftEmails, null);
  const saved = state?.enabled ?? enabled;
  const [on, setOn] = useOptimistic(saved);

  return (
    <form
      action={(formData) => {
        setOn(formData.get("enabled") === "true");
        action(formData);
      }}
      className="space-y-4"
    >
      <input type="hidden" name="enabled" value={String(!on)} />
      <div className="flex items-center justify-between gap-4">
        <div>
          <p id="gift-emails-label" className="font-display text-lg font-semibold">
            Gift emails
          </p>
          <p id="gift-emails-hint" className="text-sm text-ink-soft">
            Promises, gifts on their way, arrivals and anything that needs your attention.
          </p>
        </div>
        <button
          type="submit"
          role="switch"
          aria-checked={on}
          aria-labelledby="gift-emails-label"
          aria-describedby="gift-emails-hint"
          aria-busy={pending}
          disabled={pending}
          className={clsx(
            "relative inline-flex h-9 w-16 shrink-0 items-center rounded-full border-3 border-ink shadow-pop-sm transition-colors",
            "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-sunny/70 disabled:opacity-70",
            on ? "bg-mint" : "bg-paper",
          )}
        >
          <span
            aria-hidden="true"
            className={clsx(
              "inline-block size-6 rounded-full border-3 border-ink bg-bubblegum transition-transform",
              on ? "translate-x-7" : "translate-x-1",
            )}
          />
        </button>
      </div>
      {state && !state.ok ? <FormError>{state.message}</FormError> : null}
      {state?.ok ? (
        <p role="status" className="rounded-2xl border-3 border-ink bg-mint/40 px-4 py-3 text-sm font-bold">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
