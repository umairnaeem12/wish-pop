// Pasted keys often carry stray spaces or quotes; strip them before use.
export function clean(value: string | undefined) {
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
export const PADDLE_CLIENT_TOKEN = clean(process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN);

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
export const isPaddleReady = /^(test|live)_[A-Za-z0-9]{20,}$/.test(PADDLE_CLIENT_TOKEN);
// Client tokens say which Paddle environment they belong to: test_ is sandbox, live_ is production.
export const PADDLE_ENVIRONMENT: "sandbox" | "production" = PADDLE_CLIENT_TOKEN.startsWith("live_") ? "production" : "sandbox";

function paddleProblems(): string[] {
  const problems: string[] = [];
  const token = PADDLE_CLIENT_TOKEN;
  const apiKey = clean(process.env.PADDLE_API_KEY);
  const webhookSecret = clean(process.env.PADDLE_WEBHOOK_SECRET);
  const keyEnv = /^pdl_sdbx_apikey_/.test(apiKey) ? "sandbox" : /^pdl_live_apikey_/.test(apiKey) ? "production" : null;

  if (/^pdl_(sdbx|live)_apikey_/.test(token)) {
    problems.push("NEXT_PUBLIC_PADDLE_CLIENT_TOKEN holds a secret API key, which would be shown to every visitor. Revoke that key in Paddle, then put a client-side token (test_...) here.");
  } else if (token.startsWith("pdl_ntfset_")) {
    problems.push("NEXT_PUBLIC_PADDLE_CLIENT_TOKEN holds the webhook secret. Move it to PADDLE_WEBHOOK_SECRET and put a client-side token (test_...) here.");
  } else if (token && !isPaddleReady) {
    problems.push("NEXT_PUBLIC_PADDLE_CLIENT_TOKEN should start with test_ (sandbox) or live_ (live). Copy a client-side token from Paddle > Developer tools > Authentication.");
  }

  if (apiKey && !keyEnv) {
    if (/^(test|live)_/.test(apiKey)) problems.push("PADDLE_API_KEY holds a client-side token. Use an API key, which starts with pdl_sdbx_apikey_ or pdl_live_apikey_.");
    else if (apiKey.startsWith("pdl_ntfset_")) problems.push("PADDLE_API_KEY holds the webhook secret. Move it to PADDLE_WEBHOOK_SECRET and put an API key (pdl_sdbx_apikey_...) here.");
    else problems.push("PADDLE_API_KEY should start with pdl_sdbx_apikey_ (sandbox) or pdl_live_apikey_ (live). Older keys without that prefix are not supported: create a new one.");
  }
  if (isPaddleReady && !apiKey) problems.push("PADDLE_API_KEY is empty. Create an API key in Paddle > Developer tools > Authentication.");
  if (keyEnv && !token) problems.push("NEXT_PUBLIC_PADDLE_CLIENT_TOKEN is empty. Create a client-side token in Paddle > Developer tools > Authentication.");
  if (keyEnv && isPaddleReady && keyEnv !== PADDLE_ENVIRONMENT) {
    problems.push(
      keyEnv === "sandbox"
        ? "PADDLE_API_KEY is a sandbox key but NEXT_PUBLIC_PADDLE_CLIENT_TOKEN is a live token. Both must come from the same Paddle account."
        : "PADDLE_API_KEY is a live key but NEXT_PUBLIC_PADDLE_CLIENT_TOKEN is a sandbox token. Both must come from the same Paddle account.",
    );
  }

  if (/^pdl_(sdbx|live)_apikey_/.test(webhookSecret) || /^(test|live)_/.test(webhookSecret)) {
    problems.push("PADDLE_WEBHOOK_SECRET holds a key or token. Copy the secret key of your notification destination (pdl_ntfset_...).");
  } else if (webhookSecret && !webhookSecret.startsWith("pdl_ntfset_")) {
    problems.push("PADDLE_WEBHOOK_SECRET should start with pdl_ntfset_. Copy it from your notification destination in Paddle.");
  }
  // On localhost the confirm endpoint credits purchases, but live sales need the webhook as a backstop.
  if (keyEnv === "production" && !webhookSecret) {
    problems.push("PADDLE_WEBHOOK_SECRET is empty. Live payments need the webhook: add a notification destination in Paddle and copy its secret key.");
  }
  return problems;
}

const SENDER_EXAMPLE = "Wishpop <hello@your-domain.com>";

// Pure so it can be tested; envProblems() feeds it the real variables.
export function emailProblems({ apiKey, from, live }: { apiKey: string; from: string; live: boolean }): string[] {
  const problems: string[] = [];
  if (apiKey && !apiKey.startsWith("re_")) {
    problems.push(
      apiKey.includes("@")
        ? "RESEND_API_KEY holds an email address. Move it to EMAIL_FROM and put a Resend API key (re_...) here."
        : "RESEND_API_KEY should start with re_. Create an API key in Resend > API Keys.",
    );
  }
  if (from.startsWith("re_")) {
    problems.push(`EMAIL_FROM holds the Resend API key. Move it to RESEND_API_KEY and set EMAIL_FROM to a sender like ${SENDER_EXAMPLE}.`);
  } else if (from && !/^[^<>@]*[^\s<>@][^<>@]*<[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+>$/.test(from)) {
    problems.push(
      /^[^\s<>@]+@[^\s<>@]+$/.test(from)
        ? `EMAIL_FROM needs a display name before the address, like ${SENDER_EXAMPLE}.`
        : `EMAIL_FROM should look like ${SENDER_EXAMPLE}, with an address on the domain you verified in Resend.`,
    );
  }
  // Local development prints emails to the console, so a missing pair only matters live or half set up.
  if (!apiKey && (live || from)) {
    problems.push("RESEND_API_KEY is empty, so emails are only printed to the server log. Create a Sending access key in Resend > API Keys.");
  }
  if (!from && (live || apiKey)) {
    problems.push(`EMAIL_FROM is empty, so emails are only printed to the server log. Set it to a sender on your verified Resend domain, like ${SENDER_EXAMPLE}.`);
  }
  return problems;
}

// Server only (reads secret variables). Names the variable at fault, never its value.
export function envProblems(): string[] {
  const problems: string[] = [];
  const secretKey = clean(process.env.SUPABASE_SECRET_KEY);

  if (URL_PROBLEM) problems.push(URL_PROBLEM);
  if (SUPABASE_URL && !SUPABASE_PUBLISHABLE_KEY) problems.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY is empty.");
  if (SUPABASE_PUBLISHABLE_KEY.startsWith("sb_secret_")) {
    problems.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY holds the SECRET key. Swap it for the publishable key (sb_publishable_...).");
  }
  if (isSupabaseReady && !secretKey) problems.push("SUPABASE_SECRET_KEY is empty. Copy the Secret key (sb_secret_...).");
  if (secretKey.startsWith("sb_publishable_")) problems.push("SUPABASE_SECRET_KEY holds the publishable key. Use the Secret key (sb_secret_...).");
  problems.push(...paddleProblems());
  problems.push(
    ...emailProblems({
      apiKey: clean(process.env.RESEND_API_KEY),
      from: clean(process.env.EMAIL_FROM),
      live: clean(process.env.PADDLE_API_KEY).startsWith("pdl_live_apikey_"),
    }),
  );
  return problems;
}

export function siteUrl() {
  const fromEnv = clean(process.env.NEXT_PUBLIC_SITE_URL) || clean(process.env.VERCEL_PROJECT_PRODUCTION_URL);
  if (!fromEnv) return "http://localhost:3000";
  return fromEnv.startsWith("http") ? fromEnv.replace(/\/$/, "") : `https://${fromEnv}`;
}

// Shown on legal pages and the footer. Set it before launch.
export const SUPPORT_EMAIL = clean(process.env.NEXT_PUBLIC_SUPPORT_EMAIL);
