import type { ReactNode } from "react";
import { ConfettiOnMount } from "@/components/confetti";
import { timeAgo } from "@/components/wish/time-ago";
import { payoutKindOf } from "@/lib/config";
import type { GiftPayoutMethod } from "@/lib/data";
import { formatUsd } from "@/lib/money";
import type { Gift } from "@/lib/types";
import { CopyButton } from "./copy-button";
import { PledgeCountdown } from "./countdown";
import { CancelGiftButton, MarkSentForm } from "./gift-controls";
import { GiftStatusBadge, giftStatusOf, receivedRecently } from "./gift-status";
import { TrustNote } from "./trust-note";

// Why payout details are or are not on this card. Only "ok" cards were given methods by gift_payout_methods.
export type GiftAccess = "ok" | "banned" | "paused" | "closed";

export const UNDER_REVIEW = "This wish is under review. Do not send money until it is back.";

// Rendered only for the granter who owns the gift.
export function GiftCard({
  gift,
  methods,
  ownerName,
  access,
}: {
  gift: Gift;
  methods: GiftPayoutMethod[];
  ownerName: string;
  access: GiftAccess;
}) {
  const status = giftStatusOf(gift);
  const amount = formatUsd(gift.amount_cents);
  const celebrate = status === "received" && receivedRecently(gift);
  const banned = access === "banned";
  const paused = access === "paused";
  const showDetails = access === "ok";

  return (
    <section aria-labelledby={`gift-${gift.id}`} data-gift-id={gift.id} className="space-y-4 rounded-[1.5rem] border-3 border-ink bg-cream p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={`gift-${gift.id}`} className="font-display text-xl font-bold">
          Your gift · {amount}
        </h3>
        <GiftStatusBadge status={status} />
      </div>

      {banned && status !== "received" ? <Suspended /> : null}
      {paused && (status === "pledged" || status === "expired") ? <UnderReview /> : null}

      {status === "pledged" ? (
        <>
          <p className="rounded-2xl border-2 border-ink bg-sunny px-3 py-2 text-sm font-semibold" role="timer">
            ⏳ <PledgeCountdown expiresAt={gift.expires_at} />
          </p>
          {showDetails ? (
            <>
              <p className="font-semibold">
                Send <strong>{amount}</strong> to {ownerName} using one of these:
              </p>
              <MethodList methods={methods} />
              <CurrencyHint />
              <TrustNote />
            </>
          ) : null}
          {banned ? null : (
            <>
              <MarkSentForm grantId={gift.id} wishId={gift.wish_id} />
              <CancelGiftButton grantId={gift.id} wishId={gift.wish_id} />
            </>
          )}
        </>
      ) : null}

      {status === "sent" ? (
        <>
          <Note emoji="📨" title="Waiting for the wisher to confirm">
            You marked it as sent {gift.sent_at ? timeAgo(gift.sent_at) : ""}. {ownerName} will confirm once it lands. Thank you!
          </Note>
          <Reference value={gift.reference} />
          {showDetails ? (
            <Details summary="Payment details you used">
              <MethodList methods={methods} />
            </Details>
          ) : null}
        </>
      ) : null}

      {status === "received" ? (
        <>
          {celebrate ? <ConfettiOnMount /> : null}
          <Note emoji="🎉" title="Gift received!" tone="bg-mint">
            {ownerName} confirmed your {amount}. Thank you for helping a wish come true.
          </Note>
        </>
      ) : null}

      {status === "not_received" ? (
        <>
          <Note emoji="🔎" title="The wisher has not received it yet" tone="bg-tangerine/40">
            {ownerName} says this gift has not arrived. Please check the details you used against the ones below and look in
            your payment app. Our team has been told and will follow up with you both.
          </Note>
          <Reference value={gift.reference} />
          {showDetails ? <MethodList methods={methods} /> : null}
        </>
      ) : null}

      {status === "expired" && access === "closed" ? (
        <>
          <Note emoji="⌛" title="Your promise lapsed">
            It was not marked as sent in time, so its share of the wish opened up again. You can promise again below.
          </Note>
          <CancelGiftButton grantId={gift.id} wishId={gift.wish_id} label="Remove this promise" />
        </>
      ) : null}

      {status === "expired" && access !== "closed" ? (
        <>
          <Note emoji="⌛" title="Your promise lapsed">
            It was not marked as sent within the time limit, so its share of the wish opened up again. Already sent the money?
            Mark it as sent and {ownerName} will be asked to confirm. Otherwise you can promise again.
          </Note>
          {showDetails ? (
            <Details summary="Payment details">
              <MethodList methods={methods} />
            </Details>
          ) : null}
          {banned ? null : (
            <>
              <MarkSentForm grantId={gift.id} wishId={gift.wish_id} lapsed />
              <CancelGiftButton grantId={gift.id} wishId={gift.wish_id} label="Remove this promise" />
            </>
          )}
        </>
      ) : null}

      {gift.message ? <p className="break-words text-sm text-ink-soft">Your note: &ldquo;{gift.message}&rdquo;</p> : null}
    </section>
  );
}

function Suspended() {
  return (
    <Note emoji="🛑" title="Your account is suspended" tone="bg-cherry/15">
      Payment details are hidden and gifts can&apos;t be changed right now. If you think this is a mistake, contact support.
    </Note>
  );
}

export function UnderReview() {
  return (
    <Note emoji="🛡️" title="Under review" tone="bg-tangerine/40">
      {UNDER_REVIEW}
    </Note>
  );
}

function MethodList({ methods }: { methods: GiftPayoutMethod[] }) {
  if (methods.length === 0) {
    return (
      <p className="rounded-2xl border-2 border-dashed border-ink/40 px-3 py-3 text-sm font-semibold text-ink-soft">
        The wisher has no payment details listed right now. Please wait before sending anything.
      </p>
    );
  }
  return (
    <ul className="space-y-2" aria-label="The wisher's payment details">
      {methods.map((m) => {
        const kind = payoutKindOf(m.kind);
        return (
          <li key={m.id} className="rounded-2xl border-2 border-ink bg-paper p-3 shadow-pop-sm">
            <div className="flex items-start gap-3">
              <span className="text-2xl leading-none" aria-hidden="true">
                {kind.emoji}
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display font-bold leading-tight">
                  {m.label}
                  {m.label !== kind.label ? <span className="ml-1.5 text-xs font-semibold text-ink-soft">{kind.label}</span> : null}
                </p>
                <p className="mt-1 whitespace-pre-wrap break-words font-mono text-sm">{m.details}</p>
              </div>
              <CopyButton text={m.details} label={`Copy ${m.label} details`} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function CurrencyHint() {
  return (
    <p className="text-xs font-semibold text-ink-soft">
      💱 Amounts are in US dollars. Send the equivalent in your currency if your app uses another one.
    </p>
  );
}

function Reference({ value }: { value: string | null }) {
  if (!value) return null;
  return (
    <p className="break-words text-sm">
      <span className="font-bold">Your reference:</span> {value}
    </p>
  );
}

function Note({ emoji, title, children, tone = "bg-paper" }: { emoji: string; title: string; children: ReactNode; tone?: string }) {
  return (
    <div role="status" className={`flex gap-3 rounded-2xl border-2 border-ink p-3 ${tone}`}>
      <span className="text-2xl leading-none" aria-hidden="true">
        {emoji}
      </span>
      <div>
        <p className="font-display font-bold">{title}</p>
        <p className="mt-0.5 text-sm font-semibold">{children}</p>
      </div>
    </div>
  );
}

function Details({ summary, children }: { summary: string; children: ReactNode }) {
  return (
    <details className="group rounded-2xl border-2 border-ink bg-paper">
      <summary className="cursor-pointer list-none px-3 py-2 font-display font-semibold">
        <span className="mr-1 inline-block transition group-open:rotate-90" aria-hidden="true">
          ▸
        </span>
        {summary}
      </summary>
      <div className="px-3 pb-3">{children}</div>
    </details>
  );
}
