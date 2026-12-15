import type { ReactNode } from "react";
import { Poppy } from "@/components/poppy";

// A friendly blocker card shown when something must happen before posting.
export function Gate({
  title,
  mood = "wink",
  color = "var(--color-paper)",
  children,
  action,
}: {
  title: string;
  mood?: "happy" | "wow" | "sad" | "wink";
  color?: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="sticker flex flex-col items-center gap-4 p-8 text-center sm:p-10" style={{ backgroundColor: color }}>
      <Poppy size={110} mood={mood} />
      <h2 className="text-3xl font-bold">{title}</h2>
      <div className="max-w-lg text-lg text-ink-soft">{children}</div>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
