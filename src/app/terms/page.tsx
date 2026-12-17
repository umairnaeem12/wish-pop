import type { Metadata } from "next";
import { LegalPage } from "@/components/landing/legal-page";
import { ContactLine } from "@/components/contact-line";
import { PLEDGE_HOURS } from "@/lib/config";

export const metadata: Metadata = { title: "Terms of use", description: "The rules for using Wishpop." };

export default function TermsPage() {
  return (
    <LegalPage title="Terms of use" updated="December 2026">
      <section>
        <h2>1. What Wishpop is</h2>
        <p>
          Wishpop is a platform where people (&ldquo;wishers&rdquo;) post wishes for things they need, and other people
          (&ldquo;granters&rdquo;) can choose to send them money. Wishpop connects the two. We are not a charity, a bank, a
          payment service or a fundraising organisation.
        </p>
      </section>
      <section>
        <h2>2. Gifts are private transfers between users</h2>
        <p>
          A gift is money a granter sends directly to a wisher, using a payment method the wisher listed on Wishpop. Wishpop
          does not process, hold, verify, insure or reverse gifts, and takes no fee on them. Gifts are personal gifts. They are
          not charitable donations and are not tax-deductible.
        </p>
        <ul>
          <li>
            A granter promises an amount on a wish, sees the wisher&apos;s payment details, sends the money outside Wishpop and
            marks it sent. A promise not marked sent within {PLEDGE_HOURS} hours lapses.
          </li>
          <li>A gift counts toward a wish only after the wisher confirms it was received.</li>
          <li>
            If a wisher reports a gift as not received, our team may review it and mark it received or cancelled. We cannot
            recover or refund money sent between users.
          </li>
          <li>Any fee charged by a payment app or bank is between you and that provider.</li>
        </ul>
      </section>
      <section>
        <h2>3. We don&apos;t guarantee stories or gifts</h2>
        <p>
          Wishers write their own wishes, and Wishpop does not verify who they are. Our community and team review reported
          wishes, but we cannot confirm that every story is true, that a gift arrived or that it will be used as described.
          Please give only what you are comfortable giving, and only send money through the methods shown on Wishpop.
        </p>
      </section>
      <section>
        <h2>4. Rules for wishers</h2>
        <ul>
          <li>Be truthful about who you are, what you need and what it costs.</li>
          <li>Only ask for money through the payment methods you listed on Wishpop. Never ask a granter to pay you another way.</li>
          <li>Keep your payment details accurate and in your own name.</li>
          <li>Confirm gifts honestly: tap Received when money arrives, and Not received only when it did not.</li>
        </ul>
      </section>
      <section>
        <h2>5. Taxes and local law</h2>
        <p>
          You are responsible for any tax on gifts you send or receive, and for following the law where you live on sending
          and receiving money, including any rules of the payment methods you choose.
        </p>
      </section>
      <section>
        <h2>6. Credits, payments and refunds</h2>
        <ul>
          <li>Posting a wish uses one wish credit. Your first credit is free, and more are sold in packs.</li>
          <li>
            Our order process is conducted by our online reseller Paddle.com. Paddle.com is the Merchant of Record for all our
            orders. Paddle provides all customer service inquiries and handles returns.
          </li>
          <li>
            Unused credits can be refunded within 14 days of purchase. Credits spent on a posted wish can&apos;t be refunded,
            even if the wish is later hidden or removed for breaking these rules. Refunds are handled through Paddle.
          </li>
          <li>Credits have no cash value and can&apos;t be transferred.</li>
          <li>Wishpop never stores your card details.</li>
        </ul>
      </section>
      <section>
        <h2>7. What you can&apos;t post</h2>
        <ul>
          <li>False, misleading or duplicate wishes.</li>
          <li>Wishes for anything illegal, weapons, drugs, gambling or adult content.</li>
          <li>Requests to be paid outside the methods listed on Wishpop.</li>
          <li>Other people&apos;s private information or photos without their permission.</li>
          <li>Hateful, threatening or harassing content.</li>
        </ul>
        <p>
          We may hide or remove wishes and suspend or ban accounts that break these rules. Three community reports hide a wish
          automatically until our team reviews it.
        </p>
      </section>
      <section>
        <h2>8. Eligibility</h2>
        <p>
          You must be at least 18 to use Wishpop. People in any country can post or grant a wish, as long as the law where they
          live allows it.
        </p>
      </section>
      <section>
        <h2>9. Liability</h2>
        <p>
          Wishpop is provided &ldquo;as is&rdquo;. To the extent the law allows, we are not liable for losses arising from gifts
          between users (including gifts that are never sent, never arrive or go to the wrong place), from wishes that turn out
          to be untrue, or from outages of the service, Paddle or the payment methods you choose.
        </p>
      </section>
      <section>
        <h2>10. Contact</h2>
        <ContactLine topic="Questions about these terms?" />
      </section>
    </LegalPage>
  );
}
