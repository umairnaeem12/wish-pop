import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseReady, SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "./lib/env";

// /credits stays public so visitors can see prices before signing up.
const PROTECTED = ["/dashboard", "/wishes/new", "/payouts", "/settings", "/admin"];

// Keeps the Supabase session fresh and bounces signed-out visitors from private pages.
export async function proxy(request: NextRequest) {
  if (!isSupabaseReady) return NextResponse.next();

  // If Supabase falls back to the Site URL (redirect URL not allow-listed), finish sign-in anyway.
  const { pathname, searchParams } = request.nextUrl;
  if (!pathname.startsWith("/auth/") && (searchParams.has("code") || searchParams.has("token_hash"))) {
    const target = request.nextUrl.clone();
    target.pathname = searchParams.has("token_hash") ? "/auth/confirm" : "/auth/callback";
    if (!searchParams.has("next")) target.searchParams.set("next", pathname === "/" ? "/dashboard" : pathname);
    return NextResponse.redirect(target);
  }

  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(list, headers) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, String(v)));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const path = request.nextUrl.pathname;
  if (!data?.claims && PROTECTED.some((p) => path === p || path.startsWith(`${p}/`))) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.search = `?next=${encodeURIComponent(path + request.nextUrl.search)}`;
    return NextResponse.redirect(login);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/stripe/webhook|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
