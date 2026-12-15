"use client";

import confetti from "canvas-confetti";
import { useEffect } from "react";

const COLORS = ["#ff6fae", "#ffd23f", "#5bc8f5", "#4fdc9e", "#a77bff", "#ff9a4d"];

export function popConfetti() {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const burst = (x: number, angle: number) =>
    confetti({ particleCount: 90, spread: 70, angle, startVelocity: 55, origin: { x, y: 0.75 }, colors: COLORS, shapes: ["circle", "square", "star"], scalar: 1.1 });
  burst(0.1, 60);
  burst(0.9, 120);
  setTimeout(() => confetti({ particleCount: 120, spread: 120, origin: { y: 0.4 }, colors: COLORS, shapes: ["star"] }), 250);
}

export function ConfettiOnMount() {
  useEffect(() => {
    popConfetti();
  }, []);
  return null;
}
