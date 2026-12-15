"use client";

import { motion, useReducedMotion } from "motion/react";

type Mood = "happy" | "wow" | "sad" | "wink";

// A chubby wish-star. Thick round joins on the outline give the soft cartoon corners.
const STAR = "100,17 132.9,59.7 183.7,77.8 153.3,122.3 151.7,176.2 100,161 48.3,176.2 46.7,122.3 16.3,77.8 67.1,59.7";

export function Poppy({
  size = 160,
  mood = "happy",
  float = true,
  color = "var(--color-sunny)",
  className,
  title = "Poppy, the Wishpop star",
}: {
  size?: number;
  mood?: Mood;
  float?: boolean;
  color?: string;
  className?: string;
  title?: string;
}) {
  const reduce = useReducedMotion();
  const animate = float && !reduce;

  return (
    <motion.svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      role="img"
      aria-label={title}
      className={className}
      animate={animate ? { y: [0, -10, 0], rotate: [-3, 3, -3] } : undefined}
      transition={animate ? { duration: 3.2, repeat: Infinity, ease: "easeInOut" } : undefined}
    >
      <polygon points={STAR} fill="var(--color-ink)" stroke="var(--color-ink)" strokeWidth="30" strokeLinejoin="round" transform="translate(5 6)" />
      <polygon points={STAR} fill="var(--color-ink)" stroke="var(--color-ink)" strokeWidth="30" strokeLinejoin="round" />
      <polygon points={STAR} fill={color} stroke={color} strokeWidth="18" strokeLinejoin="round" />
      <path d="M62 70 Q78 52 96 50" stroke="white" strokeWidth="7" strokeLinecap="round" fill="none" opacity="0.7" />

      <motion.g
        style={{ transformBox: "fill-box", transformOrigin: "center" }}
        animate={reduce ? undefined : { scaleY: [1, 1, 0.1, 1, 1] }}
        transition={reduce ? undefined : { duration: 4.2, times: [0, 0.9, 0.93, 0.96, 1], repeat: Infinity }}
      >
        {mood === "wink" ? (
          <path d="M74 104 Q82 98 90 104" stroke="var(--color-ink)" strokeWidth="6" strokeLinecap="round" fill="none" />
        ) : (
          <>
            <ellipse cx="82" cy="102" rx="8" ry={mood === "wow" ? 12 : 10.5} fill="var(--color-ink)" />
            <circle cx="85" cy="97" r="3" fill="white" />
          </>
        )}
        <ellipse cx="118" cy="102" rx="8" ry={mood === "wow" ? 12 : 10.5} fill="var(--color-ink)" />
        <circle cx="121" cy="97" r="3" fill="white" />
      </motion.g>

      <ellipse cx="66" cy="122" rx="10" ry="6" fill="var(--color-bubblegum)" opacity="0.75" />
      <ellipse cx="134" cy="122" rx="10" ry="6" fill="var(--color-bubblegum)" opacity="0.75" />

      {mood === "wow" ? (
        <ellipse cx="100" cy="130" rx="8" ry="10" fill="var(--color-ink)" />
      ) : mood === "sad" ? (
        <path d="M88 134 Q100 124 112 134" stroke="var(--color-ink)" strokeWidth="6" strokeLinecap="round" fill="none" />
      ) : (
        <>
          <path d="M86 123 Q100 140 114 123 Z" fill="var(--color-ink)" stroke="var(--color-ink)" strokeWidth="5" strokeLinejoin="round" />
          <path d="M93 131 Q100 136 107 131" fill="var(--color-cherry)" />
        </>
      )}
    </motion.svg>
  );
}

export function Sparkle({ size = 22, color = "var(--color-paper)", className }: { size?: number; color?: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden="true">
      <path
        d="M12 1.5 C13 8 16 11 22.5 12 C16 13 13 16 12 22.5 C11 16 8 13 1.5 12 C8 11 11 8 12 1.5 Z"
        fill={color}
        stroke="var(--color-ink)"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
