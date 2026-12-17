import "server-only";
import { ApiError, Environment, LogLevel, NodeRuntime, Paddle, Webhooks, type EventEntity } from "@paddle/paddle-node-sdk";
import { clean } from "./env";

let client: Paddle | null = null;

function apiKey() {
  return clean(process.env.PADDLE_API_KEY);
}

export function isPaddleConfigured() {
  return /^pdl_(sdbx|live)_apikey_/.test(apiKey());
}

// Sandbox and live keys only work against their own API host, so the key decides the environment.
export function paddle() {
  const key = apiKey();
  if (!isPaddleConfigured()) throw new Error("PADDLE_API_KEY is missing or not a Paddle API key");
  client ??= new Paddle(key, {
    environment: key.startsWith("pdl_sdbx_") ? Environment.sandbox : Environment.production,
    logLevel: LogLevel.error,
  });
  return client;
}

export function paddleWebhookSecret() {
  return clean(process.env.PADDLE_WEBHOOK_SECRET);
}

let webhooks: Webhooks | null = null;

// Verifying only needs the webhook secret. The SDK's crypto comes from NodeRuntime, which new Paddle() would otherwise set up.
function webhookVerifier() {
  if (!webhooks) {
    NodeRuntime.initialize();
    webhooks = new Webhooks();
  }
  return webhooks;
}

// Names what is wrong with the secret without ever printing it.
export function webhookSecretProblem(): string | null {
  const secret = paddleWebhookSecret();
  if (!secret) return "PADDLE_WEBHOOK_SECRET is not set";
  if (!secret.startsWith("pdl_ntfset_")) return "PADDLE_WEBHOOK_SECRET does not start with pdl_ntfset_, so it is probably the wrong value";
  return null;
}

// Returns null for anything that fails verification, including a malformed header or stale timestamp.
export async function verifyWebhook(rawBody: string, signature: string): Promise<EventEntity | null> {
  try {
    return await webhookVerifier().unmarshal(rawBody, paddleWebhookSecret(), signature);
  } catch {
    return null;
  }
}

const DEVELOPER_HINTS: Record<string, string> = {
  transaction_default_checkout_url_not_set:
    "Paddle has no default payment link. Set one in Paddle > Checkout > Checkout settings > Default payment link, for example http://localhost:3000/credits in sandbox or https://<your domain>/credits in live.",
  checkout_url_domain_not_approved:
    "The default payment link is on a domain Paddle has not approved. Request website approval in the Paddle dashboard, then save the link again.",
  forbidden: "PADDLE_API_KEY is missing a permission. Give it transaction.write (which includes transaction.read) in Paddle > Developer tools > Authentication.",
  authentication_missing: "Paddle did not receive an API key. Check PADDLE_API_KEY.",
  authentication_malformed: "Paddle could not read PADDLE_API_KEY. Copy the whole key again with no spaces.",
  invalid_token: "Paddle rejected PADDLE_API_KEY. It may be revoked, expired or from the other environment (sandbox vs live).",
};

// Logs what the developer needs to fix and hands back a message that is safe to show a buyer.
export function describePaddleError(context: string, err: unknown): { status: number; message: string } {
  if (err instanceof ApiError) {
    const hint = DEVELOPER_HINTS[err.code];
    console.error(`${context}: Paddle ${err.code} (${err.status ?? "no status"}): ${err.detail}${hint ? `\n  Fix: ${hint}` : ""}`);
    if (err.code === "too_many_requests") {
      return { status: 503, message: "Checkout is busy right now. Please try again in a minute." };
    }
    if (hint) return { status: 503, message: "Payments are not available right now. Please try again later." };
    return { status: 502, message: "We could not reach the payment provider. Please try again in a moment." };
  }
  console.error(`${context}: Paddle request failed`, err);
  return { status: 502, message: "We could not reach the payment provider. Please try again in a moment." };
}
