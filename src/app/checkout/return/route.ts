import { NextResponse } from "next/server";
import { fulfilCheckoutSession } from "@/lib/fulfil";
import { stripe } from "@/lib/stripe-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STATIC_DESTINATIONS = new Set(["/credits", "/wishes/new"]);

function safeDestination(value: string | undefined) {
  if (!value) return null;
  if (STATIC_DESTINATIONS.has(value)) return value;
  return /^\/wish\/[0-9a-f-]{36}$/i.test(value) ? value : null;
}

// Stripe sends payers here first. Fulfilling before the redirect means the next page
// (and its header credit count) is rendered from fresh data.
export async function GET(request: Request) {
  const url = new URL(request.url);
  const home = new URL("/", url);
  const sessionId = url.searchParams.get("session_id") ?? "";
  if (!/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return NextResponse.redirect(home, 303);

  let destination: string | null = null;
  try {
    const session = await stripe().checkout.sessions.retrieve(sessionId);
    destination = safeDestination(session.metadata?.return_to);
    if (!destination) return NextResponse.redirect(home, 303);
    await fulfilCheckoutSession(session);
  } catch (err) {
    // The destination page verifies the session again, so a hiccup here is not fatal.
    console.error("checkout return failed", err);
    if (!destination) return NextResponse.redirect(home, 303);
  }

  const target = new URL(destination, url);
  target.searchParams.set("session_id", sessionId);
  return NextResponse.redirect(target, 303);
}
