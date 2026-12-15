import type { ReactNode } from "react";
import { Poppy, Sparkle } from "@/components/poppy";

export function AuthShell({
  title,
  subtitle,
  children,
  mood = "happy",
}: {
  title: string;
  subtitle: ReactNode;
  children: ReactNode;
  mood?: "happy" | "wow" | "wink";
}) {
  return (
    <div className="mx-auto grid max-w-5xl items-center gap-10 px-4 py-10 sm:px-6 sm:py-16 md:grid-cols-[1fr_1.1fr]">
      <div className="relative hidden flex-col items-center text-center md:flex">
        <Sparkle className="absolute left-6 top-2" size={30} color="var(--color-sky)" />
        <Sparkle className="absolute bottom-10 right-8" size={24} color="var(--color-bubblegum)" />
        <Poppy size={230} mood={mood} />
        <p className="mt-6 max-w-xs font-display text-xl font-semibold">
          Every wish is one kind stranger away from popping. 🎈
        </p>
      </div>
      <div className="sticker p-6 sm:p-8">
        <div className="mb-6 flex items-center gap-3 md:block">
          <Poppy size={64} mood={mood} float={false} className="md:hidden" />
          <div>
            <h1 className="text-3xl font-bold sm:text-4xl">{title}</h1>
            <p className="mt-1 text-ink-soft">{subtitle}</p>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

export function DemoNotice() {
  return (
    <p className="rounded-2xl border-3 border-ink bg-grape/20 p-4 font-semibold">
      Accounts are switched off in demo mode. Add the Supabase keys to your environment to enable sign up and log in.
    </p>
  );
}
