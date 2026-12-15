# Wishpop setup and launch guide

Steps marked **[HUMAN]** need you in a dashboard. Everything else is already in the code. Do the whole guide in **test mode** first, then repeat the Stripe parts in live mode before launch.

Dashboards move menus around from time to time. If a menu name below has changed, search the dashboard for the setting's name.

---

## Part 1: Supabase

1. **[HUMAN] Create a project** at https://supabase.com/dashboard. Pick the region closest to most of your users. Save the database password somewhere safe.

2. **[HUMAN] Run the migration.** Pick one:
   - **SQL editor:** open **SQL Editor > New query**, paste all of `supabase/migrations/0001_init.sql`, and click **Run**. It should finish with "Success. No rows returned".
   - **Supabase CLI:** `npx supabase login`, `npx supabase link --project-ref <your-project-ref>`, then `npx supabase db push`.

   This creates the tables, security rules, money functions and the `wish-images` storage bucket.

3. **[HUMAN] Copy the keys** from **Project Settings > API Keys**:
   - Project URL into `NEXT_PUBLIC_SUPABASE_URL`
   - Publishable key into `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - Secret key into `SUPABASE_SECRET_KEY` (server only, never share it)

4. **[HUMAN] Set the auth URLs** in **Authentication > URL Configuration**:
   - **Site URL:** `http://localhost:3000` for now (change it to your real domain in Part 3)
   - **Redirect URLs:** add all of these
     - `http://localhost:3000/auth/callback`
     - `http://localhost:3000/auth/confirm`
     - `https://<your-domain>/auth/callback`
     - `https://<your-domain>/auth/confirm`
     - `https://*-<your-vercel-team>.vercel.app/auth/callback` (for Vercel preview deployments)

5. **[HUMAN] Email settings** in **Authentication > Sign In / Providers > Email**: keep **Confirm email** on. For real launch, set up a custom SMTP sender under **Authentication > Emails > SMTP Settings**. The built-in sender is rate limited and only meant for testing.

6. **[HUMAN] Google sign-in (optional but recommended):**
   1. In Google Cloud Console, create an OAuth client of type **Web application**.
   2. Authorized redirect URI: `https://<your-project-ref>.supabase.co/auth/v1/callback`.
   3. In Supabase **Authentication > Sign In / Providers > Google**, turn it on and paste the client ID and secret.

7. **[HUMAN] Make yourself an admin.** Sign up on the site first, then run this in the SQL editor with your email:

   ```sql
   update public.profiles
   set is_admin = true
   where id = (select id from auth.users where email = 'you@example.com');
   ```

   Sign out and back in, and **Admin** appears in your menu.

---

## Part 2: Stripe

1. **[HUMAN] Create a Stripe account** at https://dashboard.stripe.com and stay in **test mode** (the toggle at the top). Test and live mode have completely separate keys, webhooks and settings, so everything here is done once per mode.

2. **[HUMAN] Copy the API keys** from **Developers > API keys**:
   - Publishable key into `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`
   - Secret key into `STRIPE_SECRET_KEY`

3. **[HUMAN] Turn on Connect.** Go to **Connect > Get started**, choose **Platform or marketplace**, and complete the platform profile. Wishpop creates connected accounts through the API with these settings, so you don't need to choose an account type in the dashboard:
   - Stripe handles identity checks and onboarding (Stripe-hosted onboarding)
   - The wisher gets the lightweight Express dashboard
   - Wishpop pays Stripe fees and is responsible for refunds and chargebacks

4. **[HUMAN] Connect branding** in **Settings > Connect > Branding**: add the Wishpop name, icon and brand colour (`#FFD23F`). Stripe shows these on the onboarding screens wishers see. Onboarding links fail until branding is set.

5. **[HUMAN] Onboarding countries** in **Settings > Connect > Onboarding options > Countries**: allow the launch payout countries listed at the end of this guide.

6. **[HUMAN] Payment methods** in **Settings > Payments > Payment methods** (the platform's own configuration, because Wishpop is the merchant on every charge):
   - On: **Cards, Apple Pay, Google Pay, Link**
   - Recommended local methods: **iDEAL** (Netherlands), **Bancontact** (Belgium), **BLIK** (Poland), **EPS** (Austria), **Klarna**, **Revolut Pay**, **Amazon Pay**, **Cash App Pay** (US)
   - Checkout shows each payer only the methods that work in their country, so turning on more never adds clutter.
   - Bank debits (SEPA, ACH) take days to settle. Wishpop waits for Stripe's "payment succeeded" event before counting them.

7. **[HUMAN] Register your domain for wallets** in **Settings > Payments > Payment method domains**: add your production domain (and `www.` if used). Apple Pay won't show up on a domain until it is registered.

8. **[HUMAN] Create two webhook endpoints** in **Developers > Webhooks > Add endpoint**. Both point to the same URL: `https://<your-domain>/api/stripe/webhook`.

   **Endpoint A: "Your account" events.** Tick exactly these:
   - `checkout.session.completed`
   - `checkout.session.async_payment_succeeded`
   - `checkout.session.async_payment_failed`
   - `checkout.session.expired`

   Reveal its signing secret and paste it into `STRIPE_WEBHOOK_SECRET`.

   **Endpoint B: "Connected accounts" events.** Choose events from connected accounts and tick:
   - `account.updated`

   Reveal its signing secret and paste it into `STRIPE_CONNECT_WEBHOOK_SECRET`.

9. **[HUMAN] Receipts and tax:** decide whether Stripe emails receipts (**Settings > Customer emails**). Wishpop gifts are personal gifts, not donations to a charity, so do not describe them as tax-deductible. Ask an accountant whether your company must collect tax on the 5% fee or on credit packs where you operate.

---

## Part 3: Vercel

1. **[HUMAN] Push the project to GitHub** (a private repository is fine).
2. **[HUMAN] Import it** at https://vercel.com/new. Vercel detects Next.js automatically; keep the default build settings.
3. **[HUMAN] Add all eight environment variables** from the README under **Settings > Environment Variables** for Production (and Preview if you want previews to work). Set `NEXT_PUBLIC_SITE_URL` to your production URL.
4. **[HUMAN] Deploy.** Then add your custom domain under **Settings > Domains**.
5. **[HUMAN] Point everything at the real domain:**
   - Supabase **Site URL** becomes `https://<your-domain>`
   - Both Stripe webhook endpoints use `https://<your-domain>/api/stripe/webhook`
   - Stripe payment method domain is registered for `<your-domain>`
6. Redeploy once after changing `NEXT_PUBLIC_*` variables, because they are baked into the build.

---

## Part 4: Test everything (test mode)

Use card `4242 4242 4242 4242`, any future expiry date, any CVC and any postcode.

- [ ] Sign up with email. Confirm the email. The header shows **1 credit**.
- [ ] Sign in with Google (if turned on).
- [ ] Go to **Payouts** and finish Stripe onboarding with test data. Use `000-000` as the SMS code and the test bank details Stripe suggests. Back on Wishpop, payouts show as ready.
- [ ] Post a wish. Credits drop to 0 and the wish appears on **Explore**.
- [ ] Buy the **Popular** pack. The header shows 10 credits. In Stripe **Developers > Webhooks > Endpoint A > Event deliveries**, the event shows `200`.
- [ ] In a private window (as a guest) or with a second account, grant $10 to the wish. Checkout shows $10.00 + $0.50 fee + processing. After paying, confetti plays and the wish shows the new total.
- [ ] In Stripe, open the payment: the connected account received the full gift and the application fee is the fee + processing.
- [ ] Grant the rest of the wish. It flips to **Popped!** and the wisher gets a notification.
- [ ] As the wisher, post a thank-you note on the granted wish. Credits go up by 1.
- [ ] Report a wish from three different accounts. It disappears from Explore and shows in **Admin > Reports**. Restore it.
- [ ] In **Admin > Users**, give a user +2 credits, then ban and unban them.
- [ ] Resend an event from the Stripe webhook page. The response says `duplicate: true` and nothing is credited twice.
- [ ] Try the declined card `4000 0000 0000 0002`. Checkout shows the error and nothing is recorded as paid.
- [ ] Open the site on a phone. No page scrolls sideways.

Developers can also run `npm run test` and `npm run test:db` at any time.

---

## Part 5: Go live checklist

- [ ] Stripe account activated (business details, bank account, identity verified).
- [ ] Repeat Part 2 steps 2 to 8 in **live mode**: live API keys, Connect branding and countries, payment methods, payment method domain, and **both** webhook endpoints with their live signing secrets.
- [ ] Replace the four Stripe variables in Vercel with the live values and redeploy.
- [ ] Custom SMTP sender configured in Supabase.
- [ ] Supabase project on a paid plan with backups (Point-in-Time Recovery recommended once money is flowing).
- [ ] Terms of Service and Privacy Policy reviewed by a lawyer for every country you serve. The pages on the site are a starting draft only.
- [ ] Decide your refund policy and how admins handle a reported wish that has already received gifts (refunds are done from the Stripe dashboard).
- [ ] One real end-to-end test: a $1 credit pack and a small real gift, then refund both from Stripe.

---

## Launch payout countries

Wishers in these countries can receive payouts:

| Region | Countries |
|---|---|
| North America | United States, Canada |
| Europe (non-EU) | United Kingdom, Switzerland, Norway, Iceland, Liechtenstein |
| European Union | Austria, Belgium, Bulgaria, Croatia, Cyprus, Czech Republic, Denmark, Estonia, Finland, France, Germany, Greece, Hungary, Ireland, Italy, Latvia, Lithuania, Luxembourg, Malta, Netherlands, Poland, Portugal, Romania, Slovakia, Slovenia, Spain, Sweden |

Wishers anywhere else can sign up and grant, and they see a "coming soon to your country" message when they try to post.

To add a country later:

1. Confirm with Stripe support that your platform (in its home country) can create connected accounts and send payouts there.
2. Allow the country in **Settings > Connect > Onboarding options > Countries**.
3. Add its two-letter code to `PAYOUT_COUNTRIES` in `src/lib/config.ts` and redeploy.

Countries outside Stripe's reach (for example Pakistan, Nigeria or Bangladesh) need a different payout partner such as Stripe Global Payouts, PayPal or Wise. That is planned as a later spec.
