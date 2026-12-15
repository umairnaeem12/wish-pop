"use client";

import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { Button } from "@/components/ui/button";
import { FormError, Label } from "@/components/ui/field";
import { PasswordInput } from "@/components/ui/password-input";

const MIN = 8;

export function PasswordForm({ highlight }: { highlight: boolean }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaved(false);
    if (password.length < MIN) return setError(`Use at least ${MIN} characters.`);
    if (password !== confirm) return setError("The two passwords don't match.");
    setError("");
    setBusy(true);
    const { error: updateError } = await createClient().auth.updateUser({ password });
    setBusy(false);
    if (updateError) {
      setError(
        updateError.message.toLowerCase().includes("different")
          ? "That's your current password. Pick a new one."
          : updateError.message.toLowerCase().includes("weak")
            ? "That password is too easy to guess. Try a longer one."
            : "We couldn't save your password. Please try again.",
      );
      return;
    }
    setPassword("");
    setConfirm("");
    setSaved(true);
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
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
      </div>
      <FormError>{error}</FormError>
      {saved ? (
        <p role="status" className="rounded-2xl border-3 border-ink bg-mint px-4 py-3 font-semibold">
          ✅ Password saved. You can use it next time you log in.
        </p>
      ) : null}
      <Button type="submit" variant="sky" disabled={busy}>
        {busy ? "Saving..." : "Save password"}
      </Button>
    </form>
  );
}
