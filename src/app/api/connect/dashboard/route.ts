import { NextResponse } from "next/server";
import { getViewer } from "@/lib/auth";
import { stripe } from "@/lib/stripe-service";

// One-time login link to the wisher's Stripe Express dashboard (balance, payouts, bank details).
export async function POST() {
  const viewer = await getViewer();
  if (!viewer) return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  const accountId = viewer.profile.stripe_account_id;
  if (!accountId) return NextResponse.json({ error: "Set up payouts first." }, { status: 400 });

  try {
    const link = await stripe().accounts.createLoginLink(accountId);
    return NextResponse.json({ url: link.url });
  } catch (err) {
    console.error("connect login link failed", err);
    return NextResponse.json(
      { error: "Finish your payout setup first, then your Stripe dashboard will open here." },
      { status: 502 },
    );
  }
}
