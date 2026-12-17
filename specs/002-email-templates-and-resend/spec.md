# Spec 002: Email templates and Resend

## Summary

Wishpop only tells people about gifts inside the app, so a wisher who does not open the site never learns a gift was sent, and a granter never hears that their gift went missing. This spec adds email: one branded design that matches the site, account emails sent by Supabase through Resend, and gift emails sent by Wishpop through the Resend API, with an opt-out.

## Scope

### In scope

- One email design in the site theme: cream background, white card with a thick ink outline and hard offset shadow, bubblegum button, Fredoka headings and Nunito body with rounded fallbacks, the Poppy star logo, a footer with the support email.
- Account emails sent by Supabase over Resend SMTP: confirm email, magic sign-in link, reset password.
- A password changed security email, sent by Wishpop.
- Gift emails for seven events: gift promised, gift on its way, wish granted, gift arrived, gift not received, promise released, wish under review.
- A "Gift emails" on/off setting, and an unsubscribe link in every gift email that works in one click.
- Local development without a Resend key: emails are printed to the server console instead of sent.
- A preview page for every email in development.

### Out of scope (later specs)

- A reminder before a 48 hour promise runs out (needs a scheduled job).
- Admin alert emails and digests.
- Emails for credit purchases and refunds (Paddle already emails a receipt and a refund notice).
- Marketing or newsletter email.
- Languages other than English.

## Behaviour

### Account emails

- Signing up with email and password sends "Confirm your email". The link signs the person in.
- "Email me a link" on the login page sends "Your sign-in link".
- "Forgot password?" sends "Reset your password", a separate email from the sign-in link. Its link signs the person in and opens Settings at the new password form. If the address has no account, the page still says a link was sent, so it never reveals who has an account.
- Changing the password in Settings sends "Your password was changed", naming when it happened and telling the person to reset it and contact support if it was not them.
- Every account email link works on any device or browser, including a phone opening an email that was requested on a laptop. A used or expired link goes to the login page with a message saying so.
- Opening an account email link shows a page with a Continue button, and the one-time link is used only when the person taps it. Mail security scanners that open every link therefore cannot use it up. A double tap still signs the person in.
- Emails to reserved test domains (example.com, .test, .invalid and similar) are logged and never sent, so test runs cannot bounce mail from the real sending domain.
- Account emails always send. They cannot be turned off.

### Gift emails

- Each of the seven events emails the person it concerns, using the same words as the in-app notification, plus a button to the relevant page.
- A person gets at most one email per notification, even if two servers try to send at once.
- A person who turned gift emails off still gets the in-app notification, but no email.
- Notifications created before this spec ships are never emailed.
- Admin notifications and credit purchase notifications are never emailed.
- If sending fails, the notification is kept and sending is retried up to 3 times. A failed email never fails the action that caused it.
- Every gift email carries an unsubscribe link and the one-click unsubscribe header. Opening the link shows a page asking to confirm, and gift emails turn off only when the person presses the button, because mail scanners open links on their own. The one-click unsubscribe from the mail app turns them off straight away. The confirmation page links to Settings to turn them back on.

### Sender

- Every email comes from one configured sender with a display name, for example `Wishpop <hello@example.com>`. Wishpop never invents a sender address.
- Without a Resend key the app still works: emails are logged to the console and the setup banner names the missing variable only when other live keys are present.

## API changes

- `GET /api/email/unsubscribe?u=<user>&t=<token>` opens a page asking to confirm. Nothing changes until the person confirms.
- `POST /api/email/unsubscribe?u=<user>&t=<token>` does the same for one-click unsubscribe from the mail app.
- The token is a signature of the user id. A wrong or missing token changes nothing.

## Data changes

- `profiles.email_gift_notifications`, on by default.
- `notifications` gains an email delivery state (pending, sent, skipped, failed), an attempt count and the time it was emailed. Existing rows are marked skipped.
- New server-only database functions to claim pending notifications for sending and to record the result.

## Acceptance criteria

1. Every email renders in the site theme with the logo, a working button link and the support email, and never shows "undefined" or an empty name.
2. The reset password email is a different email from the sign-in link and opens Settings at the password form.
3. Changing the password sends exactly one "Your password was changed" email to that account.
4. Each of the seven gift events produces exactly one email to the right person, with the notification's words and link.
5. Two deliveries running at the same moment send each email once.
6. With gift emails off, no gift email is sent and the notification still appears in the app.
7. Notifications that existed before migration 0005 are never emailed.
8. Opening the unsubscribe link changes nothing until the person confirms; confirming with a valid token turns gift emails off; a wrong token changes nothing. The one-click POST with a valid token turns them off.
9. With no Resend key, every send is logged to the console and no action fails.
10. Tests never send email to a real address.
