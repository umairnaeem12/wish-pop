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
