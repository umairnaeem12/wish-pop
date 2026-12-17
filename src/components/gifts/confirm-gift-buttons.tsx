"use client";

import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";
import { popConfetti } from "@/components/confetti";
import { confirmGiftAction, declinePledgeAction, type ConfirmGiftState, type ReleaseGiftState } from "@/app/dashboard/actions";

function Submit({ value, children, variant, armed }: { value: "yes" | "no"; children: string; variant: "mint" | "white"; armed?: boolean }) {
  const { pending, data } = useFormStatus();
  const mine = data?.get("received") === value;
  return (
    <Button
      type="submit"
      name="received"
      value={value}
      size="sm"
      variant={armed ? "ink" : variant}
      disabled={pending}
      className="flex-1 sm:flex-none"
    >
      {pending && mine ? "Saving..." : children}
    </Button>
  );
}

// "Not received" asks for a second tap, since it alerts the granter and the admins.
export function ConfirmGiftButtons({ grantId, canDecline }: { grantId: string; canDecline: boolean }) {
  const [armed, setArmed] = useState(false);
  const [state, formAction] = useActionState<ConfirmGiftState, FormData>(async (prev, fd) => {
    const result = await confirmGiftAction(prev, fd);
    if (result?.ok && fd.get("received") === "yes") popConfetti();
    return result;
  }, null);

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        const submitter = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        if (submitter?.value === "no" && !armed) {
          e.preventDefault();
          setArmed(true);
          return;
        }
        setArmed(false);
      }}
      className="space-y-2"
    >
      <input type="hidden" name="grantId" value={grantId} />
      <div className="flex flex-wrap gap-2">
        <Submit value="yes" variant="mint">
          ✅ Received
        </Submit>
        {canDecline ? (
          <Submit value="no" variant="white" armed={armed}>
            {armed ? "Tap again: not received" : "🔎 Not received"}
          </Submit>
        ) : null}
      </div>
      {state ? (
        <p role={state.ok ? "status" : "alert"} className={`text-sm font-bold ${state.ok ? "" : "text-cherry"}`}>
          {state.message}
        </p>
      ) : null}
    </form>
  );
}

// Two taps, like "Not received", since it tells the granter not to send the money.
export function ReleasePledgeButton({ grantId }: { grantId: string }) {
  const [armed, setArmed] = useState(false);
  const [state, formAction, pending] = useActionState<ReleaseGiftState, FormData>(declinePledgeAction, null);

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
      className="space-y-2"
    >
      <input type="hidden" name="grantId" value={grantId} />
      <Button type="submit" size="sm" variant={armed ? "ink" : "white"} disabled={pending} className="w-full sm:w-auto">
        {pending ? "Releasing..." : armed ? "Tap again to release" : "Release promise"}
      </Button>
      {state ? (
        <p role={state.ok ? "status" : "alert"} className={`text-sm font-bold ${state.ok ? "" : "text-cherry"}`}>
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
