import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell, DemoNotice } from "@/components/auth/auth-shell";
import { SignupForm } from "@/components/auth/signup-form";
import { safeNext } from "@/components/auth/safe-next";
import { getViewer } from "@/lib/auth";
import { isSupabaseReady } from "@/lib/env";
import { enabledProviders } from "@/lib/auth-providers";

export const metadata: Metadata = { title: "Join Wishpop" };

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : null);

  if (await getViewer()) redirect(next);
  const providers = await enabledProviders();

  return (
    <AuthShell title="Join Wishpop" subtitle="Free to join, and your first wish is on us. 🎁" mood="wink">
      {isSupabaseReady ? <SignupForm next={next} google={providers.google} /> : <DemoNotice />}
    </AuthShell>
  );
}
