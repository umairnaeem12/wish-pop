import type { Metadata } from "next";
import { BuyCredits } from "@/components/credits/buy-credits";
import { Gate } from "@/components/post-wish/gate";
import { PostWishForm } from "@/components/post-wish/post-wish-form";
import { ButtonLink } from "@/components/ui/button";
import { requireViewer } from "@/lib/auth";
import { countPayoutMethods } from "@/lib/data";

export const metadata: Metadata = { title: "Post a wish" };

export default async function NewWishPage() {
  const viewer = await requireViewer("/wishes/new");
  const { profile } = viewer;
  const credits = profile.credits;
  const payoutMethods = await countPayoutMethods(viewer.id);

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="mb-8 text-center">
        <h1 className="text-4xl font-bold sm:text-5xl">Post a wish ✨</h1>
        <p className="mt-2 text-lg text-ink-soft">Four quick steps. Kind people are waiting.</p>
      </header>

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
          Your country shows on your wish so granters know where it is.
        </Gate>
      ) : payoutMethods === 0 ? (
        <Gate
          title="First, how should people pay you?"
          color="var(--color-sunny)"
          action={
            <ButtonLink href="/payouts?next=/wishes/new" size="lg">
              💸 Add payment details
            </ButtonLink>
          }
        >
          Granters send money straight to you through PayPal, Wise, a bank, Venmo, PIX, M-Pesa, GCash and more. Add at least one way
          and you will come right back here to post. Your details stay private until someone promises a gift.
        </Gate>
      ) : credits < 1 ? (
        <div className="space-y-6">
          <Gate title="You are out of wish credits" mood="wow" color="var(--color-sunny)">
            Grab a pack and you will be right back here to post. Packs start at $3 for 10 wishes.
          </Gate>
          <BuyCredits signedIn returnTo="/wishes/new" compact />
        </div>
      ) : (
        <PostWishForm userId={viewer.id} credits={credits} country={profile.country} />
      )}
    </div>
  );
}
