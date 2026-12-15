"use client";

import { loadStripe } from "@stripe/stripe-js";
import { EmbeddedCheckout, EmbeddedCheckoutProvider } from "@stripe/react-stripe-js";
import { STRIPE_PUBLISHABLE_KEY } from "@/lib/env";
import { Modal } from "./modal";

const stripePromise = STRIPE_PUBLISHABLE_KEY ? loadStripe(STRIPE_PUBLISHABLE_KEY) : null;

// Stripe's embedded Checkout inside a Wishpop modal: cards, wallets and local methods in one step.
export function CheckoutModal({
  clientSecret,
  title,
  onClose,
}: {
  clientSecret: string | null;
  title: string;
  onClose: () => void;
}) {
  return (
    <Modal open={!!clientSecret} onClose={onClose} title={title} wide>
      <div className="min-h-[420px] bg-white p-2 sm:p-4">
        {clientSecret && stripePromise ? (
          <EmbeddedCheckoutProvider key={clientSecret} stripe={stripePromise} options={{ clientSecret }}>
            <EmbeddedCheckout />
          </EmbeddedCheckoutProvider>
        ) : (
          <p className="p-6 text-center font-semibold">Payments are not configured yet. Add the Stripe keys to turn them on.</p>
        )}
      </div>
      <p className="border-t-3 border-ink bg-cloud px-5 py-3 text-center text-xs font-semibold text-ink-soft">
        🔒 Payments are processed securely by Stripe. Wishpop never sees your card details.
      </p>
    </Modal>
  );
}

// Shared helper for the two checkout endpoints. Returns the client secret or throws a friendly message.
export async function startCheckout(endpoint: "/api/checkout/credits" | "/api/checkout/grant", body: unknown) {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as { clientSecret?: string; error?: string };
  if (!res.ok || !json.clientSecret) throw new Error(json.error ?? "Something went wrong starting checkout. Please try again.");
  return json.clientSecret;
}
