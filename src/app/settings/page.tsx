import type { Metadata } from "next";
import { Avatar } from "@/components/avatar";
import { safeNext } from "@/components/auth/safe-next";
import { requireViewer } from "@/lib/auth";
import { GiftEmailsSwitch } from "./gift-emails-switch";
import { PasswordForm } from "./password-form";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage({ searchParams }: PageProps<"/settings">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? safeNext(params.next, "") || null : null;
  const viewer = await requireViewer("/settings");
  const { profile } = viewer;

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
      <header className="mb-8 flex items-center gap-4">
        <Avatar name={profile.display_name} url={profile.avatar_url} size={64} />
        <div>
          <h1 className="text-4xl font-bold">Settings</h1>
          <p className="text-ink-soft">{viewer.email}</p>
        </div>
      </header>
      <div className="sticker p-6 sm:p-8">
        <SettingsForm displayName={profile.display_name} country={profile.country} bio={profile.bio} next={next} />
      </div>
      <section id="emails" className="sticker mt-8 scroll-mt-28 p-6 sm:p-8">
        <h2 className="mb-1 text-2xl font-bold">Emails</h2>
        <p className="mb-5 text-ink-soft">Account emails, like sign-in links and password resets, always arrive.</p>
        <GiftEmailsSwitch enabled={profile.email_gift_notifications !== false} />
      </section>
      <section id="password" className="sticker mt-8 scroll-mt-28 p-6 sm:p-8">
        <h2 className="mb-1 text-2xl font-bold">Password</h2>
        <p className="mb-5 text-ink-soft">Set a password to log in without waiting for an email link.</p>
        <PasswordForm highlight={params.reset === "1"} />
      </section>
    </div>
  );
}
