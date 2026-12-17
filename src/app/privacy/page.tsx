import type { Metadata } from "next";
import { LegalPage } from "@/components/landing/legal-page";
import { ContactLine } from "@/components/contact-line";

export const metadata: Metadata = { title: "Privacy policy", description: "What Wishpop stores about you and why." };

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy policy" updated="December 2026">
      <section>
        <h2>What we store</h2>
        <ul>
          <li>Account details: your email address, display name, country and, if you add them, a bio and profile photo.</li>
          <li>Wishes you post, including the story, amount, city and photo.</li>
          <li>
            Your payment details: the type (such as PayPal, Wise, bank transfer, M-Pesa or UPI), a label and the details you
            type in, such as an email address, phone number or account number.
          </li>
          <li>
            Gifts you promise, send or receive: amounts, dates, their status, the optional reference you add when marking a gift
            sent, your optional note and whether you chose to stay anonymous.
          </li>
          <li>Credit purchases and how your credits were used.</li>
          <li>Reports you send about wishes.</li>
        </ul>
      </section>
      <section>
        <h2>Who sees your payment details</h2>
        <p>
          Your payment details are stored by Wishpop and are never public. Only you can see them, plus a granter who has
          promised money to one of your wishes, so they know where to send it. Our team may see them when reviewing a reported
          wish or a gift marked not received.
        </p>
      </section>
      <section>
        <h2>Buying credits</h2>
        <p>
          Credit packs are sold by Paddle, our online reseller and the Merchant of Record for those orders. Paddle processes the
          purchase and your payment details under its own privacy policy. We never see or store your card details. We keep only
          the Paddle reference ids we need to add credits to your account.
        </p>
      </section>
      <section>
        <h2>What&apos;s public</h2>
        <ul>
          <li>Wishes you post, along with your display name, photo and country.</li>
          <li>Gifts that a wisher has confirmed, with your display name and note, unless you choose to give anonymously.</li>
          <li>Your email address, credit balance and payment details are never shown publicly.</li>
        </ul>
      </section>
      <section>
        <h2>Who we share with</h2>
        <ul>
          <li>Paddle, to process credit purchases, payments and refunds.</li>
          <li>Supabase, which hosts our database, sign-in and file storage.</li>
          <li>Vercel, which hosts the website.</li>
          <li>A granter who has promised money to your wish, who sees the payment details you listed.</li>
        </ul>
        <p>We don&apos;t sell your data or share it with advertisers.</p>
      </section>
      <section>
        <h2>Your choices</h2>
        <p>
          You can update your profile and your payment details at any time. To delete your account and data, contact us using
          the details below. We may keep purchase records for as long as the law requires.
        </p>
      </section>
      <section>
        <h2>Cookies</h2>
        <p>We use cookies only to keep you signed in. Paddle may set its own cookies during checkout to prevent fraud.</p>
      </section>
      <section>
        <h2>Contact</h2>
        <ContactLine topic="Privacy questions?" />
      </section>
    </LegalPage>
  );
}
