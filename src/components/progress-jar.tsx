"use client";

import clsx from "clsx";
import { motion, useReducedMotion } from "motion/react";
import { formatUsd, percentRaised } from "@/lib/money";

export function ProgressJar({
  raised,
  goal,
  size = "md",
  showLabels = true,
}: {
  raised: number;
  goal: number;
  size?: "sm" | "md" | "lg";
  showLabels?: boolean;
}) {
  const pct = percentRaised(raised, goal);
  const done = pct >= 100;
  const reduce = useReducedMotion();
  const height = size === "lg" ? "h-8" : size === "sm" ? "h-4" : "h-6";

  return (
    <div>
      <div
        className={clsx("relative overflow-hidden rounded-full border-3 border-ink bg-paper", height)}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-label={`${pct}% granted`}
      >
        <motion.div
          className={clsx("jar-stripes h-full rounded-full border-r-3 border-ink", done ? "bg-mint" : "bg-bubblegum", !reduce && "animate-stripes")}
          initial={{ width: reduce ? `${pct}%` : "0%" }}
          whileInView={{ width: `${Math.max(pct, pct > 0 ? 6 : 0)}%` }}
          viewport={{ once: true }}
          transition={{ type: "spring", stiffness: 60, damping: 14, delay: 0.1 }}
        />
      </div>
      {showLabels ? (
        <div className="mt-2 flex items-baseline justify-between gap-2 text-sm">
          <span className="font-display text-base font-bold">
            {formatUsd(raised, { compact: true })}
            <span className="font-sans text-sm font-semibold text-ink-soft"> of {formatUsd(goal, { compact: true })}</span>
          </span>
          <span className="font-extrabold">{done ? "🎉 Popped!" : `${pct}%`}</span>
        </div>
      ) : null}
    </div>
  );
}
