"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { isAuthRetryableFetchError, type AuthError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/browser";
import { Button } from "@/components/ui/button";
import { FormError, Input, Label } from "@/components/ui/field";
import { CheckEmail } from "./check-email";
import { GoogleButton, OrDivider } from "./google-button";
import { PasswordInput } from "@/components/ui/password-input";

function resetProblem(error: AuthError | null) {
  if (!error) return "";
  if (error.status === 429 || error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit") {
    return "Too many reset emails in a row. Please wait a minute, then try again.";
  }
  if (isAuthRetryableFetchError(error)) return "We couldn't reach the server. Check your connection and try again.";
  return "";
}

export function LoginForm({ next, initialError, google = false }: { next: string; initialError?: string; google?: boolean }) {
  const router = useRouter();
  // /login?mode=reset opens straight on the reset form, as linked from the password-changed email.
  const startInReset = useSearchParams().get("mode") === "reset";
  const [mode, setMode] = useState<"password" | "magic" | "reset">(startInReset ? "reset" : "password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(initialError ?? "");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    const supabase = createClient();

    if (mode === "password") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        setBusy(false);
        setError(
          error.message.toLowerCase().includes("confirm")
            ? "Please confirm your email first. Check your inbox for the link."
            : "That email and password do not match. Try again or use a magic link.",
        );
        return;
      }
      router.replace(next);
      router.refresh();
      return;
    }

    if (mode === "reset") {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        // The link signs them in, then lands on Settings to pick a new password.
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent("/settings?reset=1")}`,
      });
      setBusy(false);
      // Any other error still shows the sent screen, so the page never reveals who has an account.
      const problem = resetProblem(error);
      if (problem) {
        setError(problem);
        return;
      }
      setSent(true);
      return;
    }

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        shouldCreateUser: false,
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    setBusy(false);
    if (error) {
      setError("We could not send a link to that email. Is it the one you signed up with?");
      return;
    }
    setSent(true);
  }

  if (sent) return <CheckEmail email={email} what={mode === "reset" ? "a link to reset your password" : "a magic sign-in link"} />;

  return (
    <div>
      {google ? (
        <>
          <GoogleButton next={next} onError={setError} />
          <OrDivider />
        </>
      ) : null}
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        </div>
        {mode === "password" ? (
          <div>
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <label htmlFor="password" className="font-display text-base font-semibold">
                Password
              </label>
              <button
                type="button"
                onClick={() => {
                  setMode("reset");
                  setError("");
                }}
                className="text-sm font-bold underline decoration-2 underline-offset-4 hover:text-bubblegum-deep"
              >
                Forgot password?
              </button>
            </div>
            <PasswordInput
              id="password"
              autoComplete="current-password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        ) : null}
        {mode === "reset" ? (
          <p className="rounded-2xl border-3 border-ink bg-cloud px-4 py-3 text-sm font-semibold">
            We&apos;ll email you a link that signs you in and takes you to Settings, where you can pick a new password.
          </p>
        ) : null}
        <FormError>{error}</FormError>
        <Button type="submit" className="w-full" size="lg" disabled={busy}>
          {busy ? "One sec..." : mode === "password" ? "Log in 🎈" : mode === "reset" ? "Email me a reset link 🔑" : "Email me a magic link ✨"}
        </Button>
      </form>
      <button
        type="button"
        onClick={() => {
          setMode(mode === "password" ? "magic" : "password");
          setError("");
        }}
        className="mt-4 w-full text-center text-sm font-bold underline decoration-2 underline-offset-4 hover:text-bubblegum-deep"
      >
        {mode === "password" ? "Log in with a magic link instead" : "Use my password instead"}
      </button>
      <p className="mt-6 text-center text-ink-soft">
        New here?{" "}
        <Link href={`/signup?next=${encodeURIComponent(next)}`} className="font-bold text-ink underline decoration-2 underline-offset-4">
          Create a free account
        </Link>
      </p>
    </div>
  );
}
