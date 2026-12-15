import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseReady } from "@/lib/env";

export async function POST(request: NextRequest) {
  if (isSupabaseReady) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  // 303 turns the form POST into a GET on the home page.
  return NextResponse.redirect(new URL("/", request.url), 303);
}
