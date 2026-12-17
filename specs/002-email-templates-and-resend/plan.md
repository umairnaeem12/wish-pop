# Plan for Spec 002

Three phases run in parallel against the shared contract below, then phase 4 joins them.

## Shared contract

- Packages: `resend`, `@react-email/components`, `@react-email/render`.
- Env: `RESEND_API_KEY` (server only, `re_...`), `EMAIL_FROM` (`Name <address>`), plus the existing `NEXT_PUBLIC_SITE_URL` and `NEXT_PUBLIC_SUPPORT_EMAIL`.
- `src/lib/email/send.ts` (server only):
  `sendEmail({ to, subject, react, headers? }): Promise<{ ok: true; id: string | null } | { ok: false; error: string }>`.
  Never throws. Without `RESEND_API_KEY` or `EMAIL_FROM` it logs the subject, recipient and plain text to the console and returns `{ ok: true, id: null }`. Renders plain text alongside HTML.
- `src/emails/` holds the templates, all on `src/emails/components/layout.tsx`:
  - `confirm-signup.tsx`, `magic-link.tsx`, `reset-password.tsx`: prop `url: string`. Exported to Supabase with a token hash link, `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email|recovery&next={{ .RedirectTo }}`, verified on the server so it works on any device. (Changed from `{{ .ConfirmationURL }}`, which only works in the browser that asked for it.) `nextFromRedirect` in `src/components/auth/safe-next.ts` turns RedirectTo back into a same-site path. `/auth/confirm` is a page with a Continue button (`src/app/auth/confirm/page.tsx`); its Server Action (`actions.ts`) calls `verifyOtp`, so a GET never spends the token.
  - `password-changed.tsx`: props `name: string | null`, `changedAt: string` (already formatted), `resetUrl: string`, `supportEmail: string | null`.
  - `gift-notification.tsx`: props `name: string | null`, `emoji: string`, `title: string`, `body: string | null`, `ctaLabel: string`, `ctaUrl: string`, `unsubscribeUrl: string`.
  - Each template exports a `subject` helper or constant and `PreviewProps` for the preview page.
- Logo: `public/email/poppy.png` (PNG, since Gmail blocks SVG), loaded from `siteUrl() + "/email/poppy.png"`.

## Phase 1: Templates and sender (design)

- Install the packages.
- `src/emails/components/layout.tsx` with the theme: `#fff6e6` page, `#fffdf8` card, 3px `#1d1534` border, `6px 6px 0 #1d1534` shadow, `#ff6fae` button with ink border, Fredoka then Nunito then `ui-rounded, 'Trebuchet MS', Arial` fallbacks, 600px max width, dark mode left to the client.
- The five templates above and `src/lib/email/send.ts`.
- `scripts/export-supabase-templates.mjs` (run with `npm run email:export`) writes `supabase/templates/confirm-signup.html`, `magic-link.html`, `reset-password.html`.
- Dev only preview: `src/app/dev/emails/page.tsx` lists templates, `src/app/dev/emails/[name]/route.ts` returns the rendered HTML. Both 404 in production.
- Unit tests: every template renders with its preview props, contains its link, and never contains `undefined`.

## Phase 2: Delivery pipeline (database and gift emails)

- `supabase/migrations/0005_email_delivery.sql`:
  - `profiles.email_gift_notifications boolean not null default true`.
  - `notifications.email_state text not null default 'pending'` (`pending`, `sending`, `sent`, `skipped`, `failed`), `email_attempts int not null default 0`, `emailed_at timestamptz`. Backfill every existing row to `skipped`.
  - `claim_notification_emails(p_titles text[], p_limit int)`: marks non-matching pending rows `skipped`, skips rows whose owner opted out or is banned, then claims up to `p_limit` pending or retryable failed rows (`email_attempts < 3`) with `for update skip locked`, sets them `sending`, increments attempts, and returns id, user id, recipient email (from `auth.users`), display name, title, body, link.
  - `finish_notification_email(p_id bigint, p_ok boolean)`: `sent` with `emailed_at`, or `failed`.
  - Execute revoked from `public`, `anon`, `authenticated`; granted to `service_role`.
- `src/lib/email/gift-emails.ts`: map from notification title to emoji and button label for the seven gift events; `deliverPendingEmails()` claims, renders `gift-notification.tsx`, sends, finishes. Never throws.
- Trigger: every Server Action that can create a gift notification calls `after(deliverPendingEmails)`: gift actions, dashboard gift actions, admin actions, report action.
- `src/lib/email/unsubscribe.ts`: HMAC-SHA256 of the user id keyed from `SUPABASE_SECRET_KEY` with a fixed label, `unsubscribeUrl(userId)` and `verifyUnsubscribe(userId, token)` with a constant-time compare.
- `src/app/api/email/unsubscribe/route.ts`: GET and POST.
- Settings: a "Gift emails" switch with its own Server Action.
- `scripts/test-db.mjs`: claim once under a repeat call, opt-out skipped, backfill skipped, non-gift titles skipped, retry limit, permissions.

Risky step: the backfill. If it does not run, every old notification is emailed on the first delivery. The migration does the backfill in the same file, and the database test checks it. Rollback: `update notifications set email_state = 'skipped' where email_state in ('pending','failed')` stops all sends.

## Phase 3: Account email changes

- Login form "Forgot password?" calls `resetPasswordForEmail` with `redirectTo` `/auth/callback?next=/settings?reset=1`, and shows the same "check your email" screen whether or not the address exists.
- Password change moves to a Server Action (`src/app/settings/password-actions.ts`) that updates the password with the signed-in session and then sends `password-changed.tsx` through `after()`.
- `src/lib/env.ts`: `RESEND_API_KEY` must start with `re_`; `EMAIL_FROM` must look like `Name <address>`; the banner flags a missing key only when Supabase and Paddle live keys are set.
- Docs: README env table, `docs/SETUP.md` Part 6 for Resend (domain, DNS, API key, Supabase SMTP and templates), migration 0005 in Part 1.

## Phase 4: Join and verify

- Typecheck, lint, unit, database tests.
- Screenshot every email from the preview page.
- Browser tests: preview page renders each email, Settings switch toggles, unsubscribe link turns emails off, forgot password shows the check-email screen.
