import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EMAIL_PREVIEWS } from "@/emails";

export const metadata: Metadata = { title: "Email previews", robots: { index: false } };

export default function EmailPreviewsPage() {
  if (process.env.NODE_ENV === "production") notFound();

  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <h1 className="text-4xl font-semibold">Email previews</h1>
      <p className="mt-3 text-ink-soft">Development only. Each link renders the email with sample data.</p>
      <ul className="mt-8 space-y-4">
        {EMAIL_PREVIEWS.map((p) => (
          <li key={p.name} className="rounded-3xl border-[3px] border-ink bg-paper p-5 shadow-pop">
            {/* Plain anchors: these targets are route handlers that return raw HTML. */}
            <a href={`/dev/emails/${p.name}`} className="font-display text-xl font-semibold underline">
              {p.label}
            </a>
            <p className="mt-1 text-sm text-ink-soft">Subject: {p.subject}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
