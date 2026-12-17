import { test, expect } from "./fixtures";

// Paddle keys are not set here, so only the guards are checked. No purchase is attempted.
test.describe("paddle routes", () => {
  test("credits checkout needs a session", async ({ request }) => {
    const res = await request.post("/api/checkout/credits", { data: { packId: "popular" }, maxRedirects: 0 });
    expect(res.status()).toBe(401);
    expect(await res.json()).toEqual({ error: "Please log in to buy credits." });
  });

  test("credits confirm needs a session", async ({ request }) => {
    const res = await request.post("/api/checkout/credits/confirm", { data: { transactionId: "txn_0123456789abcdef" }, maxRedirects: 0 });
    expect(res.status()).toBe(401);
    expect(await res.json()).toEqual({ error: "Please log in again." });
  });

  test("webhook rejects a request without a signature", async ({ request }) => {
    const res = await request.post("/api/paddle/webhook", { data: { event_type: "transaction.completed" }, maxRedirects: 0 });
    expect(res.status()).toBe(400);
    expect(await res.json()).toEqual({ error: "Missing paddle-signature header" });
  });
});
