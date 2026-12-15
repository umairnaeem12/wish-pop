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
