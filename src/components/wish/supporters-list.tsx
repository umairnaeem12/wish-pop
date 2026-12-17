import { Avatar } from "@/components/avatar";
import { formatUsd } from "@/lib/money";
import type { Supporter } from "@/lib/types";
import { timeAgo } from "./time-ago";

export function SupportersList({ supporters }: { supporters: Supporter[] }) {
  if (supporters.length === 0) {
    return <p className="rounded-2xl border-3 border-dashed border-ink/40 p-5 text-center font-semibold text-ink-soft">No granters yet. You could be the first! 🌟</p>;
  }

  return (
    <ul className="space-y-3">
      {supporters.map((s) => (
        <li key={s.id} className="flex gap-3 rounded-2xl border-3 border-ink bg-paper p-4 shadow-pop-sm">
          <Avatar name={s.display_name} url={s.avatar_url} size={42} />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="font-display font-bold">{s.display_name ?? "A kind anonymous soul"}</span>
              <span className="text-xs font-semibold text-ink-soft">{s.received_at ? timeAgo(s.received_at) : ""}</span>
            </p>
            <p className="text-sm font-extrabold text-bubblegum-deep">gave {formatUsd(s.amount_cents, { compact: true })}</p>
            {s.message ? <p className="mt-1 break-words text-ink-soft">&ldquo;{s.message}&rdquo;</p> : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
