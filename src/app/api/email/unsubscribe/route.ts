import { NextResponse, type NextRequest } from "next/server";
import { turnOffGiftEmails, verifyUnsubscribe } from "@/lib/email/unsubscribe";

// The footer link only opens a confirm page: mail scanners open links, and must not unsubscribe anyone.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const u = params.get("u");
  const t = params.get("t");
  const target = new URL("/email/unsubscribed", request.nextUrl.origin);
  let valid = false;
  try {
    valid = verifyUnsubscribe(u, t);
  } catch (err) {
    console.error("unsubscribe check failed", err instanceof Error ? err.message : err);
  }
  if (valid && u && t) {
    target.searchParams.set("u", u);
    target.searchParams.set("t", t);
  } else {
    target.searchParams.set("status", "invalid");
  }
  return NextResponse.redirect(target, 303);
}

// One-click unsubscribe from the mail app (RFC 8058), sent with the List-Unsubscribe-Post header.
export async function POST(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const outcome = await turnOffGiftEmails(params.get("u"), params.get("t"));
  if (outcome === "done") return new NextResponse(null, { status: 200 });
  return new NextResponse(null, { status: outcome === "invalid" ? 400 : 500 });
}
