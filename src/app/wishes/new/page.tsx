import type { Metadata } from "next";
import { BuyCredits } from "@/components/credits/buy-credits";
import { CreditCheckoutResult } from "@/components/credits/checkout-result";
import { Gate } from "@/components/post-wish/gate";
import { PostWishForm } from "@/components/post-wish/post-wish-form";
import { ButtonLink } from "@/components/ui/button";
import { requireViewer } from "@/lib/auth";
import { canReceivePayouts, countryFlag, countryName } from "@/lib/config";
import { verifyCheckoutSession, type CheckoutOutcome } from "@/lib/fulfil";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Post a wish" };

export default async function NewWishPage({ searchParams }: PageProps<"/wishes/new">) {
  const params = await searchParams;
  const viewer = await requireViewer("/wishes/new");
  const { profile } = viewer;
  const sessionId = typeof params.session_id === "string" ? params.session_id : null;

  // Back from buying credits on this page: confirm with Stripe, then read the fresh balance.
  let outcome: CheckoutOutcome | null = null;
  let credits = profile.credits;
  if (sessionId) {
    outcome = await verifyCheckoutSession(sessionId, viewer.id);
    const { data } = await createAdminClient().from("profiles").select("credits").eq("id", viewer.id).single();
    credits = (data?.credits as number | undefined) ?? credits;
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="mb-8 text-center">
        <h1 className="text-4xl font-bold sm:text-5xl">Post a wish ✨</h1>
        <p className="mt-2 text-lg text-ink-soft">Four quick steps. Kind people are waiting.</p>
      </header>

      {sessionId ? <CreditCheckoutResult outcome={outcome} balance={credits} /> : null}

      {profile.is_banned ? (
        <Gate title="Your account is suspended" mood="sad" color="var(--color-cherry)">
          You cannot post wishes right now. If you think this is a mistake, please contact support.
        </Gate>
      ) : !profile.country ? (
        <Gate
          title="Where in the world are you?"
          action={
            <ButtonLink href="/settings?next=/wishes/new" size="lg">
              Add my country
            </ButtonLink>
          }
        >
          We need your country to check that gifts can reach you.
        </Gate>
      ) : !canReceivePayouts(profile.country) ? (
        <Gate
          title={`Wishpop payouts are not available in ${countryFlag(profile.country)} ${countryName(profile.country)} yet`}
          mood="sad"
          action={
            <ButtonLink href="/explore" variant="sky" size="lg">
              Grant a wish instead
            </ButtonLink>
          }
        >
          We are opening more countries with Stripe. You are on the waitlist and we will tell you the moment posting opens
          where you live.
        </Gate>
      ) : !profile.payouts_enabled ? (
        <Gate
          title="Set up payouts first"
          action={
            <ButtonLink href="/payouts" size="lg">
              💸 Set up payouts
            </ButtonLink>
          }
        >
          It takes about 5 minutes and Stripe verifies your identity. That way every gift lands safely in your bank, and
          granters can trust your wish.
        </Gate>
      ) : credits < 1 ? (
        <div className="space-y-6">
          <Gate title="You are out of wish credits" mood="wow" color="var(--color-sunny)">
            Grab a pack and you will be right back here to post. Credits start at $1 for 3 wishes.
          </Gate>
          <BuyCredits signedIn returnTo="/wishes/new" compact />
        </div>
      ) : (
        <PostWishForm userId={viewer.id} credits={credits} country={profile.country} />
      )}
    </div>
  );
}
