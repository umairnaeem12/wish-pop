import { loadEnvConfig } from "@next/env";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Same cleanup as src/lib/env.ts. Values are never logged.
const clean = (v: string | undefined) => (v ?? "").trim().replace(/^["']|["']$/g, "").trim();

function supabaseUrl(raw: string) {
  const v = raw.replace(/\/+$/, "");
  if (/^[a-z0-9]{20}$/.test(v)) return `https://${v}.supabase.co`;
  if (/^[a-z0-9-]+\.supabase\.co$/i.test(v)) return `https://${v}`;
  return v;
}

let client: SupabaseClient | null = null;

export function adminClient(): SupabaseClient {
  if (client) return client;
  loadEnvConfig(process.cwd(), true, { info: () => {}, error: () => {} });
  const url = supabaseUrl(clean(process.env.NEXT_PUBLIC_SUPABASE_URL));
  const key = clean(process.env.SUPABASE_SECRET_KEY);
  if (!url || !key) throw new Error("e2e needs NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY in the env files");
  client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return client;
}

export type E2EUser = { id: string; email: string; password: string; name: string };
export type Role = "wisher" | "granter" | "admin" | "seed";

// Written by global-setup, read by tests. Workers inherit the main process env.
export function runUsers(): Record<Role, E2EUser> {
  const raw = process.env.E2E_USERS;
  if (!raw) throw new Error("E2E_USERS is missing; global-setup did not run");
  return JSON.parse(raw);
}

export const runId = () => process.env.E2E_RUN_ID ?? "";
export const seedWishId = () => process.env.E2E_SEED_WISH_ID ?? "";
export const seedWishTitle = () => `E2E seed wish ${runId()}`;
export const seedDetails = () => `Seed IBAN PK00 E2E ${runId()} private`;
