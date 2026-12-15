"use client";

import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { FormError } from "@/components/ui/field";

// Asks our API for a Stripe-hosted link and sends the browser there.
export function ConnectButton({
  endpoint,
  children,
  variant = "pink",
}: {
  endpoint: "/api/connect/onboard" | "/api/connect/dashboard";
  children: ReactNode;
  variant?: "pink" | "white" | "mint";
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function go() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(endpoint, { method: "POST" });
      const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
      if (!res.ok || !json.url) throw new Error(json.error ?? "Something went wrong. Please try again.");
      window.location.href = json.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <Button type="button" size="lg" variant={variant} onClick={go} disabled={busy} className="w-full sm:w-auto">
        {busy ? "Opening Stripe..." : children}
      </Button>
      <FormError>{error}</FormError>
    </div>
  );
}
