"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Flag } from "lucide-react";
import { Modal } from "@/components/modal";
import { Button } from "@/components/ui/button";
import { FormError, Label, Textarea } from "@/components/ui/field";
import { reportWishAction, type ActionState } from "@/app/wish/[id]/actions";

const REASONS = [
  { value: "scam", label: "Looks like a scam" },
  { value: "inappropriate", label: "Inappropriate content" },
  { value: "duplicate", label: "Duplicate wish" },
  { value: "already_fulfilled", label: "Already fulfilled elsewhere" },
  { value: "other", label: "Something else" },
];

export function ReportButton({ wishId, signedIn }: { wishId: string; signedIn: boolean }) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState<ActionState, FormData>(reportWishAction, null);
  const trigger = "inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft underline-offset-4 hover:text-cherry hover:underline";

  if (!signedIn) {
    return (
      <Link href={`/login?next=${encodeURIComponent(`/wish/${wishId}`)}`} className={trigger}>
        <Flag size={14} strokeWidth={3} aria-hidden="true" /> Log in to report
      </Link>
    );
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={trigger}>
        <Flag size={14} strokeWidth={3} aria-hidden="true" /> Report this wish
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Report this wish">
        {state?.ok ? (
          <div className="space-y-4 p-6 text-center">
            <p className="text-4xl" aria-hidden="true">🛡️</p>
            <p className="font-semibold">{state.message}</p>
            <Button type="button" variant="sunny" onClick={() => setOpen(false)}>
              Close
            </Button>
          </div>
        ) : (
          <form action={formAction} className="space-y-5 p-6">
            <input type="hidden" name="wishId" value={wishId} />
            <fieldset>
              <legend className="mb-2 font-display text-base font-semibold">What&apos;s wrong?</legend>
              <div className="space-y-2">
                {REASONS.map((r, i) => (
                  <label key={r.value} className="flex cursor-pointer items-center gap-3 rounded-2xl border-3 border-ink bg-paper px-4 py-2.5 font-semibold has-[:checked]:bg-sunny">
                    <input type="radio" name="reason" value={r.value} defaultChecked={i === 0} className="size-4 accent-[var(--color-ink)]" />
                    {r.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <div>
              <Label htmlFor="report-details" hint="Optional">
                Anything else we should know?
              </Label>
              <Textarea id="report-details" name="details" maxLength={500} className="min-h-24" />
            </div>
            <FormError>{state && !state.ok ? state.message : null}</FormError>
            <p className="text-xs text-ink-soft">Three reports hide a wish until our team reviews it.</p>
            <Button type="submit" variant="pink" className="w-full" disabled={pending}>
              {pending ? "Sending..." : "Send report"}
            </Button>
          </form>
        )}
      </Modal>
    </>
  );
}
