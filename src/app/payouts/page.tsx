import type { Metadata } from "next";
import type { ReactNode } from "react";
import type Stripe from "stripe";
import { ConnectButton } from "@/components/payouts/connect-button";
import { ContactLine } from "@/components/contact-line";
import { Poppy } from "@/components/poppy";
import { ButtonLink } from "@/components/ui/button";
import { requireViewer } from "@/lib/auth";
import { canReceivePayouts, countryFlag, countryName } from "@/lib/config";
import { syncConnectedAccount } from "@/lib/fulfil";
import { stripe } from "@/lib/stripe-service";

export const metadata: Metadata = { title: "Payouts" };

type Status = "no_country" | "unsupported" | "not_started" | "needs_info" | "action_needed" | "rejected" | "verifying" | "ready";

const STEPS = [
  { emoji: "🪪", title: "Verify it is you", body: "Stripe checks your ID once. Wishpop never sees your documents." },
  { emoji: "🏦", title: "Add your bank", body: "Gifts are paid to your own bank account in your local currency." },
  { emoji: "🎈", title: "Post and receive", body: "Once ready, the full amount of every grant goes straight to you." },
];

export default async function PayoutsPage({ searchParams }: PageProps<"/payouts">) {
  const params = await searchParams;
  const viewer = await requireViewer("/payouts");
  const { profile } = viewer;

  let account: Stripe.Account | null = null;
  let ready = profile.payouts_enabled;
  let syncError = false;
  // Refresh from Stripe on every visit so the page never shows a stale status.
  if (profile.stripe_account_id && process.env.STRIPE_SECRET_KEY) {
    try {
      account = await stripe().accounts.retrieve(profile.stripe_account_id);
      ready = await syncConnectedAccount(account);
    } catch (err) {
      console.error("payouts sync failed", err);
      syncError = true;
    }
  }

  const status: Status = !profile.country
    ? "no_country"
    : !canReceivePayouts(profile.country)
      ? "unsupported"
      : !profile.stripe_account_id
        ? "not_started"
        : ready
          ? "ready"
          : account?.requirements?.disabled_reason?.startsWith("rejected")
            ? "rejected"
            : account && ((account.requirements?.past_due?.length ?? 0) > 0 || account.requirements?.disabled_reason)
              ? "action_needed"
              : account && (!account.details_submitted || (account.requirements?.currently_due?.length ?? 0) > 0)
                ? "needs_info"
                : "verifying";

  const justReturned = params.return === "1";

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="flex flex-col items-center text-center">
        <Poppy size={110} mood={status === "ready" ? "happy" : status === "unsupported" || status === "rejected" ? "sad" : "wink"} />
        <h1 className="mt-3 text-4xl font-bold sm:text-5xl">Payouts</h1>
        <p className="mt-3 max-w-xl text-lg text-ink-soft">
          Gifts go straight from the granter to your bank through Stripe. Wishpop never holds your money.
        </p>
      </header>

      <section className="sticker mt-10 p-6 sm:p-8">
        <StatusPill status={status} />

        {status === "no_country" ? (
          <Block title="Tell us where you live first" body="Payouts depend on your country. Add it in Settings and come back here.">
            <ButtonLink href="/settings?next=/payouts" size="lg">
              Add my country
            </ButtonLink>
          </Block>
        ) : null}

        {status === "unsupported" ? (
          <Block
            title={`Wishpop payouts are not available in ${countryFlag(profile.country)} ${countryName(profile.country)} yet`}
            body="We are working with Stripe to open more countries. You are on the list, and we will let you know the moment it opens. You can still grant wishes today."
          >
            <ButtonLink href="/explore" variant="sky" size="lg">
              Grant a wish instead
            </ButtonLink>
          </Block>
        ) : null}

        {status === "not_started" ? (
          <Block
            title="Set up payouts in about 5 minutes"
            body={`Stripe will ask for your name, date of birth, ID and bank details for ${countryName(profile.country)}. You only do this once.`}
          >
            <ConnectButton endpoint="/api/connect/onboard">💸 Set up payouts with Stripe</ConnectButton>
          </Block>
        ) : null}

        {status === "needs_info" ? (
          <Block
            title={justReturned ? "Almost there! Stripe needs a little more" : "Finish your payout setup"}
            body="Pick up where you left off. Stripe saves your progress."
          >
            <ConnectButton endpoint="/api/connect/onboard">Continue setup with Stripe</ConnectButton>
          </Block>
        ) : null}

        {status === "action_needed" ? (
          <Block
            title="Stripe needs something from you"
            body="Your payouts are paused until a few details are updated, for example an ID photo or bank info. It only takes a moment."
          >
            <ConnectButton endpoint="/api/connect/onboard">Update my details with Stripe</ConnectButton>
          </Block>
        ) : null}

        {status === "rejected" ? (
          <Block
            title="Stripe could not approve payouts for this account"
            body="Stripe makes this decision to keep payments safe, and Wishpop cannot override it. You can still grant wishes, and if you think this is a mistake, get in touch."
          >
            <div className="space-y-4 text-ink-soft">
              <ContactLine topic="Need help?" />
              <ButtonLink href="/explore" variant="sky" size="lg">
                Grant a wish instead
              </ButtonLink>
            </div>
          </Block>
        ) : null}

        {status === "verifying" ? (
          <Block
            title="Stripe is checking your details"
            body="This usually takes a few minutes and sometimes up to a day. You can leave this page; it updates by itself."
          >
            <ConnectButton endpoint="/api/connect/onboard" variant="white">
              Review my details
            </ConnectButton>
          </Block>
        ) : null}

        {status === "ready" ? (
          <Block title="You are ready to receive gifts! 🎉" body="Every grant on your wishes is paid to your bank automatically.">
            <div className="flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/wishes/new" size="lg">
                ✨ Post a wish
              </ButtonLink>
              <ConnectButton endpoint="/api/connect/dashboard" variant="white">
                Open my Stripe payouts dashboard
              </ConnectButton>
            </div>
          </Block>
        ) : null}

        {syncError ? (
          <p className="mt-4 text-sm font-semibold text-ink-soft">We could not reach Stripe just now, so this status may be a little behind.</p>
        ) : null}
      </section>

      <section className="mt-10 grid gap-5 sm:grid-cols-3">
        {STEPS.map((s, i) => (
          <div key={s.title} className="sticker p-5">
            <p className="font-display text-sm font-bold text-ink-soft">Step {i + 1}</p>
            <p className="mt-1 text-3xl" aria-hidden="true">
              {s.emoji}
            </p>
            <h2 className="mt-2 text-lg font-bold">{s.title}</h2>
            <p className="mt-1 text-sm text-ink-soft">{s.body}</p>
          </div>
        ))}
      </section>
    </div>
  );
}

function StatusPill({ status }: { status: Status }) {
  const map: Record<Status, [string, string]> = {
    no_country: ["Country needed", "var(--color-cloud)"],
    unsupported: ["Coming soon to your country", "var(--color-cloud)"],
    not_started: ["Not set up", "var(--color-sunny)"],
    needs_info: ["Needs a few details", "var(--color-tangerine)"],
    action_needed: ["Action needed", "var(--color-cherry)"],
    rejected: ["Not approved", "var(--color-cloud)"],
    verifying: ["Being verified", "var(--color-sky)"],
    ready: ["Ready ✓", "var(--color-mint)"],
  };
  const [label, color] = map[status];
  return (
    <span className="inline-flex rounded-full border-3 border-ink px-3 py-1 font-display text-sm font-bold shadow-pop-sm" style={{ backgroundColor: color }}>
      {label}
    </span>
  );
}

function Block({ title, body, children }: { title: string; body: string; children: ReactNode }) {
  return (
    <div className="mt-4">
      <h2 className="text-2xl font-bold">{title}</h2>
      <p className="mt-2 text-ink-soft">{body}</p>
      <div className="mt-6">{children}</div>
    </div>
  );
}
