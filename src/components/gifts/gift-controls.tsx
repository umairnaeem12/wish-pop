"use client";

import { useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { FormError, Input, Label } from "@/components/ui/field";
import { cancelGiftAction, markGiftSentAction, type GiftActionState } from "@/app/wish/[id]/gift-actions";

export function MarkSentForm({
  grantId,
  wishId,
  lapsed = false,
  compact = false,
}: {
  grantId: string;
  wishId: string;
  lapsed?: boolean;
  compact?: boolean;
}) {
  const [state, formAction, pending] = useActionState<GiftActionState, FormData>(markGiftSentAction, null);
  const [reference, setReference] = useState("");
  const fieldId = `reference-${grantId}`;

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="grantId" value={grantId} />
      <input type="hidden" name="wishId" value={wishId} />
      <div>
        <Label htmlFor={fieldId} hint="Optional">
          Payment reference
        </Label>
        <Input
          id={fieldId}
          name="reference"
          maxLength={120}
          autoComplete="off"
          value={reference}
          onChange={(e) => setReference(e.target.value)}
          placeholder="Transaction id or note, so they can spot it"
        />
      </div>
      <FormError>{state && !state.ok ? state.message : null}</FormError>
      <Button type="submit" variant="mint" size={compact ? "md" : "lg"} className="w-full" disabled={pending}>
        {pending ? "Telling the wisher..." : lapsed ? "✅ Mark as sent anyway" : "✅ Mark as sent"}
      </Button>
    </form>
  );
}

// Asks for a second tap instead of a browser dialog, like the admin buttons.
export function CancelGiftButton({ grantId, wishId, label = "Cancel my promise" }: { grantId: string; wishId: string; label?: string }) {
  const [state, formAction, pending] = useActionState<GiftActionState, FormData>(cancelGiftAction, null);
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!armed) {
          e.preventDefault();
          setArmed(true);
          return;
        }
        setArmed(false);
      }}
      className="text-center"
    >
      <input type="hidden" name="grantId" value={grantId} />
      <input type="hidden" name="wishId" value={wishId} />
      <button
        type="submit"
        disabled={pending}
        className={
          armed
            ? "rounded-full border-2 border-ink bg-cherry px-4 py-1.5 text-sm font-extrabold text-paper shadow-pop-sm"
            : "text-sm font-bold text-ink-soft underline underline-offset-4 hover:text-cherry"
        }
      >
        {pending ? "Cancelling..." : armed ? "Tap again to cancel it" : label}
      </button>
      {state && !state.ok ? (
        <p role="alert" className="mt-2 text-sm font-bold text-cherry">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
