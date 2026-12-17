"use client";

import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

export function ContinueButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
      {pending ? "One moment…" : label}
    </Button>
  );
}
