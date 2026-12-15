import { NextResponse } from "next/server";
import { getViewer } from "@/lib/auth";
import { canReceivePayouts, countryName } from "@/lib/config";
import { siteUrl } from "@/lib/env";
import { stripe } from "@/lib/stripe-service";
import { createAdminClient } from "@/lib/supabase/admin";

function fail(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}

export async function POST() {
  const viewer = await getViewer();
  if (!viewer) return fail("Please log in first.", 401);
  const { profile } = viewer;
  if (profile.is_banned) return fail("Your account cannot set up payouts.", 403);
  if (!profile.country) return fail("Add your country in Settings first.");
  if (!canReceivePayouts(profile.country)) {
    return fail(`Wishpop payouts are not available in ${countryName(profile.country)} yet.`);
  }

  try {
    let accountId = profile.stripe_account_id;
    if (!accountId) {
      const account = await stripe().accounts.create({
        country: profile.country,
        email: viewer.email ?? undefined,
        business_type: "individual",
        controller: {
          fees: { payer: "application" },
          losses: { payments: "application" },
          stripe_dashboard: { type: "express" },
          requirement_collection: "stripe",
        },
        capabilities: { transfers: { requested: true } },
        metadata: { user_id: viewer.id },
      });

      // Only claim the slot if it is still empty, so a double click cannot overwrite an account.
      const admin = createAdminClient();
      const { data: claimed } = await admin
        .from("profiles")
        .update({ stripe_account_id: account.id })
        .eq("id", viewer.id)
        .is("stripe_account_id", null)
        .select("stripe_account_id");
      if (claimed && claimed.length > 0) {
        accountId = account.id;
      } else {
        const { data } = await admin.from("profiles").select("stripe_account_id").eq("id", viewer.id).single();
        accountId = (data?.stripe_account_id as string | null) ?? null;
      }
      if (!accountId) return fail("Could not save your payout account. Please try again.", 500);
    }

    const link = await stripe().accountLinks.create({
      account: accountId,
      type: "account_onboarding",
      refresh_url: `${siteUrl()}/payouts?refresh=1`,
      return_url: `${siteUrl()}/payouts?return=1`,
    });
    return NextResponse.json({ url: link.url });
  } catch (err) {
    console.error("connect onboard failed", err);
    // Raw Stripe messages can expose platform settings, so users get a friendly line instead.
    return fail("Stripe could not start payout setup right now. Please try again in a minute.", 502);
  }
}
