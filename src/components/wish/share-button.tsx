"use client";

import { useState } from "react";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = window.location.href.split("?")[0];
    if (navigator.share) {
      try {
        await navigator.share({ title, text: `Help pop this wish: ${title}`, url });
        return;
      } catch {
        // User closed the share sheet; fall through to copying.
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link:", url);
    }
  }

  return (
    <Button type="button" variant="white" size="sm" onClick={share} aria-live="polite">
      <Share2 size={16} strokeWidth={3} aria-hidden="true" />
      {copied ? "Link copied!" : "Share"}
    </Button>
  );
}
