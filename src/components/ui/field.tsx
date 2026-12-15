import clsx from "clsx";
import type { ComponentProps, ReactNode } from "react";

const control =
  "w-full rounded-2xl border-3 border-ink bg-paper px-4 py-3 text-base text-ink shadow-pop-sm placeholder:text-ink-soft/60 transition focus:shadow-pop focus:outline-none focus:ring-4 focus:ring-sunny/70";

export function Label({ children, hint, htmlFor }: { children: ReactNode; hint?: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-2 flex items-baseline justify-between gap-3 font-display text-base font-semibold">
      <span>{children}</span>
      {hint ? <span className="font-sans text-sm font-normal text-ink-soft">{hint}</span> : null}
    </label>
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={clsx(control, "h-13", className)} {...props} />;
}

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea className={clsx(control, "min-h-36 resize-y leading-relaxed", className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={clsx(control, "h-13 cursor-pointer pr-4", className)} {...props} />;
}

export function FormError({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="rounded-2xl border-3 border-ink bg-cherry/15 px-4 py-3 text-sm font-semibold">
      😬 {children}
    </p>
  );
}
