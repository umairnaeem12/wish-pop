"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { FormError, Label } from "@/components/ui/field";
import { PasswordInput } from "@/components/ui/password-input";
import { changePassword, type PasswordState } from "./password-actions";

const MIN = 8;

export function PasswordForm({ highlight }: { highlight: boolean }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [state, action, busy] = useActionState<PasswordState, FormData>(async (prev, formData) => {
    const result = await changePassword(prev, formData);
    if (result?.ok) {
      setPassword("");
      setConfirm("");
    }
    return result;
  }, null);
  const error = state && !state.ok && !busy ? state.message : "";
  const saved = Boolean(state?.ok) && !busy;

  // Submitting by hand keeps React from resetting the controlled fields after the action.
  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(() => action(formData));
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      {highlight ? (
        <p className="rounded-2xl border-3 border-ink bg-sunny px-4 py-3 font-semibold">
          🔑 You&apos;re signed in with your link. Pick a new password below.
        </p>
      ) : null}
      <div>
        <Label htmlFor="new-password" hint={`At least ${MIN} characters`}>
          New password
        </Label>
        <PasswordInput
          id="new-password"
          name="password"
          autoComplete="new-password"
          required
          minLength={MIN}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <div>
        <Label htmlFor="confirm-password">Type it again</Label>
        <PasswordInput
          id="confirm-password"
          name="confirm"
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
      </div>
      <FormError>{error}</FormError>
      {saved ? (
        <p role="status" className="rounded-2xl border-3 border-ink bg-mint px-4 py-3 font-semibold">
          ✅ {state?.message}
        </p>
      ) : null}
      <Button type="submit" variant="sky" disabled={busy}>
        {busy ? "Saving..." : "Save password"}
      </Button>
    </form>
  );
}
