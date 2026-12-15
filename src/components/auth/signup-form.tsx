"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { createClient } from "@/lib/supabase/browser";
import { canReceivePayouts, countryName } from "@/lib/config";
import { Button } from "@/components/ui/button";
import { FormError, Input, Label } from "@/components/ui/field";
import { CheckEmail } from "./check-email";
import { GoogleButton, OrDivider } from "./google-button";
import { CountryPicker } from "@/components/ui/country-picker";
import { PasswordInput } from "@/components/ui/password-input";

export function SignupForm({ next, google = false }: { next: string; google?: boolean }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [country, setCountry] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!country) {
      setError("Please pick your country.");
      return;
    }
    setBusy(true);
    const { data, error } = await createClient().auth.signUp({
      email,
      password,
      options: {
        data: { display_name: name.trim(), country },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    setBusy(false);
    if (error) {
      setError(
        error.message.toLowerCase().includes("registered")
          ? "That email already has an account. Try logging in instead."
          : error.message,
      );
      return;
    }
    // When email confirmation is off Supabase returns a session straight away.
    if (data.session) {
      router.replace(next);
      router.refresh();
      return;
    }
    setSent(true);
  }

  if (sent) return <CheckEmail email={email} what="a confirmation link" />;

  const supported = country ? canReceivePayouts(country) : true;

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
          <Label htmlFor="name" hint="Shown on your wishes">
            Your name
          </Label>
          <Input id="name" autoComplete="given-name" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Sam" />
        </div>
        <div>
          <Label htmlFor="email">Email</Label>
          <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
        </div>
        <div>
          <Label htmlFor="password" hint="8+ characters">
            Password
          </Label>
          <PasswordInput
            id="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <div>
          <Label htmlFor="country">Country</Label>
          <CountryPicker id="country" required value={country} onChange={setCountry} />
          {!supported ? (
            <p className="mt-2 rounded-2xl border-2 border-ink bg-sky/20 px-3 py-2 text-sm font-semibold">
              🌍 Posting wishes is not open in {countryName(country)} yet, but you can join and grant wishes today. We will let you know when posting opens there.
            </p>
          ) : null}
        </div>
        <FormError>{error}</FormError>
        <Button type="submit" className="w-full" size="lg" disabled={busy}>
          {busy ? "Making your account..." : "Create my account 🎉"}
        </Button>
        <p className="text-center text-xs text-ink-soft">
          Your first wish is free. By signing up you agree to our{" "}
          <Link href="/terms" className="underline">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="underline">
            Privacy Policy
          </Link>
          .
        </p>
      </form>
      <p className="mt-6 text-center text-ink-soft">
        Already have an account?{" "}
        <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-bold text-ink underline decoration-2 underline-offset-4">
          Log in
        </Link>
      </p>
    </div>
  );
}
