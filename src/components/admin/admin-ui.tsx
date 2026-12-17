import Link from "next/link";
import clsx from "clsx";
import type { ReactNode } from "react";

export const ADMIN_TABS = [
  { id: "overview", label: "📊 Overview" },
  { id: "reports", label: "🚩 Reports" },
  { id: "gifts", label: "🎁 Gifts" },
  { id: "wishes", label: "✨ Wishes" },
  { id: "users", label: "🙋 Users" },
  { id: "payments", label: "💸 Payments" },
] as const;

export type AdminTab = (typeof ADMIN_TABS)[number]["id"];

// Gifts has its own page so the notification link /admin/gifts lands straight on it.
const tabHref = (id: AdminTab) => (id === "gifts" ? "/admin/gifts" : `/admin?tab=${id}`);

export function AdminTabs({ active, openReports, disputedGifts = 0 }: { active: AdminTab; openReports: number; disputedGifts?: number }) {
  return (
    <nav aria-label="Admin sections" className="-mx-4 overflow-x-auto px-4 pb-2">
      <ul className="flex min-w-max gap-2">
        {ADMIN_TABS.map((tab) => (
          <li key={tab.id}>
            <Link
              href={tabHref(tab.id)}
              aria-current={active === tab.id ? "page" : undefined}
              className={clsx(
                "inline-flex items-center gap-2 rounded-full border-3 border-ink px-4 py-2 font-display font-semibold transition",
                active === tab.id ? "bg-sunny shadow-pop" : "bg-paper shadow-pop-sm hover:-translate-y-0.5",
              )}
            >
              {tab.label}
              {tab.id === "reports" && openReports > 0 ? (
                <span className="rounded-full border-2 border-ink bg-cherry px-2 text-xs font-extrabold text-paper">{openReports}</span>
              ) : null}
              {tab.id === "gifts" && disputedGifts > 0 ? (
                <span className="rounded-full border-2 border-ink bg-cherry px-2 text-xs font-extrabold text-paper">{disputedGifts}</span>
              ) : null}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function StatCard({ label, value, hint, color }: { label: string; value: ReactNode; hint?: string; color: string }) {
  return (
    <div className="sticker p-5" style={{ backgroundColor: color }}>
      <p className="text-sm font-extrabold uppercase tracking-wide text-ink/70">{label}</p>
      <p className="mt-1 font-display text-3xl font-bold">{value}</p>
      {hint ? <p className="mt-1 text-sm font-semibold text-ink/70">{hint}</p> : null}
    </div>
  );
}

export function Panel({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="sticker overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-3 border-ink bg-cloud px-5 py-3">
        <h2 className="text-xl font-bold">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

// Wide tables scroll inside their sticker so the page itself never scrolls sideways.
export function Table({ head, children, empty }: { head: string[]; children: ReactNode; empty?: boolean }) {
  if (empty) return <p className="px-5 py-10 text-center font-semibold text-ink-soft">Nothing here yet. 🌤️</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left text-sm">
        <thead className="border-b-3 border-ink bg-paper">
          <tr>
            {head.map((h) => (
              <th key={h} scope="col" className="whitespace-nowrap px-4 py-3 font-display text-base font-semibold">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y-2 divide-dashed divide-ink/15">{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ children, className }: { children: ReactNode; className?: string }) {
  return <td className={clsx("px-4 py-3 align-top", className)}>{children}</td>;
}

const STATUS_COLORS: Record<string, string> = {
  live: "var(--color-sky)",
  granted: "var(--color-mint)",
  hidden: "var(--color-tangerine)",
  removed: "var(--color-cherry)",
  paid: "var(--color-mint)",
  pending: "var(--color-sunny)",
  failed: "var(--color-cherry)",
  pledged: "var(--color-sunny)",
  sent: "var(--color-sky)",
  received: "var(--color-mint)",
  not_received: "var(--color-tangerine)",
  expired: "var(--color-cloud)",
  cancelled: "var(--color-cloud)",
};

export function StatusPill({ status }: { status: string }) {
  return (
    <span
      className="inline-block rounded-full border-2 border-ink px-2.5 py-0.5 text-xs font-extrabold uppercase"
      style={{ backgroundColor: STATUS_COLORS[status] ?? "var(--color-cloud)" }}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

export function shortDate(iso: string) {
  return new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(iso));
}
