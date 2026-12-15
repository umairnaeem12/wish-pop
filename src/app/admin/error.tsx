"use client";

import { Poppy } from "@/components/poppy";
import { Button } from "@/components/ui/button";

export default function AdminError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center px-4 py-20 text-center">
      <Poppy size={110} mood="sad" />
      <h1 className="mt-4 text-3xl font-bold">That didn&apos;t work</h1>
      <p className="mt-2 font-semibold text-ink-soft">{error.message || "Something went wrong in the admin panel."}</p>
      <Button className="mt-6" variant="sunny" onClick={() => retry()}>
        Try again
      </Button>
    </div>
  );
}
