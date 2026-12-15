# Wishpop

Post a wish. Pop a wish.

Wishpop is an international wish-granting platform. People who need a hand ("wishers") post a wish with their story and the amount it costs. People who can give ("granters") pay for it in full or in part. The gift goes straight to the wisher's own Stripe payout account, and Wishpop keeps a 5% platform fee.

Posting a wish costs one credit. New users get one free credit, and packs start at $1 for 3 wishes.

The full product spec is in [specs/001-wishpop-mvp/spec.md](specs/001-wishpop-mvp/spec.md). Step-by-step setup for Supabase, Stripe and Vercel is in [docs/SETUP.md](docs/SETUP.md).

## Stack

| Layer | Tool |
|---|---|
| Framework | Next.js 16 (App Router, `src/proxy.ts`) with React 19 |
| Styling | Tailwind CSS 4, custom cartoon design tokens in `src/app/globals.css` |
| Animation | Motion (`motion/react`) and canvas-confetti |
| Database, auth, storage | Supabase (Postgres with RLS, Auth, Storage) |
| Payments | Stripe Checkout (embedded) and Stripe Connect |
| Hosting | Vercel |
| Tests | Vitest for unit tests, PGlite for database tests |

## How money moves

| Flow | Who pays | Where it goes |
|---|---|---|
| Credit pack | Wisher pays $1, $3 or $5 | Wishpop's Stripe balance |
| Grant | Granter pays gift + 5% fee + processing | Gift goes to the wisher's connected account; fee and processing stay with Wishpop |

A $50 gift charges the granter $54.38: $50.00 for the wisher, $2.50 Wishpop fee, and $1.88 processing that covers Stripe's card cost. The wisher always receives the full $50.

Credits and grants are confirmed by the Stripe webhook and again when the payer returns to the site. Both paths call the same database functions, which only change a pending row once, so nothing is ever credited twice.

## Run it locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. Without any keys the app runs in **demo mode** with sample wishes so you can review the design. To go live, follow [docs/SETUP.md](docs/SETUP.md) and add the environment variables below.

To receive Stripe webhooks locally, install the Stripe CLI and run:

```bash
stripe listen --forward-to localhost:3000/api/stripe/webhook --forward-connect-to localhost:3000/api/stripe/webhook
```

Use the `whsec_...` secret it prints as both `STRIPE_WEBHOOK_SECRET` and `STRIPE_CONNECT_WEBHOOK_SECRET` while developing.

## Environment variables

Set these in a local env file for development (Next.js reads `.env.local`) and in Vercel for deployments. Never commit secret values.

| Name | Where to find it | Public? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase > Project Settings > API > Project URL | yes |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase > Project Settings > API Keys > Publishable key (`sb_publishable_...`) or the legacy `anon` key | yes |
| `SUPABASE_SECRET_KEY` | Supabase > Project Settings > API Keys > Secret key (`sb_secret_...`) or the legacy `service_role` key | **no** |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe > Developers > API keys > Publishable key (`pk_test_...` / `pk_live_...`) | yes |
| `STRIPE_SECRET_KEY` | Stripe > Developers > API keys > Secret key (`sk_test_...` / `sk_live_...`) | **no** |
| `STRIPE_WEBHOOK_SECRET` | Signing secret of the "Your account" webhook endpoint (`whsec_...`) | **no** |
| `STRIPE_CONNECT_WEBHOOK_SECRET` | Signing secret of the "Connected accounts" webhook endpoint (`whsec_...`) | **no** |
| `NEXT_PUBLIC_SITE_URL` | Your public URL, for example `https://wishpop.com`. Used in Stripe return links | yes |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no output |
| `npm run test` | Unit tests (fees, payout countries, formatting) |
| `npm run test:db` | Runs the migration on an in-memory Postgres and checks credits, grants, reports and permissions |
| `npm run test:e2e` | Playwright browser tests on phone and desktop sizes (start `npm run dev` first) |

## Project structure

```
src/
  app/
    page.tsx                  Landing page
    explore/                  Browse and filter wishes
    wish/[id]/                Wish detail, grant panel, report, thank-you note
    wishes/new/               Post a wish (spends 1 credit)
    credits/                  Credit packs and purchase result
    payouts/                  Stripe Connect onboarding for wishers
    dashboard/                The user's wishes, gifts, credits and notifications
    settings/                 Name, country, bio
    admin/                    Admin panel: overview, reports, wishes, users, payments
    login/ signup/ auth/      Supabase auth pages and callbacks
    api/checkout/credits      Creates an embedded Checkout session for a credit pack
    api/checkout/grant        Creates an embedded Checkout session for a gift (destination charge + 5% fee)
    api/connect/              Connect onboarding and Express dashboard links
    api/stripe/webhook        Stripe webhook receiver (idempotent)
  components/                 Cartoon UI, Poppy the mascot, feature components
  lib/
    config.ts                 Credit packs, fee rate, categories, payout countries
    money.ts                  Fee and processing math
    fulfil.ts                 Shared payment confirmation used by the webhook and return pages
    supabase/                 Browser, server and admin clients
    stripe-service.ts         The one Stripe client
  proxy.ts                    Refreshes the Supabase session and guards private pages
supabase/migrations/          Database schema, RLS policies and functions
scripts/test-db.mjs           Database tests
specs/001-wishpop-mvp/        Spec, plan and task list
docs/SETUP.md                 Setup and launch checklist
```

## Payout countries

Wishers can receive payouts at launch in: United States, Canada, United Kingdom, Switzerland, Austria, Belgium, Bulgaria, Croatia, Cyprus, Czech Republic, Denmark, Estonia, Finland, France, Germany, Greece, Hungary, Iceland, Ireland, Italy, Latvia, Liechtenstein, Lithuania, Luxembourg, Malta, Netherlands, Norway, Poland, Portugal, Romania, Slovakia, Slovenia, Spain and Sweden.

Granters can pay from anywhere. To open payouts in another country, confirm with Stripe that your platform can pay connected accounts there, then add its two-letter code to `PAYOUT_COUNTRIES` in `src/lib/config.ts`.
