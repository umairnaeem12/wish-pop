"use client";

import "./globals.css";

// Replaces the root layout when it crashes, so it brings its own html, body and fonts.
export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <html lang="en">
      <body className="flex min-h-dvh items-center justify-center p-6" style={{ fontFamily: "ui-rounded, system-ui, sans-serif" }}>
        <title>Something went wrong · Wishpop</title>
        <div className="sticker max-w-md p-8 text-center">
          <p className="text-6xl" aria-hidden="true">
            🫧
          </p>
          <h1 className="mt-4 text-3xl font-bold">Wishpop hit a bump</h1>
          <p className="mt-3 font-semibold text-ink-soft">
            Something broke while loading the page. Please try again in a moment.
          </p>
          {error.digest ? <p className="mt-2 text-xs font-semibold text-ink-soft">Error code: {error.digest}</p> : null}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => retry()}
              className="rounded-full border-3 border-ink bg-bubblegum px-6 py-2.5 font-bold shadow-pop active:translate-y-1 active:shadow-none"
            >
              Try again
            </button>
            {/* A full reload, because the router may be the thing that broke. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/" className="rounded-full border-3 border-ink bg-paper px-6 py-2.5 font-bold shadow-pop">
              Go home
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
