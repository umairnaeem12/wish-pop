# Tasks for Spec 002

## Phase 1: Templates and sender
- [x] T1 Install resend and React Email
- [x] T2 Shared layout in the site theme, PNG logo
- [x] T3 Confirm signup, magic link and reset password templates
- [x] T4 Password changed and gift notification templates
- [x] T5 sendEmail with console fallback
- [x] T6 Export Supabase templates script
- [x] T7 Dev preview pages
- [x] T8 Template unit tests

## Phase 2: Delivery pipeline
- [x] T9 Migration 0005: preference, delivery state, backfill, claim and finish functions
- [x] T10 Gift email delivery and title mapping
- [x] T11 Trigger delivery after gift, dashboard, admin and report actions
- [x] T12 Signed unsubscribe links and route
- [x] T13 Gift emails switch in Settings
- [x] T14 Database tests for delivery

## Phase 3: Account email changes
- [x] T15 Forgot password uses the reset email
- [x] T16 Password change Server Action and password changed email
- [x] T17 Env checks for RESEND_API_KEY and EMAIL_FROM
- [x] T18 README and SETUP: Resend, SMTP, templates, migration 0005

## Phase 4: Join and verify
- [x] T19 Browser tests for previews, settings switch, unsubscribe and forgot password (the settings and unsubscribe ones need T21's migration to pass)
- [x] T20 Screenshots of every email
- [x] T22 Account email links work on any device (token hash links to /auth/confirm, browser tests)
- [x] T23 Continue step on /auth/confirm so mail scanners cannot spend the link
- [x] T24 sendEmail never sends to reserved test domains
- [x] T21a [HUMAN] Run migrations 0004 and 0005 on Supabase
- [ ] T21 [HUMAN] Resend domain, API key, sender; paste SMTP and templates into Supabase
