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
- [ ] T8 Run migration on the Supabase project (needs project keys)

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
- [ ] T19 Stripe dashboard setup and a real test event (needs Stripe account)

## Phase 5: Admin
- [x] T20 Admin panel
- [ ] T21 Deploy to Vercel

## Phase 6: Quality
- [x] T22 Unit tests (fees, countries, redirects)
- [x] T23 Database tests on PGlite
- [x] T24 Playwright e2e on mobile and desktop
- [x] T25 QA review fixes: open redirect, over-funding, stuck remainders, admin moderation, rate limits
- [ ] T26 End-to-end run against real Supabase and Stripe test mode (needs keys)
