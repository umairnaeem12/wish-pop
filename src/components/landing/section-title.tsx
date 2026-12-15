import type { ReactNode } from "react";

export function SectionTitle({ kicker, title, children, center = true }: { kicker?: string; title: ReactNode; children?: ReactNode; center?: boolean }) {
  return (
    <div className={center ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      {kicker ? (
        <span className="inline-block -rotate-2 rounded-full border-3 border-ink bg-sunny px-4 py-1 font-display text-sm font-bold shadow-pop-sm">
          {kicker}
        </span>
      ) : null}
      <h2 className="mt-4 text-4xl font-bold leading-tight sm:text-5xl">{title}</h2>
      {children ? <p className="mt-4 text-lg text-ink-soft">{children}</p> : null}
    </div>
  );
}
