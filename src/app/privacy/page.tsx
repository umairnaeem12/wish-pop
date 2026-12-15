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
          <li>Gifts you give or receive: amounts, dates, your optional note and whether you chose to stay anonymous.</li>
          <li>Credit purchases and how your credits were used.</li>
          <li>Reports you send about wishes.</li>
        </ul>
      </section>
      <section>
        <h2>What we don&apos;t store</h2>
        <p>
          We never see or store your card or bank details. Payments, payouts and identity checks are handled by Stripe, which
          has its own privacy policy. We keep only the Stripe reference ids we need to match payments to wishes.
        </p>
      </section>
      <section>
        <h2>What&apos;s public</h2>
        <ul>
          <li>Wishes you post, along with your display name, photo and country.</li>
          <li>Gifts you give, with your display name and note, unless you choose to give anonymously.</li>
          <li>Your email address, credit balance and payout details are never shown publicly.</li>
        </ul>
      </section>
      <section>
        <h2>Who we share with</h2>
        <ul>
          <li>Stripe, to process payments, verify wishers and send payouts.</li>
          <li>Supabase, which hosts our database and file storage.</li>
          <li>Vercel, which hosts the website.</li>
        </ul>
        <p>We don&apos;t sell your data or share it with advertisers.</p>
      </section>
      <section>
        <h2>Your choices</h2>
        <p>
          You can update your profile at any time in Settings. To delete your account and data, contact us using the details below. We may keep payment
          records for as long as the law requires.
        </p>
      </section>
      <section>
        <h2>Cookies</h2>
        <p>We use cookies only to keep you signed in. Stripe may set its own cookies during checkout to prevent fraud.</p>
      </section>
      <section>
        <h2>Contact</h2>
        <ContactLine topic="Privacy questions?" />
      </section>
    </LegalPage>
  );
}
