"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Menu, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "./avatar";

type MenuViewer = { name: string; avatarUrl: string | null; credits: number; isAdmin: boolean; unread: number } | null;

export function UserMenu({ nav, viewer }: { nav: { href: string; label: string }[]; viewer: MenuViewer }) {
  const pathname = usePathname();
  // Remember which page the menu was opened on, so navigating closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn === pathname;
  const setOpen = (next: boolean) => setOpenOn(next ? pathname : null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpenOn(null);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpenOn(null);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const links = [
    ...(viewer
      ? [
          { href: "/dashboard", label: viewer.unread ? `🏡 Dashboard (${viewer.unread} new)` : "🏡 Dashboard" },
          { href: "/wishes/new", label: "✨ Post a wish" },
          { href: "/credits", label: `🎟️ Credits (${viewer.credits})` },
          { href: "/payouts", label: "💸 Tell granters where to send gifts" },
          { href: "/settings", label: "⚙️ Settings" },
          ...(viewer.isAdmin ? [{ href: "/admin", label: "🛡️ Admin" }] : []),
        ]
      : [
          { href: "/signup", label: "🎈 Start free" },
          { href: "/wishes/new", label: "✨ Post a wish" },
          { href: "/login", label: "🔑 Log in" },
        ]),
  ];

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={`${open ? "Close menu" : "Open menu"}${viewer?.unread ? `, ${viewer.unread} new notifications` : ""}`}
        className="relative flex h-11 items-center gap-2 rounded-full border-3 border-ink bg-paper pl-1 pr-3 shadow-pop-sm transition active:translate-y-0.5 active:shadow-none"
      >
        {viewer ? <Avatar name={viewer.name} url={viewer.avatarUrl} size={32} /> : <span className="w-1" />}
        {open ? <X size={18} strokeWidth={3} /> : <Menu size={18} strokeWidth={3} />}
        {viewer?.unread ? (
          <span className="absolute -right-1.5 -top-1.5 grid min-w-5 place-items-center rounded-full border-2 border-ink bg-cherry px-1 text-[11px] font-extrabold text-paper" aria-hidden="true">
            {viewer.unread > 9 ? "9+" : viewer.unread}
          </span>
        ) : null}
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.95, rotate: -2 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, y: -8, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 420, damping: 26 }}
            className="sticker absolute right-0 top-14 w-64 origin-top-right overflow-hidden p-2"
          >
            {viewer ? <p className="px-3 pb-2 pt-1 font-display font-bold">Hi, {viewer.name}! 👋</p> : null}
            <div className="lg:hidden">
              {nav.map((item) => (
                <MenuLink key={item.href} href={item.href} label={item.label} />
              ))}
              <hr className="my-2 border-t-2 border-dashed border-ink/30" />
            </div>
            {links.map((item) => (
              <MenuLink key={item.href} href={item.href} label={item.label} />
            ))}
            {viewer ? (
              <form action="/auth/signout" method="post">
                <button type="submit" className="w-full rounded-xl px-3 py-2 text-left font-semibold hover:bg-cherry/15">
                  👋 Sign out
                </button>
              </form>
            ) : null}
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function MenuLink({ href, label }: { href: string; label: string }) {
  return (
    <Link href={href} className="block rounded-xl px-3 py-2 font-semibold hover:bg-sunny/60">
      {label}
    </Link>
  );
}
