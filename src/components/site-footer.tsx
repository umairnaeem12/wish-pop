import Link from "next/link";
import type { ReactNode } from "react";
import { SUPPORT_EMAIL } from "@/lib/env";
import { Poppy } from "./poppy";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t-3 border-ink bg-ink text-paper">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <div className="flex items-center gap-2">
            <Poppy size={52} float={false} />
            <span className="font-display text-2xl font-bold">Wishpop</span>
          </div>
          <p className="mt-4 max-w-xs text-paper/75">
            Post a wish. Pop a wish. Every gift goes straight to the person who asked for it.
          </p>
        </div>
        <FooterCol
          title="Wishpop"
          links={[
            ["/explore", "Explore wishes"],
            ["/how-it-works", "How it works"],
            ["/credits", "Credit packs"],
          ]}
        />
        <FooterCol
          title="Your stuff"
          links={[
            ["/dashboard", "Dashboard"],
            ["/wishes/new", "Post a wish"],
            ["/payouts", "Tell granters where to send gifts"],
          ]}
        />
        <FooterCol
          title="The small print"
          links={[
            ["/terms", "Terms"],
            ["/privacy", "Privacy"],
          ]}
        >
          {SUPPORT_EMAIL ? (
            <li>
              <a href={`mailto:${SUPPORT_EMAIL}`} className="text-paper/80 hover:text-paper hover:underline">
                Contact us
              </a>
            </li>
          ) : null}
        </FooterCol>
      </div>
      <p className="border-t-2 border-paper/15 px-4 py-5 text-center text-sm text-paper/60">
        © {new Date().getFullYear()} Wishpop. Gifts are sent directly between people and are not tax-deductible.
      </p>
    </footer>
  );
}

function FooterCol({ title, links, children }: { title: string; links: [string, string][]; children?: ReactNode }) {
  return (
    <div>
      <h3 className="font-display text-lg font-bold text-sunny">{title}</h3>
      <ul className="mt-3 space-y-2">
        {links.map(([href, label]) => (
          <li key={href}>
            <Link href={href} className="text-paper/80 hover:text-paper hover:underline">
              {label}
            </Link>
          </li>
        ))}
        {children}
      </ul>
    </div>
  );
}
