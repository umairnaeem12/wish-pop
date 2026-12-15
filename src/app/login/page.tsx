import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell, DemoNotice } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";
import { safeNext } from "@/components/auth/safe-next";
import { authErrorMessage } from "@/components/auth/auth-errors";
import { getViewer } from "@/lib/auth";
import { isSupabaseReady } from "@/lib/env";
import { enabledProviders } from "@/lib/auth-providers";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : null);
  const error = authErrorMessage(typeof params.error === "string" ? params.error : null);

  if (await getViewer()) redirect(next);
  const providers = await enabledProviders();

  return (
    <AuthShell title="Welcome back!" subtitle="Log in to post, grant and track your wishes.">
      {isSupabaseReady ? <LoginForm next={next} initialError={error} google={providers.google} /> : <DemoNotice />}
    </AuthShell>
  );
}
