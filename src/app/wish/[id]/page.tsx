import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { getWish, listSupporters } from "@/lib/data";
import { isStripeReady, isSupabaseReady } from "@/lib/env";
import { verifyCheckoutSession, type CheckoutOutcome } from "@/lib/fulfil";
import { categoryOf, countryFlag, countryName } from "@/lib/config";
import { formatUsd } from "@/lib/money";
import { Avatar } from "@/components/avatar";
import { Badge } from "@/components/ui/badge";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { ConfettiOnMount } from "@/components/confetti";
import { Poppy } from "@/components/poppy";
import { ProgressJar } from "@/components/progress-jar";
import { WishArt } from "@/components/wish-art";
import { GrantPanel } from "@/components/wish/grant-panel";
import { ReportButton } from "@/components/wish/report-button";
import { ShareButton } from "@/components/wish/share-button";
import { SupportersList } from "@/components/wish/supporters-list";
import { ThankYouForm } from "@/components/wish/thank-you-form";
import { timeAgo } from "@/components/wish/time-ago";

function one(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export async function generateMetadata(props: PageProps<"/wish/[id]">): Promise<Metadata> {
  const { id } = await props.params;
  const wish = await getWish(id);
  if (!wish) return { title: "Wish not found" };
  const description = wish.story.length > 155 ? `${wish.story.slice(0, 152)}...` : wish.story;
  return {
    title: wish.title,
    description,
    openGraph: { title: wish.title, description, images: wish.image_url ? [{ url: wish.image_url }] : undefined },
  };
}

export default async function WishPage(props: PageProps<"/wish/[id]">) {
  const { id } = await props.params;
  const sp = await props.searchParams;
  const sessionId = one(sp.session_id);
  const justPosted = one(sp.new) === "1";

  // Confirm the payment with Stripe first so the numbers below already include it.
  let outcome: CheckoutOutcome | null = null;
  if (sessionId && isSupabaseReady && isStripeReady) {
    const result = await verifyCheckoutSession(sessionId);
    if (result?.kind === "grant" && result.wishId === id) outcome = result;
  }

  const [wish, viewer] = await Promise.all([getWish(id), getViewer()]);
  if (!wish) notFound();
  const supporters = await listSupporters(wish.id);

  const cat = categoryOf(wish.category);
  const isOwner = viewer?.id === wish.user_id;
  const remaining = Math.max(0, wish.amount_cents - wish.raised_cents);
  const ownerName = wish.owner?.display_name ?? "A wisher";

  let disabledReason: string | null = null;
  if (wish.status === "granted") disabledReason = "🎉 This wish has been fully popped. Thank you, granters!";
  else if (wish.status !== "live") disabledReason = "This wish is paused while our team takes a look.";
  else if (isOwner) disabledReason = "This is your wish. Share it so kind people can find it!";
  else if (!wish.owner?.payouts_enabled) disabledReason = `${ownerName} is still setting up payouts. Check back soon!`;
  else if (remaining <= 0) disabledReason = "This wish is fully funded.";

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      {outcome?.status === "paid" ? (
        <Banner color="bg-mint" emoji="🎉" title="You popped some magic!" confetti>
          Your gift went through and the wisher has been told. Thank you for being wonderful.
        </Banner>
      ) : outcome?.status === "processing" ? (
        <Banner color="bg-sky" emoji="⏳" title="Your gift is on its way">
          Bank payments can take a few days to clear. We&apos;ll add it to this wish as soon as it does.
        </Banner>
      ) : outcome?.status === "failed" ? (
        <Banner color="bg-cherry/30" emoji="😕" title="That payment didn't go through">
          No money was taken. You can try again below.
        </Banner>
      ) : justPosted && isOwner ? (
        <Banner color="bg-sunny" emoji="✨" title="Your wish is live!" confetti>
          Share it with friends and family to help it get seen.
        </Banner>
      ) : null}

      {isOwner && (wish.status === "hidden" || wish.status === "removed") ? (
        <Banner color="bg-cherry/30" emoji="🛡️" title={wish.status === "hidden" ? "Your wish is hidden for review" : "Your wish was removed"}>
          {wish.status === "hidden"
            ? "A few people reported this wish, so it's hidden while our team reviews it. We'll restore it if everything looks fine."
            : "Our team removed this wish because it broke the Wishpop rules."}
        </Banner>
      ) : null}

      {viewer?.profile.is_admin && !isOwner && (wish.status !== "live" || wish.report_count > 0) ? (
        <Banner color="bg-grape/30" emoji="🛡️" title={`Admin view: this wish is ${wish.status}`}>
          {wish.report_count} {wish.report_count === 1 ? "report" : "reports"} so far.{" "}
          {wish.status === "hidden" || wish.status === "removed" ? "Only you and the wisher can see it right now. " : null}
          <Link href="/admin?tab=reports" className="font-bold underline">
            Open the report queue
          </Link>
        </Banner>
      ) : null}

      <Link href="/explore" className="inline-flex items-center gap-1 font-display font-semibold hover:underline">
        ← All wishes
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1.45fr_1fr]">
        <div className="min-w-0 space-y-8">
          <div className="sticker relative aspect-[16/9] overflow-hidden">
            {wish.image_url ? (
              <Image src={wish.image_url} alt={`Photo for ${wish.title}`} fill priority sizes="(min-width: 1024px) 60vw, 100vw" className="object-cover" />
            ) : (
              <WishArt category={wish.category} />
            )}
            {wish.status === "granted" ? (
              <span className="absolute right-4 top-4 rotate-6 rounded-xl border-3 border-ink bg-mint px-4 py-1.5 font-display text-lg font-bold shadow-pop">
                POPPED! 🎉
              </span>
            ) : null}
          </div>

          <div>
            <div className="flex flex-wrap gap-2">
              <Badge color={cat.color}>
                {cat.emoji} {cat.label}
              </Badge>
              <Badge>
                {countryFlag(wish.country)} {wish.city ? `${wish.city}, ` : ""}
                {countryName(wish.country)}
              </Badge>
            </div>
            <h1 className="mt-4 break-words text-4xl font-bold leading-tight sm:text-5xl">{wish.title}</h1>
            <div className="mt-4 flex items-center gap-3">
              <Avatar name={ownerName} url={wish.owner?.avatar_url ?? null} size={44} />
              <p className="font-semibold">
                {ownerName}
                <span className="block text-sm text-ink-soft">Posted {timeAgo(wish.created_at)}</span>
              </p>
            </div>
            {/* On phones the grant panel sits below the story, so offer a jump to it. */}
            {!disabledReason ? (
              <a href="#grant" className={buttonClass("pink", "md", "mt-5 w-full lg:hidden")}>
                🎈 Grant this wish
              </a>
            ) : null}
          </div>

          <section className="sticker p-6 sm:p-8" aria-labelledby="story-title">
            <h2 id="story-title" className="text-2xl font-bold">
              The story
            </h2>
            <p className="mt-4 whitespace-pre-line break-words text-lg leading-relaxed">{wish.story}</p>
          </section>

          {wish.thank_you_note ? (
            <section className="sticker relative bg-sunny p-6 sm:p-8" aria-labelledby="thanks-title">
              <span className="absolute -top-5 left-6 -rotate-6 text-4xl" aria-hidden="true">
                💌
              </span>
              <h2 id="thanks-title" className="text-2xl font-bold">
                A thank-you from {ownerName}
              </h2>
              <p className="mt-3 whitespace-pre-line break-words text-lg leading-relaxed">{wish.thank_you_note}</p>
            </section>
          ) : null}

          <section aria-labelledby="supporters-title">
            <h2 id="supporters-title" className="text-2xl font-bold">
              Granters {supporters.length > 0 ? <span className="text-ink-soft">({wish.supporter_count})</span> : null}
            </h2>
            <div className="mt-4">
              <SupportersList supporters={supporters} />
            </div>
          </section>
        </div>

        <aside id="grant" className="scroll-mt-24 lg:sticky lg:top-24 lg:self-start">
          <div className="sticker space-y-6 p-6">
            <div>
              <ProgressJar raised={wish.raised_cents} goal={wish.amount_cents} size="lg" />
              <p className="mt-2 text-sm font-semibold text-ink-soft">
                {wish.supporter_count === 1 ? "1 granter" : `${wish.supporter_count} granters`}
                {remaining > 0 && wish.status === "live" ? ` · ${formatUsd(remaining, { compact: true })} to go` : ""}
              </p>
            </div>
            <GrantPanel wishId={wish.id} remainingCents={remaining} disabledReason={disabledReason} paymentsReady={isSupabaseReady && isStripeReady} />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t-2 border-dashed border-ink/30 pt-4">
              <ShareButton title={wish.title} />
              {!isOwner ? <ReportButton wishId={wish.id} signedIn={!!viewer} /> : null}
            </div>
          </div>

          {isOwner ? (
            <div id="thank-you" className="sticker mt-6 scroll-mt-28 space-y-4 bg-cloud p-6">
              <div className="flex items-center gap-3">
                <Poppy size={56} float={false} mood="wink" />
                <h2 className="text-xl font-bold">Your wish</h2>
              </div>
              {!wish.owner?.payouts_enabled ? (
                <div className="space-y-3">
                  <p className="font-semibold">People can&apos;t grant this wish until your payouts are set up. It only takes a few minutes.</p>
                  <ButtonLink href="/payouts" variant="sunny" size="sm">
                    💸 Set up payouts
                  </ButtonLink>
                </div>
              ) : null}
              {wish.status === "granted" && !wish.thank_you_note ? <ThankYouForm wishId={wish.id} /> : null}
              {wish.status === "granted" && wish.thank_you_note ? <p className="font-semibold">💌 Your thank-you note is live. Thank you for sharing it!</p> : null}
              {wish.status === "live" && wish.owner?.payouts_enabled ? (
                <p className="font-semibold">Tip: share your wish link in group chats. Wishes that get shared pop faster!</p>
              ) : null}
              <ButtonLink href="/dashboard" variant="white" size="sm">
                Go to my dashboard
              </ButtonLink>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

function Banner({
  color,
  emoji,
  title,
  children,
  confetti = false,
}: {
  color: string;
  emoji: string;
  title: string;
  children: React.ReactNode;
  confetti?: boolean;
}) {
  return (
    <div role="status" className={`sticker mb-8 flex items-start gap-4 p-5 sm:p-6 ${color}`}>
      {confetti ? <ConfettiOnMount /> : null}
      <span className="text-4xl" aria-hidden="true">
        {emoji}
      </span>
      <div>
        <p className="font-display text-2xl font-bold">{title}</p>
        <p className="mt-1 font-semibold">{children}</p>
      </div>
    </div>
  );
}
