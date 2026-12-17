import Link from "next/link";
import { ButtonLink } from "@/components/ui/button";
import { GiftCard, type GiftAccess } from "@/components/gifts/gift-card";
import { canSeePayoutDetails, giftStatusOf } from "@/components/gifts/gift-status";
import { PledgeForm } from "@/components/gifts/pledge-form";
import { TrustNote } from "@/components/gifts/trust-note";
import type { GiftPayoutMethod } from "@/lib/data";
import type { Gift } from "@/lib/types";

export type GrantViewer = "signed_out" | "banned" | "ok";

// Which of the viewer's gifts to show: every open one, plus the newest if it lapsed or arrived.
export function giftsToShow(gifts: Gift[]) {
  const open = gifts.filter((g) => ["pledged", "sent", "not_received"].includes(giftStatusOf(g)));
  const newest = gifts[0];
  const shown = newest && !open.includes(newest) && ["expired", "received"].includes(giftStatusOf(newest)) ? [newest, ...open] : open;
  return {
    shown: shown.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)),
    hasActivePledge: open.some((g) => giftStatusOf(g) === "pledged"),
  };
}

export function giftAccess(gift: Gift, viewer: GrantViewer, wishPublic: boolean): GiftAccess {
  if (viewer === "banned") return "banned";
  if (!wishPublic) return "paused";
  return canSeePayoutDetails(gift) ? "ok" : "closed";
}

export function GrantPanel({
  wishId,
  wishPublic,
  ownerName,
  remainingCents,
  disabledReason,
  viewer,
  gifts,
  methods,
  demo,
}: {
  wishId: string;
  // Live or granted. Payout details are never shown on a hidden or removed wish.
  wishPublic: boolean;
  ownerName: string;
  remainingCents: number;
  disabledReason: string | null;
  viewer: GrantViewer;
  gifts: Gift[];
  methods: GiftPayoutMethod[];
  demo: boolean;
}) {
  const { shown, hasActivePledge } = giftsToShow(gifts);
  const next = encodeURIComponent(`/wish/${wishId}#grant`);
  const canPledge = !disabledReason && !hasActivePledge;

  return (
    <div className="space-y-5">
      {shown.map((g) => (
        <GiftCard key={g.id} gift={g} methods={methods} ownerName={ownerName} access={giftAccess(g, viewer, wishPublic)} />
      ))}

      {disabledReason && !hasActivePledge ? (
        <p className="rounded-2xl border-3 border-dashed border-ink/40 bg-cloud px-4 py-4 text-center font-semibold">{disabledReason}</p>
      ) : null}

      {canPledge && viewer === "signed_out" && !demo ? (
        <div className="space-y-4 rounded-[1.5rem] border-3 border-ink bg-cream p-5 text-center">
          <p className="font-display text-xl font-bold">Want to grant this wish?</p>
          <p className="text-sm font-semibold text-ink-soft">
            Log in to promise a gift. You will see how {ownerName} gets paid and send it straight to them.
          </p>
          <ButtonLink href={`/login?next=${next}`} size="lg" className="w-full">
            🎈 Log in to grant
          </ButtonLink>
          <p className="text-sm font-semibold">
            New here?{" "}
            <Link href={`/signup?next=${next}`} className="underline underline-offset-4">
              Make a free account
            </Link>
          </p>
          <TrustNote className="text-left" />
        </div>
      ) : null}

      {canPledge && viewer === "banned" ? (
        <p className="rounded-2xl border-3 border-ink bg-cherry/15 px-4 py-4 text-center font-semibold">
          Your account is suspended, so you can&apos;t grant wishes right now.
        </p>
      ) : null}

      {canPledge && (viewer === "ok" || demo) ? (
        shown.length > 0 ? (
          <details className="group rounded-[1.5rem] border-3 border-ink bg-paper">
            <summary className="cursor-pointer list-none px-4 py-3 font-display text-lg font-bold">
              <span className="mr-1 inline-block transition group-open:rotate-90" aria-hidden="true">
                ▸
              </span>
              🎈 Promise another gift
            </summary>
            <div className="px-4 pb-4">
              <PledgeForm wishId={wishId} remainingCents={remainingCents} demo={demo} />
            </div>
          </details>
        ) : (
          <PledgeForm wishId={wishId} remainingCents={remainingCents} demo={demo} />
        )
      ) : null}
    </div>
  );
}
