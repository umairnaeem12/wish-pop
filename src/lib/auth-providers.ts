import "server-only";
import { isSupabaseReady, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./env";

// Asks Supabase which social logins are switched on, so we never show a button that leads to an error page.
export async function enabledProviders(): Promise<{ google: boolean }> {
  if (!isSupabaseReady) return { google: false };
  try {
    const res = await fetch(`${SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: SUPABASE_PUBLISHABLE_KEY },
      next: { revalidate: 60 },
    });
    if (!res.ok) return { google: false };
    const settings = (await res.json()) as { external?: Record<string, boolean> };
    return { google: settings.external?.google === true };
  } catch {
    return { google: false };
  }
}
