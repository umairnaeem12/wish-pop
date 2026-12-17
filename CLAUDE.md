# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

Wishpop is a wish-granting platform: wishers post a wish (costs 1 credit), granters pledge and pay the wisher directly through the wisher's own payout method. Wishpop never holds gift money. Credit packs are sold through Paddle (Merchant of Record). The earlier Stripe Connect version lives at git tag `stripe-connect-baseline`; anything mentioning Stripe, `grants` checkout sessions or Connect is legacy.

Product spec, plan and task list: `specs/001-wishpop-mvp/`. A new feature gets the next numbered folder with its own `spec.md`, `plan.md` and `tasks.md` (as `specs/002-email-templates-and-resend/` did). Changes to a shipped flow are added as a dated "Amendment" section in the owning spec (see the 2026-12-16 direct gifts / Paddle amendment). Setup for Supabase, Paddle and Vercel: `docs/SETUP.md`.

## Commands

```bash
npm run dev          # Next dev server on :3000 (Turbopack)
npm run build
npm run lint         # eslint (flat config, next core-web-vitals + typescript)
npm run typecheck    # tsc --noEmit
npm run test         # vitest unit tests (src/**/__tests__/*.test.ts and .test.tsx), no vitest config file
npm run test:db      # applies every supabase/migrations/*.sql (sorted) to in-memory PGlite and asserts credit/gift/report/RLS rules
npm run test:e2e     # Playwright; start `npm run dev` first (no webServer block)
```

Single tests:

```bash
npx vitest run src/lib/__tests__/money.test.ts
npx vitest run -t "grantAmountProblem"
npx playwright test e2e/wish.e2e.ts --project=desktop
npx playwright test -g "credits checkout needs a session"
```

- `test:db` has no filter flag. Each case in `scripts/test-db.mjs` runs inside `begin`/`rollback`; Supabase's `auth`, `storage` and roles are stubbed at the top of that file, and `auth.uid()` reads the `test.uid` setting.
- E2E files end in `.e2e.ts` so vitest ignores them. Two projects: `mobile` (375px) and `desktop`; `flow.e2e.ts` (the full signed-in money story, serial) runs on desktop only.
- E2E runs against the **real Supabase project** in the env files: `e2e/global-setup.ts` creates `e2e-<role>-<runId>@example.com` users (wisher, granter, admin, seed) plus a seed wish and deletes them on teardown. If a run is interrupted, clean up with `node scripts/cleanup-e2e.mjs`.
- The `consoleErrors` fixture in `e2e/fixtures.ts` is automatic: any console error fails the test. Add genuinely harmless noise to `BENIGN_CONSOLE` with a comment explaining it.
- `e2e/screenshots.e2e.ts` runs in every full `test:e2e` on both projects and writes full-page PNGs named `<project>-<page>.png` to `screenshots/` (gitignored; override with `SCREENSHOT_DIR`). Skip it with `--grep-invert screenshot`.

## Architecture

**Next.js 16 App Router, React 19, Tailwind 4, Supabase, Paddle.** Path alias `@/*` maps to `src/*`. Middleware is `src/proxy.ts` (Next 16 renamed middleware to proxy): it refreshes the Supabase session, redirects signed-out users away from `/dashboard`, `/wishes/new`, `/payouts`, `/settings`, `/admin`, and rescues auth `code`/`token_hash` links that land on the wrong path. Its matcher excludes `/api/paddle/webhook`.

**Demo mode.** `src/lib/env.ts` exports `isSupabaseReady` / `isPaddleReady`. Without Supabase keys the app runs on `src/lib/demo-data.ts`, and data functions in `src/lib/data.ts` and server actions short-circuit on `!isSupabaseReady`. Keep that branch working when adding data access. `envProblems()` drives the red setup banner in the header and names the misconfigured variable without printing its value; add a check there when introducing a new env var.

**Three Supabase clients** (`src/lib/supabase/`): `browser.ts`, `server.ts` (cookie session, respects RLS) and `admin.ts` (secret key, bypasses RLS, `server-only`). Identity comes from `getViewer()` in `src/lib/auth.ts` (verified JWT claims via `getClaims()`, profile loaded with the admin client, wrapped in React `cache`). Use `requireViewer(next)` / `requireAdmin()` in pages. Banned users lose admin powers and most actions check `profile.is_banned`.

**All money and credit state changes happen inside Postgres functions.** Tables are `revoke all` from `anon`/`authenticated`, and the mutating RPCs (`post_wish`, `pledge_gift`, `mark_gift_sent`, `confirm_gift`, `cancel_gift`, `complete_credit_purchase`, `refund_credit_purchase`, `report_wish`, `submit_thank_you`, `admin_adjust_credits`, ...) take an explicit user id and are executable only by `service_role`. The pattern in every Server Action:

1. `getViewer()` and ban check,
2. validate `FormData` with zod (`textField()` from `src/lib/text-field.ts` for trimmed strings),
3. `createAdminClient().rpc(...)` passing `viewer.id`,
4. map the error code the function raises (e.g. `no_credits`, `own_wish`, `fully_reserved`) to friendly copy in a local `ERRORS` map,
5. `revalidatePath` every page that shows the data.

Business rules therefore live in SQL, not TypeScript. A schema or rule change means a new numbered migration in `supabase/migrations/` (later files `create or replace` earlier functions, so read the newest definition) plus cases in `scripts/test-db.mjs`, and new functions need the matching `revoke execute ... grant execute ... to service_role` block. Payout details are only ever read through `gift_payout_methods`, which reveals them to a granter with an open pledge.

**Credit purchase flow (Paddle).**
`POST /api/checkout/credits` prices the pack server-side (`CREDIT_PACKS` in `src/lib/config.ts`), creates a Paddle transaction with a non-catalog item and `custom_data` (purchase id, user id, pack id), and inserts a pending `credit_purchases` row keyed on the transaction id. The browser opens the Paddle.js overlay (`src/components/credits/paddle-client.ts`). Two paths then fulfil, both through `fulfilTransaction()` in `src/lib/credit-fulfil.ts`:
- `POST /api/checkout/credits/confirm` after `checkout.completed` (enough on localhost),
- `POST /api/paddle/webhook` (signature verified in `src/lib/paddle-service.ts`, idempotent via a `payment_events` insert).

`fulfilTransaction` re-checks custom data, USD currency, item amount and totals (discounts are rejected, tax-inclusive is allowed) and flags mismatches to admins once. `complete_credit_purchase` only flips a non-paid row, so double fulfilment is impossible. The browser can never add credits. Sandbox vs production is inferred from key prefixes (`test_`/`live_`, `pdl_sdbx_apikey_`/`pdl_live_apikey_`), not a separate setting.

**Gift flow** (no money touches Wishpop): granter pledges (`pledge_gift` reserves part of the wish for `PLEDGE_HOURS`), sees the wisher's payout methods, marks it sent; the wisher confirms receipt from the dashboard, which fills the progress jar. Disputed and pending gifts surface in `/admin/gifts`. Amount rules (min gift, cannot leave less than the minimum behind) are mirrored in `src/lib/money.ts` for UI hints, but the database is authoritative and returns the open amount in the error `DETAIL`.

**Email** (spec 002). Templates live in `src/emails/`, all on `src/emails/components/layout.tsx`. `sendEmail()` in `src/lib/email/send.ts` never throws, and without `RESEND_API_KEY`/`EMAIL_FROM` it logs the email to the console instead of sending. Gift emails come from `notifications` rows: `claim_notification_emails` claims pending gift rows once (skipping opted-out and banned users), and `deliverPendingEmails()` sends them, called through `after()` in every action that can create a gift notification. The password-changed email is sent the same way from `src/app/settings/password-actions.ts`. Supabase sends the auth emails (confirm, magic link, reset) from the exported HTML in `supabase/templates/`. Their links open `/auth/confirm`, a page whose Continue button verifies the token hash in a Server Action (works on any device, and mail scanners that GET the link cannot spend it), with `{{ .RedirectTo }}` unwrapped by `nextFromRedirect`. `sendEmail` never sends to reserved test domains such as the `@example.com` e2e users; run `npm run email:export` after changing those templates and paste them into Supabase again. In development, `/dev/emails` lists every template from `EMAIL_PREVIEWS` in `src/emails/index.tsx` and renders each with sample data (404 in production); register new templates there.

**Tunables** (packs, min/max wish, min gift, pledge hours, reports-to-hide threshold, categories, payout kinds) live in `src/lib/config.ts`. Some are also passed into RPCs as parameters, so check the SQL when changing one.

**UI.** Cartoon design system: tokens in `src/app/globals.css` (thick ink outlines, hard offset shadows, Fredoka headings, Nunito body), primitives in `src/components/ui/`, mascot `src/components/poppy.tsx`, animation via `motion/react` and `canvas-confetti`. Pages must not scroll horizontally at 375px; e2e asserts this with `expectNoHorizontalOverflow`.

## Environment

Variables are listed with their sources in `README.md`. `.env*` files hold real keys and must not be read or printed. `NEXT_PUBLIC_*` values are baked in at build time.
