// Pasted keys often carry stray spaces or quotes; strip them before use.
function clean(value: string | undefined) {
  return (value ?? "").trim().replace(/^["']|["']$/g, "").trim();
}

// Accepts the full Project URL, the host without https://, or the bare 20-letter project id.
function normaliseSupabaseUrl(raw: string) {
  const v = raw.replace(/\/+$/, "");
  if (/^[a-z0-9]{20}$/.test(v)) return `https://${v}.supabase.co`;
  if (/^[a-z0-9-]+\.supabase\.co$/i.test(v)) return `https://${v}`;
  return v;
}

export const SUPABASE_URL = normaliseSupabaseUrl(clean(process.env.NEXT_PUBLIC_SUPABASE_URL));
export const SUPABASE_PUBLISHABLE_KEY = clean(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
export const STRIPE_PUBLISHABLE_KEY = clean(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY);

function supabaseUrlProblem(url: string): string | null {
  if (!url) return null;
  if (/^(sb_|eyJ)/.test(url)) return "NEXT_PUBLIC_SUPABASE_URL holds a key, not the Project URL. It should look like https://abcdefgh.supabase.co";
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return "NEXT_PUBLIC_SUPABASE_URL is not a web address. Copy the Project URL, which looks like https://abcdefgh.supabase.co";
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return "NEXT_PUBLIC_SUPABASE_URL must start with https://";
  if (/(^|\.)supabase\.com$/.test(parsed.hostname)) {
    return "NEXT_PUBLIC_SUPABASE_URL is the dashboard link. Use the Project URL instead, which looks like https://abcdefgh.supabase.co";
  }
  if (parsed.pathname !== "/" && parsed.pathname !== "") return "NEXT_PUBLIC_SUPABASE_URL should end at .supabase.co with nothing after it";
  return null;
}

const URL_PROBLEM = supabaseUrlProblem(SUPABASE_URL);

// Without keys the app runs on sample wishes; with broken keys it says which line is wrong instead of crashing.
export const isSupabaseReady = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY && !URL_PROBLEM);
export const isStripeReady = /^pk_(test|live)_/.test(STRIPE_PUBLISHABLE_KEY);

// Server only (reads secret variables). Names the variable at fault, never its value.
export function envProblems(): string[] {
  const problems: string[] = [];
  const secretKey = clean(process.env.SUPABASE_SECRET_KEY);
  const stripeSecret = clean(process.env.STRIPE_SECRET_KEY);

  if (URL_PROBLEM) problems.push(URL_PROBLEM);
  if (SUPABASE_URL && !SUPABASE_PUBLISHABLE_KEY) problems.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is empty.");
  if (SUPABASE_PUBLISHABLE_KEY.startsWith("sb_secret_")) {
    problems.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY holds the SECRET key. Swap it for the publishable key (sb_publishable_...).");
  }
  if (isSupabaseReady && !secretKey) problems.push("SUPABASE_SECRET_KEY is empty. Copy the Secret key (sb_secret_...).");
  if (secretKey.startsWith("sb_publishable_")) problems.push("SUPABASE_SECRET_KEY holds the publishable key. Use the Secret key (sb_secret_...).");
  if (STRIPE_PUBLISHABLE_KEY && !isStripeReady) problems.push("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY should start with pk_test_ or pk_live_.");
  if (STRIPE_PUBLISHABLE_KEY.startsWith("sk_")) problems.push("NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY holds the SECRET key. Use the publishable key (pk_test_...).");
  if (stripeSecret && !/^(sk|rk)_(test|live)_/.test(stripeSecret)) problems.push("STRIPE_SECRET_KEY should start with sk_test_ or sk_live_.");
  if (isStripeReady && !stripeSecret) problems.push("STRIPE_SECRET_KEY is empty. Copy the Secret key (sk_test_...).");
  return problems;
}

export function siteUrl() {
  const fromEnv = clean(process.env.NEXT_PUBLIC_SITE_URL) || clean(process.env.VERCEL_PROJECT_PRODUCTION_URL);
  if (!fromEnv) return "http://localhost:3000";
  return fromEnv.startsWith("http") ? fromEnv.replace(/\/$/, "") : `https://${fromEnv}`;
}

// Shown on legal pages and the footer. Set it before launch.
export const SUPPORT_EMAIL = clean(process.env.NEXT_PUBLIC_SUPPORT_EMAIL);
