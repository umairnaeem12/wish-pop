import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Poppy } from "@/components/poppy";
import { confirmEmailLink } from "./actions";
import { ContinueButton } from "./continue-button";
import { isConfirmType } from "./types";

export const metadata: Metadata = { title: "Continue", robots: { index: false } };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const one = (value: string | string[] | undefined) => (typeof value === "string" ? value : "");

// Links in the Supabase emails land here. Opening the page changes nothing, so mail scanners
// that open every link cannot use up the one-time token before the person taps Continue.
export default async function ConfirmPage({ searchParams }: Props) {
  const params = await searchParams;
  const tokenHash = one(params.token_hash);
  const type = one(params.type);
  if (!tokenHash || !isConfirmType(type)) redirect("/login?error=link_expired");
  const reset = type === "recovery";

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-16 text-center sm:py-20">
      <Poppy size={130} mood="wink" />
      <div className="sticker mt-8 w-full p-6 sm:p-8">
        <h1 className="text-4xl font-bold">{reset ? "Reset your password" : "Almost there!"}</h1>
        <p className="mt-4 text-lg text-ink-soft">
          {reset ? "Tap Continue to sign in and choose a new password." : "Tap Continue to finish signing in to Wishpop."}
        </p>
        <form action={confirmEmailLink} className="mt-8">
          <input type="hidden" name="token_hash" value={tokenHash} />
          <input type="hidden" name="type" value={type} />
          <input type="hidden" name="next" value={one(params.next)} />
          <ContinueButton label={reset ? "Continue to reset" : "Continue"} />
        </form>
        <p className="mt-6 text-sm text-ink-soft">Each link works once. This tap makes sure it is you using it.</p>
      </div>
    </div>
  );
}
