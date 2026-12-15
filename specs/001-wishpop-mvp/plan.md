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
