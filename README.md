# Wishpop

Post a wish. Pop a wish.

Wishpop is an international wish-granting platform. People who need a hand ("wishers") post a wish with their story and the amount it costs. People who can give ("granters") pledge all or part of it and send the money straight to the wisher through one of the wisher's own payout methods (PayPal, Wise, Payoneer, bank transfer, JazzCash, Easypaisa, UPI, mobile money and more). Wishpop never holds gift money and takes no fee on gifts.

Posting a wish costs one credit. New users get one free credit, and packs start at $3 for 10 wishes. Credit packs are sold through Paddle, which acts as reseller and Merchant of Record.

The full product spec is in [specs/001-wishpop-mvp/spec.md](specs/001-wishpop-mvp/spec.md). Step-by-step setup for Supabase, Paddle and Vercel is in [docs/SETUP.md](docs/SETUP.md). The earlier Stripe Connect version is kept at the git tag `stripe-connect-baseline`.

## Stack

| Layer | Tool |
|---|---|
| Framework | Next.js 16 (App Router, `src/proxy.ts`) with React 19 |
| Styling | Tailwind CSS 4, custom cartoon design tokens in `src/app/globals.css` |
| Animation | Motion (`motion/react`) and canvas-confetti |
| Database, auth, storage | Supabase (Postgres with RLS, Auth, Storage) |
| Credit payments | Paddle Billing: overlay checkout with Paddle.js, server calls with `@paddle/paddle-node-sdk` |
| Email | Resend (API for Wishpop emails, SMTP for Supabase auth emails), templates built with React Email |
| Hosting | Vercel |
| Tests | Vitest for unit tests, PGlite for database tests |

## How money moves

| Flow | Who pays | Where it goes |
|---|---|---|
| Credit pack | Wisher pays $1, $3 or $5 through Paddle checkout | Paddle collects it, handles sales tax and VAT, and pays Wishpop out |
| Gift | Granter sends any amount in any currency | Straight to the wisher's own account, outside Wishpop |

How a credit purchase is confirmed:

1. `POST /api/checkout/credits` prices the pack on the server, creates a Paddle transaction, and records a pending purchase keyed on the transaction id.
2. The browser opens the Paddle overlay with that transaction id.
3. When Paddle.js reports `checkout.completed`, the browser calls `POST /api/checkout/credits/confirm`, which reads the transaction back from Paddle and credits the pack.
4. Paddle also sends `transaction.paid` and `transaction.completed` to `POST /api/paddle/webhook`, which runs the same check.

Both paths call one database function that only flips a pending purchase once, so a pack is never credited twice. The browser alone can never add credits.

## Run it locally

```bash
npm install
npm run dev
```

Open http://localhost:3000. Without any keys the app runs in **demo mode** with sample wishes so you can review the design. To go live, follow [docs/SETUP.md](docs/SETUP.md) and add the environment variables below.

On localhost the confirm endpoint credits purchases without the webhook. To test the webhook too, expose your dev server with a tunnel and point a Paddle sandbox notification destination at it (see [docs/SETUP.md](docs/SETUP.md), Part 2).

## Environment variables

Set these in `.env.local` for development and in Vercel for deployments. Never commit secret values. The header shows a red setup banner naming any variable that looks wrong (it never prints the value).

```bash
NEXT_PUBLIC_SUPABASE_URL=https://abcdefghijklmnopqrst.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
SUPABASE_SECRET_KEY=sb_secret_...
NEXT_PUBLIC_PADDLE_CLIENT_TOKEN=test_...
PADDLE_API_KEY=pdl_sdbx_apikey_...
PADDLE_WEBHOOK_SECRET=pdl_ntfset_...
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_SUPPORT_EMAIL=help@example.com
RESEND_API_KEY=re_...
EMAIL_FROM=Wishpop <hello@your-domain.com>
```

| Name | Where to find it | Public? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase > Project Settings > API > Project URL | yes |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase > Project Settings > API Keys > Publishable key (`sb_publishable_...`) or the legacy `anon` key | yes |
| `SUPABASE_SECRET_KEY` | Supabase > Project Settings > API Keys > Secret key (`sb_secret_...`) or the legacy `service_role` key | **no** |
| `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN` | Paddle > Developer tools > Authentication > Client-side tokens (`test_...` in sandbox, `live_...` in live) | yes |
| `PADDLE_API_KEY` | Paddle > Developer tools > Authentication > API keys (`pdl_sdbx_apikey_...` in sandbox, `pdl_live_apikey_...` in live) | **no** |
| `PADDLE_WEBHOOK_SECRET` | Secret key of your notification destination in Paddle (`pdl_ntfset_...`) | **no** |
| `NEXT_PUBLIC_SITE_URL` | Your public URL, for example `https://wishpop.com` | yes |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | The address shown on legal pages, the footer and every email | yes |
| `RESEND_API_KEY` | Resend > API Keys, with Sending access (`re_...`). Leave empty locally to print emails to the console | **no** |
| `EMAIL_FROM` | The sender, a name and an address on your verified Resend domain, for example `Wishpop <hello@your-domain.com>` | yes |

The client token and API key must come from the same Paddle environment. Sandbox or live is picked from their prefixes, so there is no separate setting.

Email needs both `RESEND_API_KEY` and `EMAIL_FROM`. Without them every Wishpop email (password changed, gift updates) is printed to the server console instead, and the setup banner only asks for them once live Paddle keys are in or one of the two is set. Supabase's own auth emails go through Resend SMTP, set up in the Supabase dashboard (see [docs/SETUP.md](docs/SETUP.md), Part 6).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no output |
| `npm run test` | Unit tests |
| `npm run test:db` | Runs the migrations on an in-memory Postgres and checks credits, gifts, reports and permissions |
| `npm run email:export` | Renders the account email templates to `supabase/templates/*.html` for pasting into Supabase |
| `npm run test:e2e` | Playwright browser tests on phone and desktop sizes (start `npm run dev` first) |

## Project structure

```
src/
  app/
    page.tsx                  Landing page
    explore/                  Browse and filter wishes
    wish/[id]/                Wish detail, gift pledges, report, thank-you note
    wishes/new/               Post a wish (spends 1 credit)
    credits/                  Credit packs and the Paddle overlay checkout
    payouts/                  Tell granters where to send gifts (the wisher's payment methods)
    dashboard/                The user's wishes, gifts, credits and notifications
    settings/                 Name, country, bio
    admin/                    Admin panel: overview, reports, wishes, users, gifts
    login/ signup/ auth/      Supabase auth pages and callbacks
    api/checkout/credits      Creates a Paddle transaction for a credit pack
    api/checkout/credits/confirm  Reads a transaction back from Paddle and credits it
    api/paddle/webhook        Paddle notification receiver (signed, idempotent)
  components/                 Cartoon UI, Poppy the mascot, feature components
  lib/
    config.ts                 Credit packs, payout kinds, categories
    credit-fulfil.ts          Shared credit fulfilment used by the confirm endpoint and the webhook
    paddle-service.ts         The one Paddle client, webhook verification, error hints
    env.ts                    Environment variables and the setup checks
    supabase/                 Browser, server and admin clients
  proxy.ts                    Refreshes the Supabase session and guards private pages
supabase/migrations/          Database schema, RLS policies and functions
scripts/test-db.mjs           Database tests
specs/001-wishpop-mvp/        Spec, plan and task list
docs/SETUP.md                 Setup and launch checklist
```
