import type { Metadata } from "next";
import { LegalPage } from "@/components/landing/legal-page";
import { ContactLine } from "@/components/contact-line";

export const metadata: Metadata = { title: "Terms of use", description: "The rules for using Wishpop." };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of use" updated="December 2026">
      <section>
        <h2>1. What Wishpop is</h2>
        <p>
          Wishpop is a platform where people (&ldquo;wishers&rdquo;) post wishes for things they need, and other people
          (&ldquo;granters&rdquo;) can choose to pay for them. Wishpop connects the two. We are not a charity, a bank or a
          fundraising organisation.
        </p>
      </section>
      <section>
        <h2>2. Gifts are personal gifts</h2>
        <p>
          Money given on Wishpop is a personal gift from a granter to a wisher. Gifts are not charitable donations and are
          not tax-deductible. Wishers are responsible for any tax that applies to gifts they receive in their country.
        </p>
      </section>
      <section>
        <h2>3. We don&apos;t guarantee stories</h2>
        <p>
          Wishers write their own wishes. Stripe verifies a wisher&apos;s identity and bank details before they can receive
          money, and our community and team review reported wishes, but Wishpop cannot confirm that every story is true or
          that a gift will be used as described. Please give only what you are comfortable giving.
        </p>
      </section>
      <section>
        <h2>4. Fees</h2>
        <ul>
          <li>Granters pay the gift amount, a 5% Wishpop platform fee and a payment processing charge. All three are shown before payment.</li>
          <li>Wishers receive the full gift amount into their Stripe payout account. Their bank may charge its own fees.</li>
          <li>Posting a wish uses one wish credit. Credits are sold in packs and the first credit is free.</li>
        </ul>
      </section>
      <section>
        <h2>5. Credits and refunds</h2>
        <ul>
          <li>Unused credits can be refunded within 14 days of purchase by contacting us.</li>
          <li>Credits spent on a posted wish can&apos;t be refunded, even if the wish is later hidden or removed for breaking these rules.</li>
          <li>Credits have no cash value and can&apos;t be transferred.</li>
          <li>Gifts to wishers are final once paid out. If you believe a gift was obtained by fraud, contact us and we&apos;ll work with Stripe on it.</li>
        </ul>
      </section>
      <section>
        <h2>6. Payments and identity</h2>
        <p>
          Payments are processed by Stripe. Wishers must accept Stripe&apos;s Connected Account Agreement and pass
          Stripe&apos;s identity checks to receive payouts. Wishpop never stores card numbers.
        </p>
      </section>
      <section>
        <h2>7. What you can&apos;t post</h2>
        <ul>
          <li>False, misleading or duplicate wishes.</li>
          <li>Wishes for anything illegal, weapons, drugs, gambling or adult content.</li>
          <li>Other people&apos;s private information or photos without their permission.</li>
          <li>Hateful, threatening or harassing content.</li>
        </ul>
        <p>
          We may hide or remove wishes and suspend accounts that break these rules. Three community reports hide a wish
          automatically until our team reviews it.
        </p>
      </section>
      <section>
        <h2>8. Eligibility</h2>
        <p>
          You must be at least 18 to use Wishpop. Wishers must live in a country where Wishpop supports payouts. Granters can
          give from any country where Stripe accepts payments.
        </p>
      </section>
      <section>
        <h2>9. Liability</h2>
        <p>
          Wishpop is provided &ldquo;as is&rdquo;. To the extent the law allows, we are not liable for losses arising from gifts
          between users, from wishes that turn out to be untrue, or from outages of the service or our payment providers.
        </p>
      </section>
      <section>
        <h2>10. Contact</h2>
        <ContactLine topic="Questions about these terms?" />
      </section>
    </LegalPage>
  );
}
