# Wishpop setup and launch guide

Steps marked **[HUMAN]** need you in a dashboard. Everything else is already in the code. Do the whole guide with a Paddle **sandbox** account first, then repeat the Paddle parts in your live account before launch.

Dashboards move menus around from time to time. If a menu name below has changed, search the dashboard for the setting's name.

---

## Part 1: Supabase

1. **[HUMAN] Create a project** at https://supabase.com/dashboard. Pick the region closest to most of your users. Save the database password somewhere safe.

2. **[HUMAN] Run the migration.** Pick one:
   - **SQL editor:** open **SQL Editor > New query**, paste all of `supabase/migrations/0001_init.sql`, and click **Run**. It should finish with "Success. No rows returned". Then do the same with `supabase/migrations/0002_direct_gifts_paddle.sql`, then `supabase/migrations/0003_gift_safety.sql`, then `supabase/migrations/0004_clearer_credit_notice.sql`, then `supabase/migrations/0005_email_delivery.sql`, then `supabase/migrations/0006_more_payment_methods.sql`. Run them in that order: each one builds on the one before.
   - **Supabase CLI:** `npx supabase login`, `npx supabase link --project-ref <your-project-ref>`, then `npx supabase db push`.

   This creates the tables, security rules, credit and gift functions and the `wish-images` storage bucket.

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

5. **[HUMAN] Email settings** in **Authentication > Sign In / Providers > Email**: keep **Confirm email** on. Supabase's built-in sender is fine for a first test. Before real users sign up, send through Resend with the Wishpop email design: see Part 6.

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

## Part 2: Paddle (credit packs)

Paddle sells the credit packs as Merchant of Record: it charges the buyer, handles sales tax and VAT, and pays you out. Gifts never touch Paddle. Paddle onboards sellers based in Pakistan.

1. **[HUMAN] Create a sandbox account** at https://sandbox-vendors.paddle.com/signup. Sandbox is a separate account with its own keys, settings and notification destinations, and it never moves real money. Everything in this part is done once in sandbox and again in live.

2. **[HUMAN] Create an API key** in **Paddle > Developer tools > Authentication > API keys**:
   - Give it the **transaction.write** permission (write includes read). Wishpop only creates and reads transactions.
   - Paste it into `PADDLE_API_KEY`. Sandbox keys start `pdl_sdbx_apikey_`, live keys start `pdl_live_apikey_`. Keys from before May 2025 without that prefix will not work: create a new one.

3. **[HUMAN] Create a client-side token** on the same page, under **Client-side tokens**. Paste it into `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN`. Sandbox tokens start `test_`, live tokens start `live_`. This one is safe to publish; the API key is not, so never swap them.

4. **[HUMAN] Set the default payment link** in **Paddle > Checkout > Checkout settings > Default payment link** (sandbox: https://sandbox-vendors.paddle.com/checkout-settings).
   - Sandbox: `http://localhost:3000/credits` works.
   - Live: `https://<your-domain>/credits`. The domain must first be approved by Paddle (website approval in the dashboard), and live checkout fails until it is.
   - Without this link Paddle refuses to create transactions. The server log then says `transaction_default_checkout_url_not_set` with a line telling you to set it.

5. **[HUMAN] Add a notification destination** in **Paddle > Developer tools > Notifications** (some dashboards show it under **Events > Notifications**), then **New destination**:
   - Type: **URL (webhook)**
   - URL: `https://<your-domain>/api/paddle/webhook`
   - Usage type: platform events (add simulation too if you want to use Paddle's webhook simulator)
   - Events: tick exactly these five:
     - `transaction.completed`, `transaction.paid` and `transaction.canceled` add credits after a purchase, or close a cancelled one
     - `adjustment.created` and `adjustment.updated` take credits back after a refund or chargeback. Without them a refunded buyer keeps the credits.
   - Save, open the destination again, and copy its **secret key** (`pdl_ntfset_...`) into `PADDLE_WEBHOOK_SECRET`.

6. **Webhooks on localhost.** Paddle cannot reach `localhost`, and you do not need it to: after checkout the browser calls `/api/checkout/credits/confirm`, which reads the transaction from Paddle and adds the credits. The webhook is the backstop for buyers who close the tab before that call finishes. To test the webhook locally, run a tunnel and use its URL as the destination:

   ```bash
   # Cloudflare (no account needed for a quick tunnel)
   cloudflared tunnel --url http://localhost:3000
   # or ngrok
   ngrok http 3000
   ```

   Set the destination URL to `https://<tunnel-host>/api/paddle/webhook`. The tunnel host changes every run with quick tunnels, so update the destination each time.

7. **[HUMAN] Check Paddle's rules before going live.** Paddle reviews your website and must approve it before live payments, and it publishes an acceptable use policy (https://www.paddle.com/help/start/intro-to-paddle/what-am-i-not-allowed-to-sell-on-paddle). That policy excludes donations and crowdfunding, marketplaces, money transfer services and "virtual currency or stored value" such as store credit. Wishpop sells posting credits (a fee to publish a wish) and keeps gifts outside Paddle, but describe this plainly in your application and confirm with Paddle that the credit packs are acceptable before you rely on them.

8. **Tax and receipts.** Paddle emails the buyer a receipt and handles tax on credit packs. Gifts between users are personal gifts, not donations to a charity, so never describe them as tax-deductible.

---

## Part 3: Vercel

1. **[HUMAN] Push the project to GitHub** (a private repository is fine).
2. **[HUMAN] Import it** at https://vercel.com/new. Vercel detects Next.js automatically; keep the default build settings.
3. **[HUMAN] Add the environment variables** from the README under **Settings > Environment Variables** for Production (and Preview if you want previews to work). Set `NEXT_PUBLIC_SITE_URL` to your production URL.
4. **[HUMAN] Deploy.** Then add your custom domain under **Settings > Domains**.
5. **[HUMAN] Point everything at the real domain:**
   - Supabase **Site URL** becomes `https://<your-domain>`
   - The Paddle notification destination uses `https://<your-domain>/api/paddle/webhook`
   - The Paddle default payment link is `https://<your-domain>/credits`
6. Redeploy once after changing `NEXT_PUBLIC_*` variables, because they are baked into the build.

---

## Part 4: Test everything (sandbox)

Paddle sandbox test card: `4242 4242 4242 4242`, any cardholder name, any future expiry date and any 3-digit CVC. The declined test card is `4000 0000 0000 0002`.

- [ ] Sign up with email. Confirm the email. The header shows **1 credit**.
- [ ] Sign in with Google (if turned on).
- [ ] Go to **Tell granters where to send gifts** and add a payment method.
- [ ] Post a wish. Credits drop to 0 and the wish appears on **Explore**.
- [ ] On **Credits**, buy the **Popular** pack. The Paddle overlay opens with your email filled in. After paying, the overlay closes, confetti plays and the header shows 10 credits.
- [ ] In Paddle, open **Transactions**: the transaction is completed and its custom data holds the purchase id.
- [ ] With a webhook destination set up (tunnel or deployed site), check the delivery in the destination's logs shows a `200`. Replay it: the response says `duplicate: true` and the credits do not change.
- [ ] Refund that transaction in Paddle (**Transactions**, open it, **Refund**). Once Paddle approves the refund, the credits drop by 10 (never below zero) and an admin notification appears.
- [ ] Open the overlay and close it without paying. Nothing changes and no error shows.
- [ ] Pay with the declined card. Paddle shows the error in the overlay and no credits are added.
- [ ] As a second account, pledge on the wish, see the payout method, mark it sent; as the wisher, confirm it received. The jar fills.
- [ ] As the wisher, post a thank-you note on the granted wish. Credits go up by 1.
- [ ] Report a wish from three different accounts. It disappears from Explore and shows in **Admin > Reports**. Restore it.
- [ ] In **Admin > Users**, give a user +2 credits, then ban and unban them. A banned user cannot start a checkout.
- [ ] Open the site on a phone (375px wide). No page scrolls sideways and the Paddle overlay fits.
- [ ] With Part 6 done, sign up with a fresh address. The confirm email arrives in the inbox (not spam) with the Wishpop design, from your `EMAIL_FROM` sender.
- [ ] On the login page, click **Forgot password?**. The email is the reset one ("Reset your Wishpop password"), and its link signs you in and opens Settings at the password form.
- [ ] Change your password in Settings. A "Your password was changed" email arrives.
- [ ] Have a second account pledge a gift on your wish. You get a gift email with a button to the wish.
- [ ] Click **Unsubscribe** in that gift email. The page says gift emails are off, the switch in Settings is off, and the next gift sends no email (the notification still shows in the app).

Developers can also run `npm run test` and `npm run test:db` at any time.

---

## Part 5: Go live checklist

- [ ] Live Paddle account created at https://vendors.paddle.com, business and payout details complete, identity verified.
- [ ] Website approved by Paddle, and the credit packs confirmed as acceptable under its acceptable use policy (Part 2, step 7).
- [ ] Repeat Part 2 steps 2 to 5 in the live account: live API key, live client-side token, default payment link on your approved domain, and a live notification destination with its own secret key.
- [ ] Replace the three Paddle variables in Vercel with the live values (`pdl_live_apikey_...`, `live_...`, live `pdl_ntfset_...`) and redeploy. The setup banner flags a live key paired with a sandbox token.
- [ ] Resend set up as in Part 6: domain verified, a DMARC record in place, and Supabase sending through Resend SMTP with the Wishpop templates.
- [ ] A separate production Resend API key (Sending access) in Vercel's Production variables, different from the one on your laptop. The setup banner names `RESEND_API_KEY` or `EMAIL_FROM` if either is missing once live Paddle keys are in.
- [ ] Supabase project on a paid plan with backups.
- [ ] Terms of Service and Privacy Policy reviewed by a lawyer for every country you serve. The pages on the site are a starting draft only.
- [ ] Decide your refund policy for credit packs. Refunds are issued from the Paddle dashboard.
- [ ] One real end-to-end test: buy the $3 pack with a real card, check the credits arrive, then refund it in Paddle and check the credits are taken back.

---

## Part 6: Resend (email)

Wishpop sends two kinds of email, both through Resend:

- **Account emails** (confirm your email, sign-in link, reset password) are sent by Supabase. You point Supabase at Resend's SMTP server and paste in the Wishpop templates.
- **Wishpop emails** (password changed, gift updates) are sent by the app with the Resend API, using `RESEND_API_KEY` and `EMAIL_FROM`.

Without a key the app still works: Wishpop emails are printed to the server console instead of sent. That is the normal setup on your laptop.

1. **[HUMAN] Create an account** at https://resend.com.

2. **[HUMAN] Add and verify a domain you own** in **Resend > Domains** (https://resend.com/domains). A subdomain such as `mail.your-domain.com` works too and keeps your main domain's reputation separate.
   - Resend shows a list of DNS records. Add every one of them at your domain provider: the SPF records and the DKIM record.
   - Also add a DMARC record yourself, a TXT record at `_dmarc.your-domain.com` with the value `v=DMARC1; p=none;`. That starts in report-only mode, so it never blocks your mail. Gmail and Yahoo expect a DMARC record from bulk senders.
   - Click **Verify** and wait until the domain shows **Verified**. DNS can take from a few minutes to a few hours.

3. **[HUMAN] Create an API key** in **Resend > API Keys** (https://resend.com/api-keys). Pick **Sending access**, which can only send email, and limit it to your domain if offered. Paste it into `RESEND_API_KEY`. Keys start with `re_` and are shown only once.

4. **[HUMAN] Choose the sender** and put it in `EMAIL_FROM` as a name and an address on the verified domain, for example `Wishpop <hello@your-domain.com>`. The setup banner names the variable if it is missing the name or holds the key by mistake.

5. **[HUMAN] Send Supabase's emails through Resend.** In Supabase open **Authentication > Emails > SMTP Settings** (some dashboards list **Emails** under **Notifications**) and turn on custom SMTP:
   - Host: `smtp.resend.com`
   - Port: `465`
   - Username: `resend`
   - Password: your Resend API key (the same kind of key as step 3)
   - Sender email and sender name: the same as `EMAIL_FROM`, for example `hello@your-domain.com` and `Wishpop`

6. **[HUMAN] Paste the Wishpop templates** in **Authentication > Emails > Templates**. Supabase only unlocks the subject and body once custom SMTP from step 5 is saved; before that the page shows "Set up custom SMTP to edit templates". Switch the body to **Source**, open each file in `supabase/templates/` in a text editor, copy all of it, and paste it over the body. Set the subject too:

   | Supabase template | File | Subject |
   |---|---|---|
   | Confirm signup | `confirm-signup.html` | Confirm your Wishpop email |
   | Magic Link | `magic-link.html` | Your Wishpop sign-in link |
   | Reset Password | `reset-password.html` | Reset your Wishpop password |

   Save each one. If you change a template in `src/emails/` later, run `npm run email:export` to regenerate these files and paste them again.

   These templates link to `/auth/confirm` on your site, which shows a Continue button and checks the link on the server when it is tapped. So a link works on any phone or computer, and email apps that open links to scan them cannot use it up. Keep the redirect URLs from Part 1 step 4 in place: they tell Supabase which page to return to after the link is opened. Without them people still sign in, but land on the dashboard.

7. **[HUMAN] Raise the email rate limit** in **Authentication > Rate Limits**. Supabase starts custom SMTP at a low hourly limit for sign-up and reset emails. Raise it to match your Resend plan.

8. **Try it.** Sign up with a fresh address and check the confirm email arrives with the Wishpop design. Resend's **Emails** page lists every message it sent, with its delivery status.
