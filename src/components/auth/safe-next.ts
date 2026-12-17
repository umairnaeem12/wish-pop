const BASE = "http://wishpop.invalid";

// Same-site paths only. Control characters and backslashes are rejected outright because
// URL parsers strip or rewrite them, which turns "/\t/evil.com" into "//evil.com".
export function safeNext(next: string | null | undefined, fallback = "/dashboard") {
  if (!next || !next.startsWith("/") || /[\u0000-\u001F\u007F\\]/.test(next)) return fallback;
  try {
    const url = new URL(next, BASE);
    if (url.origin !== BASE) return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}

// Email links carry Supabase's RedirectTo, a full URL such as https://site/auth/callback?next=%2Fwishes%2Fnew.
// Only a same-origin URL counts, and its inner next goes through safeNext like any other.
export function nextFromRedirect(raw: string | null | undefined, origin: string, fallback = "/dashboard") {
  if (!raw) return fallback;
  if (raw.startsWith("/")) return safeNext(raw, fallback);
  try {
    const url = new URL(raw);
    if (url.origin !== origin) return fallback;
    if (url.pathname === "/auth/callback" || url.pathname === "/auth/confirm") return safeNext(url.searchParams.get("next"), fallback);
    return safeNext(url.pathname + url.search, fallback);
  } catch {
    return fallback;
  }
}
