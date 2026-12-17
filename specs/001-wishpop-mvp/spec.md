# Spec 001: Wishpop MVP

## Summary

Wishpop is an international wish-granting platform. People in need ("wishers") post a wish with a story and a price. People who can afford to help ("granters") pay for it in full or in part. The money goes straight to the wisher's own Stripe payout account. Wishpop keeps a 5% platform fee.

Posting a wish costs one credit. Credits are cheap and come in packs, which keeps spam out and brings wishers back. The interface is a playful cartoon style with a mascot called Poppy.

## Scope

### In scope

- Email + password sign up, magic link sign in, Google sign in
- Profiles with country, display name, avatar, bio
- Credits: 1 free credit on signup, packs bought through Stripe Checkout, a ledger of every change
- Posting a wish costs 1 credit and goes live at once with no admin approval
- Explore wishes with category and search filters
- Wish detail page with a progress jar, supporters list, share and report
- Granting: full or partial amount, optional message, optional anonymity
- Money flow: Stripe Connect destination charge, the wisher receives the full wish amount, the platform keeps the fee
- Wisher payout onboarding through Stripe hosted onboarding (Stripe does the identity checks)
- Wishers can only post when their country is on the payout list; other countries see a waitlist message
- Reports: 3 distinct reports hide a wish automatically until an admin reviews it
- Thank-you note after a wish is granted, which returns 1 bonus credit
- Admin panel: stats, hide and restore wishes, review reports, ban and unban users
- In-app notifications for grants received

### Out of scope (later specs)

- Referral credits, streaks, badges, leaderboard
- Comments on wishes
- Email notifications
- Payouts to countries outside the launch list (PayPal, Wise or Stripe Global Payouts)
- Refund handling from the admin panel (done in the Stripe dashboard for now)
- Currencies other than USD for wish amounts
- Native mobile apps

## Behaviour

### Credits

| Pack | Price | Credits |
|---|---|---|
| Welcome | free | 1 on signup |
| Mini | $1 | 3 |
| Popular | $3 | 10 |
| Super | $5 | 20 |

- A credit is spent when a wish is published. The spend and the publish happen together or not at all.
- A paid pack is credited only after Stripe confirms the payment (webhook), never from the browser redirect alone.
- Posting a thank-you note on a granted wish returns 1 credit, once per wish.

### Granting and fees

- The granter chooses an amount from $1 up to what is still needed (default: the full remaining amount).
- The granter pays: wish amount + Wishpop fee (5% of the wish amount) + payment processing.
- The wisher receives the full wish amount.
- Payment processing is passed to the granter so the 5% is not eaten by card fees. It is shown as its own line.
- A wish becomes "granted" when the amount raised reaches the amount asked.
- Delayed payment methods (bank debits) count only when Stripe reports success.

### Payment methods

- Stripe Checkout, embedded on the Wishpop page so the user never leaves the site.
- Cards, Apple Pay, Google Pay and Link (one-click saved card) everywhere.
- Local methods (iDEAL, Bancontact, BLIK, EPS, Klarna and others) appear automatically by the payer's country once enabled in the Stripe dashboard.
- Granters can pay from any country. Only wishers are limited to the payout list.

### Payout countries at launch

United States, Canada, United Kingdom, Switzerland, and the EEA: Austria, Belgium, Bulgaria, Croatia, Cyprus, Czech Republic, Denmark, Estonia, Finland, France, Germany, Greece, Hungary, Iceland, Ireland, Italy, Latvia, Liechtenstein, Lithuania, Luxembourg, Malta, Netherlands, Norway, Poland, Portugal, Romania, Slovakia, Slovenia, Spain, Sweden.

The list lives in one config file so more countries can be switched on once Stripe confirms them for the account.

### Moderation

- Wishes publish instantly.
- A signed-in user can report a wish once. At 3 reports the wish is hidden and lands in the admin queue.
- Banned users cannot post, grant or report.

## API changes

- `POST /api/checkout/credits` creates an embedded Checkout session for a credit pack.
- `POST /api/checkout/grant` creates an embedded Checkout session for a grant.
- `POST /api/connect/onboard` creates or reuses the wisher's connected account and returns an onboarding link.
- `POST /api/connect/dashboard` returns a one-time link to the wisher's Stripe payouts dashboard.
- Return pages (`/credits`, `/wishes/new`, `/wish/[id]`) confirm the Checkout session with Stripe directly and run the same idempotent fulfilment as the webhook, so a late webhook never leaves a payer waiting.
- `POST /api/stripe/webhook` receives Stripe events.

## Data changes

New tables: `profiles`, `wishes`, `grants`, `credit_purchases`, `credit_ledger`, `reports`, `notifications`, `stripe_events`. New view `wish_supporters` (anonymous givers masked). New storage bucket `wish-images`. Server-only functions: `post_wish`, `complete_credit_purchase`, `complete_grant`, `fail_checkout`, `report_wish`, `submit_thank_you`, `admin_adjust_credits`, `admin_stats`. See `supabase/migrations/0001_init.sql`.

### Decisions to confirm

- Refund policy drafted in Terms: unused credits refundable within 14 days, spent credits not refundable. Not yet agreed with the owner.
- Support and privacy contact emails in the legal pages are placeholders.

## Acceptance criteria

1. A new user has exactly 1 credit and one `signup_bonus` ledger row.
2. Publishing a wish with 0 credits fails and creates no wish.
3. Publishing a wish with 1 credit leaves 0 credits, one live wish and one `post_wish` ledger row.
4. A user whose country is not on the payout list cannot publish and sees the waitlist message.
5. Paying for the Popular pack in test mode adds exactly 10 credits, even if Stripe delivers the webhook twice.
6. A $50 grant charges the granter $50 + $2.50 fee + processing, and the connected account receives $50.
7. When grants reach the wish amount, the wish status becomes `granted` and the wisher gets a notification.
8. A third distinct report hides the wish from Explore and shows it in the admin queue.
9. A non-admin opening `/admin` is redirected away.
10. Every page renders on a 375px wide screen with no horizontal scroll.

## Amendment (2026-12-16): direct gifts and Paddle credits

Stripe does not onboard businesses based in Pakistan, where Wishpop is run from, so Stripe Connect cannot be the money flow at launch. Wishpop no longer moves gift money. Granters pay wishers directly, and Wishpop earns from credit packs sold through Paddle (merchant of record). The Stripe Connect version is preserved at git tag `stripe-connect-baseline` for when a supported entity exists.

These supersede the matching parts above:

- **Summary (revised)** - Granters send money straight to the wisher through the wisher's own payout methods. Wishpop never holds gift money and takes no fee on gifts. Revenue comes from credit packs.
- **Credits (revised)** - Packs are bought through a Paddle overlay checkout. A pack is credited only after Paddle confirms the transaction (webhook, or the server reading the transaction back from Paddle), never from the browser alone. Prices (revised 2026-12-16, no $1 pack because Paddle's fixed 50 cent fee would take half of it): $3 = 10, $5 = 20, $10 = 50.
- **Payout methods (new)** - A wisher adds 1 to 5 ways to be paid: PayPal, Wise, Payoneer, bank transfer, JazzCash, Easypaisa, UPI, mobile money or other, each with a short label and free-text details (up to 500 characters). Details are never public: only the wisher, and a granter holding an open gift on one of the wisher's wishes, can see them.
- **Posting (revised)** - Any country can post. Posting needs at least one payout method and one credit. The payout country list and the waitlist message are removed.
- **Granting (revised)** - A signed-in granter picks an amount (same $1 minimum, maximum and remainder rules as before) and pledges it. The pledge holds that share of the wish for 48 hours and reveals the wisher's payout methods. The granter sends the money outside Wishpop in any currency, then marks it sent with an optional reference. The wisher confirms "Received" (the amount then counts toward the jar and the supporters list) or "Not received" (the gift goes to the admin queue and the granter is told). A pledge not marked sent within 48 hours expires and releases its share. Granters can cancel an unsent pledge. A granter cannot pledge on their own wish, cannot hold two open pledges on one wish, cannot hold more than 5 open pledges, and cannot pledge more than 10 times an hour.
- **Fees (revised)** - No platform fee and no processing line on gifts. Whatever the granter's payment app charges is between the granter and that app.
- **Trust (new)** - Every grant screen states that Wishpop does not hold, check or guarantee gifts, and that granters should only send money through the wisher's listed methods. Wishers are reminded never to ask for payment anywhere else.
- **Moderation (revised)** - Admins see disputed gifts ("not received") and can resolve each as received (counts toward the wish) or cancelled.
- **Payment methods (revised)** - Credit packs: whatever Paddle offers in the buyer's country (cards, PayPal, Apple Pay, Google Pay and local methods). Gifts: whatever the wisher lists.
- **Naming (revised 2026-12-17)** - The payout methods page and its menu, footer and How it works entries are called "Tell granters where to send gifts". Individual entries are "payment methods" and their contents "payment details". The old name "Ways to get paid" suggested Wishpop pays wishers out, which it never does.
- **Credit history (new 2026-12-17)** - The Credits page lists the signed-in user's credit changes, newest first: what happened, the change (+/-) and the balance after it, with posted wishes linked. The purchase notification says "Your N-credit pack is in" instead of "N wish credits are ready to use", which read like the balance, and links to that list. Notifications already sent are reworded by migration 0004.
- **City field (revised 2026-12-17)** - The post form field is "City or town", with a note that the country comes from Settings. Typing another country's name shows a warning naming the country the wish will show, with a link to Settings. It never blocks posting.
- **Payment methods worldwide (revised 2026-12-17)** - Wishpop campaigns run in many countries, so the payment method list covers the Americas, Europe and the UK, Africa and the Middle East, and Asia. Worldwide: PayPal, Wise, Payoneer, bank transfer, Western Union (cash pickup), mobile money and other. Americas: Venmo, Cash App, Zelle, Interac e-Transfer, PIX, SPEI, Mercado Pago, Nequi, Yape. Europe and UK: Revolut, Bizum, MB WAY, BLIK, Swish, Vipps MobilePay, TWINT. Africa and Middle East: M-Pesa, MTN MoMo, Airtel Money, Orange Money. Asia: JazzCash, Easypaisa, UPI, Paytm, bKash, Nagad, GCash, Maya, PayNow, DANA, OVO, GoPay, PromptPay, Alipay. Each local method lists the countries it is popular in. The picker opens on the methods popular in the wisher's profile country plus the worldwide ones, and "Show all payment methods" reveals the rest grouped by region. A saved method that is not in the short list still shows as picked. Any method can be added from any country.
- **Out of scope (revised)** - Stripe Connect payouts (kept at the baseline tag), automatic checking that a gift really arrived, a tip to Wishpop on gifts, currency conversion of gift amounts.

### API changes (revised)

- `POST /api/checkout/credits` creates a Paddle transaction for a pack and returns its id for the overlay checkout.
- `POST /api/checkout/credits/confirm` reads a transaction back from Paddle and runs the same idempotent fulfilment as the webhook.
- `POST /api/paddle/webhook` receives Paddle notifications, verified with the `Paddle-Signature` header.
- Removed: `/api/checkout/grant`, `/api/connect/*`, `/api/stripe/webhook`, `/checkout/return`.
- Gifts and payout methods use Server Actions only.

### Data changes (revised)

`supabase/migrations/0006_more_payment_methods.sql` (2026-12-17) adds the new values to the `payout_kind` enum. No rows change.

`supabase/migrations/0002_direct_gifts_paddle.sql`: new `payout_methods` table and `payout_kind` enum, `grants` rebuilt around the `gift_status` enum (`pledged`, `sent`, `received`, `not_received`, `expired`, `cancelled`), `credit_purchases.provider_ref` and `provider`, `stripe_events` renamed `payment_events`, `profiles.stripe_account_id` and `payouts_enabled` dropped. New server-only functions: `pledge_gift`, `gift_payout_methods`, `mark_gift_sent`, `cancel_gift`, `confirm_gift`, `apply_gift_received`, `admin_resolve_gift`, `expire_pledges`, `fail_credit_purchase`.

### Acceptance criteria (revised)

4. **(revised)** A user with no payout method cannot publish and is sent to add one first; a user in any country with a payout method and a credit can publish.
5. **(revised)** Paying for the Popular pack in Paddle sandbox adds exactly 10 credits, even if Paddle delivers the webhook twice and the confirm endpoint also runs.
6. **(revised)** A $50 pledge on a $50 wish blocks other pledges; marking it sent and the wisher confirming it makes the wish `granted` with $50 raised and one supporter.
11. **(new)** A signed-out visitor, or a signed-in user without an open gift on the wish, never receives the wisher's payout details in any response.
12. **(new)** A pledge older than 48 hours that was not marked sent no longer holds its share, and the next pledge can take it.
13. **(new)** "Not received" puts the gift in the admin queue; resolving it as received counts it toward the wish exactly once.
14. **(new)** A granter cannot pledge on their own wish.
