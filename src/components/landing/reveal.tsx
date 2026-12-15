"use client";

import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";

// Springs a block into view once as it scrolls on screen.
export function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y: 28, rotate: -1 }}
      whileInView={{ opacity: 1, y: 0, rotate: 0 }}
      viewport={{ once: true, margin: "-60px" }}
      transition={{ type: "spring", stiffness: 200, damping: 20, delay }}
    >
      {children}
    </motion.div>
  );
}
