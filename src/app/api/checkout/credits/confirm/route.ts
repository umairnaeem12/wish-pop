import { z } from "zod";
import { getViewer } from "@/lib/auth";
import { findPurchase, fulfilTransaction } from "@/lib/credit-fulfil";
import { describePaddleError, isPaddleConfigured, paddle } from "@/lib/paddle-service";
import { createAdminClient } from "@/lib/supabase/admin";

const Body = z.object({ transactionId: z.string().regex(/^txn_[a-z0-9]{10,64}$/) });

// The browser polls this; Paddle's API is only asked once per purchase in this window.
const MIN_CHECK_SECONDS = 3;

// Paddle.js reports checkout.completed in the browser; this reads the transaction back from Paddle before crediting.
export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer) return Response.json({ error: "Please log in again." }, { status: 401 });

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "That payment could not be found." }, { status: 400 });
  const { transactionId } = parsed.data;

  let purchase;
  try {
    purchase = await findPurchase(transactionId);
  } catch (err) {
    console.error("credits confirm: lookup failed", err);
    return Response.json({ error: "Something went wrong on our side. Your credits will still arrive." }, { status: 500 });
  }
  if (!purchase || purchase.user_id !== viewer.id) {
    return Response.json({ error: "That payment could not be found." }, { status: 404 });
  }
  if (purchase.status === "paid") return Response.json({ credited: true, credits: purchase.credits });
  // Cancelled or refunded: nothing left to check at Paddle.
  if (purchase.status === "failed") return Response.json({ credited: false, credits: purchase.credits });
  if (!isPaddleConfigured()) {
    console.error("credits confirm: PADDLE_API_KEY is missing or malformed");
    return Response.json({ credited: false, credits: purchase.credits });
  }

  const { data: due, error: touchError } = await createAdminClient().rpc("touch_credit_check", {
    p_ref: transactionId,
    p_user_id: viewer.id,
    p_min_seconds: MIN_CHECK_SECONDS,
  });
  if (touchError) {
    console.error("credits confirm: touch_credit_check failed", touchError);
    return Response.json({ error: "Something went wrong on our side. Your credits will still arrive." }, { status: 500 });
  }
  if (due !== true) {
    return Response.json(
      { error: "Still checking, try again in a moment." },
      { status: 429, headers: { "Retry-After": String(MIN_CHECK_SECONDS) } },
    );
  }

  try {
    const txn = await paddle().transactions.get(transactionId);
    const result = await fulfilTransaction(txn);
    const credited = result.state === "credited" || result.state === "already_credited";
    return Response.json({ credited, credits: purchase.credits });
  } catch (err) {
    const { status, message } = describePaddleError("credits confirm", err);
    return Response.json({ error: message }, { status });
  }
}
