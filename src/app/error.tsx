"use client";

import { useEffect } from "react";
import { Poppy } from "@/components/poppy";
import { Button, ButtonLink } from "@/components/ui/button";

export default function ErrorPage({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <Poppy size={150} mood="wow" />
      <h1 className="mt-6 text-5xl font-bold">Whoops, something popped</h1>
      <p className="mt-4 text-lg text-ink-soft">Something went wrong on our side. Give it another try in a moment.</p>
      {error.digest ? <p className="mt-2 text-xs font-semibold text-ink-soft">Error code: {error.digest}</p> : null}
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button type="button" onClick={() => retry()}>
          Try again
        </Button>
        <ButtonLink href="/" variant="white">
          Go home
        </ButtonLink>
      </div>
    </div>
  );
}
