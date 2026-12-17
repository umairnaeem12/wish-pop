"use client";

import clsx from "clsx";
import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (state === "idle") return;
    const t = setTimeout(() => setState("idle"), 2000);
    return () => clearTimeout(t);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={label}
      className={clsx(
        "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border-2 border-ink px-3 text-xs font-extrabold shadow-pop-sm transition active:translate-y-0.5 active:shadow-none",
        state === "copied" ? "bg-mint" : "bg-paper hover:bg-sunny/50",
      )}
    >
      {state === "copied" ? <Check size={14} strokeWidth={3} aria-hidden="true" /> : <Copy size={14} strokeWidth={3} aria-hidden="true" />}
      <span aria-live="polite">{state === "copied" ? "Copied!" : state === "failed" ? "Select and copy" : "Copy"}</span>
    </button>
  );
}
