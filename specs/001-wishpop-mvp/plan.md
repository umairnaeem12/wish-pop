# Plan for Spec 001

## Phase 1: Foundation

- Next.js 16 (App Router, `src/proxy.ts` for session refresh), Tailwind 4, Motion.
- Cartoon design tokens in `src/app/globals.css`: thick ink outlines, hard offset shadows, Fredoka for headings, Nunito for body.
- Shared UI in `src/components/ui/`, mascot in `src/components/poppy.tsx`.
- Supabase clients in `src/lib/supabase/` (browser, server, admin with the secret key).
- Stripe client in `src/lib/stripe-service.ts`, API version pinned by the SDK.

## Phase 2: Database

- `supabase/migrations/0001_init.sql`: tables, enums, RLS, triggers, RPCs.
- Credits are only changed inside Postgres functions (`post_wish`, `add_credits`, `submit_thank_you`) so the balance and the ledger never drift.
- Browser clients cannot insert wishes or touch credits directly; they call RPCs.

## Phase 3: Wishes

- Landing, Explore, Wish detail, Post a wish, Dashboard.
- Server Actions for posting, reporting and thank-you notes.

## Phase 4: Money

- Credit packs: embedded Checkout, platform is the merchant.
- Grants: embedded Checkout with `payment_intent_data.transfer_data.destination` and `application_fee_amount` (destination charge without `on_behalf_of`, which is what Stripe supports for cross-border payouts).
- Webhook: raw body, `constructEvent`, `stripe_events` insert first for idempotency.
- Connect onboarding through Account Links.

Risky step: crediting credits and grants from the webhook. Both RPCs are keyed on the Checkout session id with a unique constraint, so a replayed or half-run webhook cannot double-credit. If the handler fails after the `stripe_events` insert, the row is deleted so Stripe's retry runs it again.

## Phase 5: Admin

- `/admin` guarded server-side by `profiles.is_admin`.
- Server Actions using the admin client for hide, restore, dismiss reports, ban and unban.

## Phase 7: Direct gifts and Paddle credits (amendment 2026-12-16)

- `supabase/migrations/0002_direct_gifts_paddle.sql`. Risky step: it drops `grants` and the Stripe columns. It refuses to run if any paid Stripe grant exists, so it is safe only before launch. Rollback: restore the database from backup and check out `stripe-connect-baseline`.
- `src/lib/paddle-service.ts`: one Paddle client (`@paddle/paddle-node-sdk`), sandbox or production picked from the API key prefix, webhook verification with `PADDLE_WEBHOOK_SECRET`.
- Credits: `POST /api/checkout/credits` inserts a pending `credit_purchases` row keyed on the Paddle transaction id, with the pack priced server-side as a non-catalog item and `custom_data` carrying the purchase id. The browser opens Paddle.js overlay checkout (`@paddle/paddle-js`, `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN`) with that transaction id. On `checkout.completed` the browser calls `/api/checkout/credits/confirm`, which reads the transaction from Paddle and runs `complete_credit_purchase`. The webhook does the same on `transaction.completed` and `transaction.paid`, after inserting into `payment_events` for idempotency, and fails purchases on `transaction.canceled`.
- Gifts: Server Actions in `src/app/wish/[id]/gift-actions.ts` call `pledge_gift`, `mark_gift_sent`, `cancel_gift` and `gift_payout_methods`; dashboard actions call `confirm_gift`. Payout details are fetched only through `gift_payout_methods`.
- Payout methods: `/payouts` becomes "Tell granters where to send gifts" (renamed from "Ways to get paid" on 2026-12-17), a list with add, edit and delete via Server Actions.
- Admin: `/admin/gifts` lists disputed and pending gifts with resolve actions.
- Remove `stripe`, `@stripe/*`, `src/lib/stripe-service.ts`, `src/lib/fulfil.ts`, the Connect routes, `checkout-modal.tsx`, and the payout country list.
- Copy: landing, how it works, FAQ, terms, privacy, README and `docs/SETUP.md` describe direct gifts and Paddle.

## Phase 8: Payment methods worldwide (amendment 2026-12-17)

- `supabase/migrations/0006_more_payment_methods.sql`: `alter type public.payout_kind add value if not exists` for each new method. Enum values cannot be dropped, so rollback means hiding a method in `PAYOUT_KINDS`.
- `src/lib/config.ts`: each `PAYOUT_KINDS` entry gains `region` and `countries` (ISO codes). Worldwide methods have neither. `payoutKindsFor(country)` splits the list into popular here, worldwide and the rest by region.
- `src/components/payouts/payout-methods.tsx`: the picker shows popular and worldwide first, with a "Show all payment methods" toggle. `/payouts` passes the profile country.
- `/how-it-works#get-paid` lists every method grouped by region. Copy that named Pakistani methods now names a worldwide mix.
- Tests: config unit tests for the country split, a `test:db` case saving a new kind, e2e for the picker and the grouped list.

