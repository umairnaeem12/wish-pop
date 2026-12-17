# Tasks for Spec 001

## Phase 1: Foundation
- [x] T1 Scaffold Next.js 16 + Tailwind 4 + Motion
- [x] T2 Design tokens and UI primitives
- [x] T3 Poppy mascot
- [x] T4 Supabase clients and session proxy
- [x] T5 Stripe service

## Phase 2: Database
- [x] T6 Migration: tables, enums, RLS
- [x] T7 RPCs: post_wish, add_credits, record_grant_payment, report_wish, submit_thank_you
- [x] T8 Run migration on the Supabase project (needs project keys)

## Phase 3: Wishes
- [x] T9 Landing page
- [x] T10 Explore page
- [x] T11 Wish detail page
- [x] T12 Post a wish flow
- [x] T13 Dashboard
- [x] T14 Auth pages and callback

## Phase 4: Money
- [x] T15 Credit pack checkout
- [x] T16 Grant checkout with 5% fee
- [x] T17 Stripe webhook
- [x] T18 Connect payout onboarding
- [x] ~~T19 Stripe dashboard setup and a real test event (needs Stripe account)~~ (dropped: Stripe replaced by the 2026-12-16 amendment)

## Phase 5: Admin
- [x] T20 Admin panel
- [ ] T21 Deploy to Vercel

## Phase 6: Quality
- [x] T22 Unit tests (fees, countries, redirects)
- [x] T23 Database tests on PGlite
- [x] T24 Playwright e2e on mobile and desktop
- [x] T25 QA review fixes: open redirect, over-funding, stuck remainders, admin moderation, rate limits
- [x] ~~T26 End-to-end run against real Supabase and Stripe test mode (needs keys)~~ (replaced by T36)

## Phase 7: Direct gifts and Paddle credits (amendment 2026-12-16)
- [x] T27 Migration 0002: payout methods, gift lifecycle, Paddle purchase columns
- [x] T28 Paddle service, credit checkout, confirm endpoint and webhook
- [x] T29 Ways to get paid page and posting guard
- [x] T30 Grant flow: pledge, payout details, mark sent, cancel
- [x] T31 Dashboard: confirm received or not received, my gifts
- [x] T32 Admin: disputed gifts queue and stats
- [x] T33 Remove Stripe code, payout country list and fee math
- [x] T34 Copy and legal pages for direct gifts
- [x] T35 Unit, database and e2e tests for the new flows
- [x] T36 Run migration 0002 on Supabase and a Paddle sandbox purchase end to end
- [x] T37 Rename "Ways to get paid" to "Tell granters where to send gifts" in UI copy, tests and docs
- [x] T38 Credit history on the Credits page, clearer purchase notification (migration 0004)
- [x] T39 "City or town" field with a warning when a country is typed
- [x] T40 Run migration 0004 on Supabase

## Phase 8: Payment methods worldwide (amendment 2026-12-17)
- [x] T41 Migration 0006: new payout kinds
- [x] T42 Payout kinds with regions and countries, country-first picker
- [x] T43 How it works list by region and worldwide copy
- [x] T44 Unit, database and e2e tests
- [x] T45 Run migration 0006 on Supabase (HUMAN)

