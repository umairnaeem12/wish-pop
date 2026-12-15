"use client";

import { motion, useReducedMotion } from "motion/react";

type Bubble = { emoji: string; label: string; pct: number; color: string; className: string; delay: number };

const BUBBLES: Bubble[] = [
  { emoji: "📚", label: "Laptop", pct: 70, color: "var(--color-sky)", className: "left-0 top-6 -rotate-6", delay: 0 },
  { emoji: "💊", label: "Physio", pct: 35, color: "var(--color-mint)", className: "right-0 top-0 rotate-6", delay: 0.6 },
  { emoji: "🚲", label: "First bike", pct: 100, color: "var(--color-grape)", className: "bottom-6 left-2 rotate-3", delay: 1.2 },
  { emoji: "🧥", label: "Coats", pct: 88, color: "var(--color-tangerine)", className: "bottom-0 right-4 -rotate-3", delay: 1.8 },
];

// Little wish notes that drift around the hero mascot.
export function FloatingBubbles() {
  const reduce = useReducedMotion();
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {BUBBLES.map((b) => (
        <motion.div
          key={b.label}
          className={`absolute ${b.className}`}
          initial={{ opacity: 0, scale: 0.6 }}
          animate={reduce ? { opacity: 1, scale: 1 } : { opacity: 1, scale: 1, y: [0, -12, 0] }}
          transition={
            reduce
              ? { duration: 0.3 }
              : {
                  opacity: { duration: 0.4, delay: b.delay * 0.4 },
                  scale: { type: "spring", stiffness: 260, damping: 14, delay: b.delay * 0.4 },
                  y: { duration: 3.6 + b.delay, repeat: Infinity, ease: "easeInOut", delay: b.delay },
                }
          }
        >
          <div className="w-32 rounded-2xl border-3 border-ink bg-paper p-2 shadow-pop sm:w-40 sm:p-2.5">
            <div className="flex items-center gap-2">
              <span className="grid size-8 shrink-0 place-items-center rounded-full border-2 border-ink text-base" style={{ backgroundColor: b.color }}>
                {b.emoji}
              </span>
              <span className="truncate font-display text-sm font-bold sm:text-base">{b.label}</span>
            </div>
            <div className="mt-2 h-3 overflow-hidden rounded-full border-2 border-ink bg-cream">
              <div className={`h-full border-r-2 border-ink ${b.pct >= 100 ? "bg-mint" : "bg-bubblegum"}`} style={{ width: `${b.pct}%` }} />
            </div>
            <p className="mt-1 text-right text-xs font-extrabold">{b.pct >= 100 ? "🎉 Popped!" : `${b.pct}%`}</p>
          </div>
        </motion.div>
      ))}
    </div>
  );
}
