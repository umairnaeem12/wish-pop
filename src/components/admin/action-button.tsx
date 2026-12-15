"use client";

import clsx from "clsx";
import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import type { AdminActionResult } from "@/app/admin/actions";

type Tone = "mint" | "sunny" | "cherry" | "white";
type AdminAction = (prev: AdminActionResult, formData: FormData) => Promise<AdminActionResult>;

const tones: Record<Tone, string> = {
  mint: "bg-mint",
  sunny: "bg-sunny",
  cherry: "bg-cherry text-paper",
  white: "bg-paper",
};

function Submit({ label, tone, armed }: { label: string; tone: Tone; armed: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={clsx(
        "whitespace-nowrap rounded-full border-2 border-ink px-3 py-1 text-xs font-extrabold shadow-pop-sm transition active:translate-y-0.5 active:shadow-none disabled:opacity-60",
        armed ? "animate-wiggle bg-cherry text-paper" : tones[tone],
      )}
    >
      {pending ? "Working..." : armed ? "Tap again to confirm" : label}
    </button>
  );
}

function Result({ state }: { state: AdminActionResult }) {
  if (!state) return null;
  return (
    <p role={state.ok ? "status" : "alert"} className={clsx("mt-1 max-w-56 text-xs font-bold", state.ok ? "text-ink" : "text-cherry")}>
      {state.ok ? "✅ " : "⚠️ "}
      {state.message}
    </p>
  );
}

// Destructive actions ask for a second tap instead of a browser dialog.
export function ActionButton({
  action,
  fields,
  label,
  tone = "white",
  confirm = false,
}: {
  action: AdminAction;
  fields: Record<string, string>;
  label: string;
  tone?: Tone;
  confirm?: boolean;
}) {
  const [state, formAction] = useActionState(action, null);
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3000);
    return () => clearTimeout(t);
  }, [armed]);

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (confirm && !armed) {
          e.preventDefault();
          setArmed(true);
          return;
        }
        setArmed(false);
      }}
    >
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <Submit label={label} tone={tone} armed={armed} />
      <Result state={state} />
    </form>
  );
}

export function CreditForm({ action, userId }: { action: AdminAction; userId: string }) {
  const [state, formAction] = useActionState(action, null);
  return (
    <form action={formAction}>
      <div className="flex items-center gap-1.5">
        <input type="hidden" name="id" value={userId} />
        <label className="sr-only" htmlFor={`delta-${userId}`}>
          Credits to add or remove
        </label>
        <input
          id={`delta-${userId}`}
          name="delta"
          type="number"
          required
          min={-1000}
          max={1000}
          step={1}
          defaultValue={1}
          className="h-8 w-16 rounded-full border-2 border-ink bg-paper px-2 text-center text-sm font-bold"
        />
        <Submit label="± credits" tone="sunny" armed={false} />
      </div>
      <Result state={state} />
    </form>
  );
}
