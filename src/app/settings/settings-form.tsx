"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { FormError, Input, Label, Textarea } from "@/components/ui/field";
import { updateSettings, type SettingsState } from "./actions";
import { CountryPicker } from "@/components/ui/country-picker";

export function SettingsForm({
  displayName,
  country,
  bio,
  next,
}: {
  displayName: string;
  country: string | null;
  bio: string | null;
  next: string | null;
}) {
  const [state, action, pending] = useActionState<SettingsState, FormData>(updateSettings, null);
  const [picked, setPicked] = useState(country ?? "");

  return (
    <form action={action} className="space-y-5">
      <div>
        <Label htmlFor="display_name" hint="Shown on your wishes">
          Your name
        </Label>
        <Input id="display_name" name="display_name" required maxLength={60} defaultValue={displayName} />
      </div>

      <div>
        <Label htmlFor="country" hint="Shown on wishes you post">
          Country
        </Label>
        <CountryPicker id="country" name="country" required value={picked} onChange={setPicked} />
      </div>

      <div>
        <Label htmlFor="bio" hint="Optional, 280 max">
          A little about you
        </Label>
        <Textarea id="bio" name="bio" maxLength={280} defaultValue={bio ?? ""} className="min-h-24" placeholder="Teacher, mum of two, terrible at karaoke." />
      </div>

      {state && !state.ok ? <FormError>{state.message}</FormError> : null}
      {state?.ok ? (
        <p role="status" className="rounded-2xl border-3 border-ink bg-mint/40 px-4 py-3 text-sm font-bold">
          {state.message}{" "}
          {next ? (
            <Link href={next} className="underline">
              Continue
            </Link>
          ) : null}
        </p>
      ) : null}

      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Saving..." : "Save changes"}
      </Button>
    </form>
  );
}
