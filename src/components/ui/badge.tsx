import clsx from "clsx";
import type { CSSProperties, ReactNode } from "react";

export function Badge({
  children,
  color = "var(--color-paper)",
  className,
}: {
  children: ReactNode;
  color?: string;
  className?: string;
}) {
  return (
    <span
      style={{ backgroundColor: color } as CSSProperties}
      className={clsx(
        "inline-flex items-center gap-1 rounded-full border-2 border-ink px-2.5 py-0.5 text-xs font-extrabold tracking-wide text-ink",
        className,
      )}
    >
      {children}
    </span>
  );
}
