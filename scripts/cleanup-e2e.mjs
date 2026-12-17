// Deletes every e2e-*@example.com user left behind by an interrupted Playwright run. Profiles and wishes cascade.
import nextEnv from "@next/env";
import { createClient } from "@supabase/supabase-js";

nextEnv.loadEnvConfig(process.cwd(), true, { info: () => {}, error: () => {} });

const clean = (v) => (v ?? "").trim().replace(/^["']|["']$/g, "").trim();
let url = clean(process.env.NEXT_PUBLIC_SUPABASE_URL).replace(/\/+$/, "");
if (/^[a-z0-9]{20}$/.test(url)) url = `https://${url}.supabase.co`;
else if (/^[a-z0-9-]+\.supabase\.co$/i.test(url)) url = `https://${url}`;
const key = clean(process.env.SUPABASE_SECRET_KEY);
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY first.");
  process.exit(1);
}

const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
const E2E = /^e2e-[a-z0-9-]+@example\.com$/i;

const doomed = [];
for (let page = 1; ; page++) {
  const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
  if (error) {
    console.error(`listUsers failed: ${error.message}`);
    process.exit(1);
  }
  doomed.push(...data.users.filter((u) => E2E.test(u.email ?? "")));
  if (data.users.length < 1000) break;
}

let failed = 0;
for (const u of doomed) {
  const { error } = await admin.auth.admin.deleteUser(u.id);
  if (error) {
    failed++;
    console.error(`could not delete ${u.email}: ${error.message}`);
  }
}
console.log(`Deleted ${doomed.length - failed} e2e user(s)${failed ? `, ${failed} failed` : ""}.`);
process.exit(failed ? 1 : 0);
