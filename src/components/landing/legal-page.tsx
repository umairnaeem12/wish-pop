import type { ReactNode } from "react";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <p className="sticker mb-8 bg-sunny px-5 py-3 font-semibold">
        📝 Draft: have a lawyer review this page before launch.
      </p>
      <h1 className="text-5xl font-bold">{title}</h1>
      <p className="mt-2 font-semibold text-ink-soft">Last updated {updated}</p>
      <div className="sticker mt-10 space-y-8 p-6 leading-relaxed sm:p-10 [&_h2]:text-2xl [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:space-y-2">
        {children}
      </div>
    </div>
  );
}
