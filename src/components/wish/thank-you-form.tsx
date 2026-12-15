"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { FormError, Label, Textarea } from "@/components/ui/field";
import { ConfettiOnMount } from "@/components/confetti";
import { thankYouAction, type ActionState } from "@/app/wish/[id]/actions";

export function ThankYouForm({ wishId }: { wishId: string }) {
  const [state, formAction, pending] = useActionState<ActionState, FormData>(thankYouAction, null);

  if (state?.ok) {
    return (
      <p className="rounded-2xl border-3 border-ink bg-mint px-4 py-3 font-semibold">
        <ConfettiOnMount />
        {state.message}
      </p>
    );
  }

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="wishId" value={wishId} />
      <Label htmlFor="thank-you-note" hint="+1 free credit">
        Say thank you to your granters
      </Label>
      <Textarea id="thank-you-note" name="note" required minLength={10} maxLength={1000} placeholder="Tell them how their gift helped..." className="min-h-28" />
      <FormError>{state && !state.ok ? state.message : null}</FormError>
      <Button type="submit" variant="mint" className="w-full" disabled={pending}>
        {pending ? "Posting..." : "💌 Post my thank-you"}
      </Button>
    </form>
  );
}
