"use client";

import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { PLEDGE_HOURS } from "@/lib/config";

const TICK = 30_000;

function subscribe(onChange: () => void) {
  const t = setInterval(onChange, TICK);
  return () => clearInterval(t);
}

// Rounded so the snapshot stays stable between renders; null on the server avoids a hydration mismatch.
const clientNow = () => Math.floor(Date.now() / TICK) * TICK;
const serverNow = () => null;

export function useNow() {
  return useSyncExternalStore(subscribe, clientNow, serverNow);
}

export function timeLeft(ms: number) {
  const mins = Math.max(0, Math.ceil(ms / 60_000));
  const hours = Math.floor(mins / 60);
  if (hours >= 1) return `${hours}h ${mins % 60}m`;
  return `${mins}m`;
}

// Re-renders the server page once a deadline passes, so badges and controls move to the lapsed state.
export function useRefreshAt(at: number | null) {
  const router = useRouter();
  useEffect(() => {
    if (at === null || !Number.isFinite(at)) return;
    // A second of slack so the server clock agrees the deadline has passed.
    const wait = Math.min(Math.max(0, at - Date.now()) + 1000, 2_147_000_000);
    const t = setTimeout(() => router.refresh(), wait);
    return () => clearTimeout(t);
  }, [at, router]);
}

export function RefreshAt({ at }: { at: string | null }) {
  useRefreshAt(at ? Date.parse(at) : null);
  return null;
}

export function PledgeCountdown({ expiresAt }: { expiresAt: string }) {
  const now = useNow();
  const end = Date.parse(expiresAt);
  const router = useRouter();
  const over = now !== null && end <= now;
  useRefreshAt(end);
  // Retries on each tick in case the first refresh beat the server clock.
  useEffect(() => {
    if (over) router.refresh();
  }, [over, now, router]);
  if (now === null) return <span>Send it within {PLEDGE_HOURS} hours</span>;
  if (over) return <span className="font-display text-lg font-bold">Time is up. Updating your gift...</span>;
  const deadline = new Intl.DateTimeFormat(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" }).format(end);
  return (
    <span>
      <strong className="font-display text-lg">{timeLeft(end - now)}</strong> left to send it
      <span className="block text-xs font-semibold text-ink-soft">Deadline: {deadline}</span>
    </span>
  );
}
