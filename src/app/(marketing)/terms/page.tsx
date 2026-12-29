import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, MailLink } from "@/components/marketing/legal-page";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "Terms of service",
  description: "The terms that govern your use of the Lodger student housing platform.",
  alternates: { canonical: "/terms" },
};

const { entity, address } = siteConfig.legal;
const commissionPercent = Math.round(siteConfig.platformCommissionRate * 100);

export default function TermsOfServicePage() {
  return (
    <LegalPage
      title="Terms of Service"
      intro={
        <p>
          These terms are an agreement between you and {entity} (&quot;Lodger&quot;, &quot;we&quot;, &quot;us&quot;), of{" "}
          {address}. By creating an account or using Lodger you accept them. Please also read our{" "}
          <Link href="/privacy">Privacy Policy</Link>.
        </p>
      }
    >
      <h2>1. What Lodger is</h2>
      <p>
        Lodger is an online marketplace where landlords list homes near universities and students find, request and
        rent them. Lodger provides the platform, lease templates and payment tools. <strong>The lease is between the
        landlord and the tenant; Lodger is not a party to it</strong>, and is not an estate agent, landlord or
        guarantor.
      </p>

      <h2>2. Your account</h2>
      <ul>
        <li>You must be 18 or over and give accurate information.</li>
        <li>Keep your password safe. You are responsible for what happens in your account.</li>
        <li>One person, one account. Do not sell or share it.</li>
        <li>You can delete your account at any time in your account settings, unless a lease is active or pending.</li>
      </ul>

      <h2>3. Listings and checks</h2>
      <ul>
        <li>
          Landlords must own each property they list or be authorised in writing to let it, and must describe it
          honestly: real photos, the real price, and any fees.
        </li>
        <li>
          Lodger may review listings and remove any that break these terms. A listing marked &quot;Checked&quot; has
          been visited by a Lodger team member, who saw the landlord&apos;s ID and proof they can let it on the date
          shown. A check is not a guarantee of the home&apos;s condition after that date. Until a listing is marked as
          checked, Lodger has not inspected it: visit the home and confirm who you are dealing with before you pay.
        </li>
        <li>Never pay rent or deposits outside Lodger to someone you cannot verify. Report suspicious listings to us.</li>
      </ul>

      <h2>4. Payments and fees</h2>
      <ul>
        <li>
          Online payments in naira (card, bank transfer and USSD) are processed by Paystack, and payments in other
          currencies by Stripe, each under its own terms. Landlords who want online payments must add a bank account
          in their name or their business&apos;s name, which we confirm with their bank through Paystack.
        </li>
        <li>
          Lodger keeps {commissionPercent}% of each rent payment made through the platform as its service fee, and the
          landlord receives the rest, paid by Paystack or Stripe straight to the landlord&apos;s account. Lodger pays
          the payment processor&apos;s charges out of its fee. Landlords see the fee when they set a price. Students
          pay no extra Lodger fee on top of the rent shown.
        </li>
        <li>
          Payments recorded as &quot;offline&quot; are made directly between landlord and tenant. Lodger only records
          them and cannot recover them.
        </li>
        <li>
          Refunds and deposits follow the lease. If a listing turns out to be fraudulent, contact us straight away and
          we will help with your payment provider and the authorities.
        </li>
      </ul>

      <h2>5. What you must not do</h2>
      <ul>
        <li>post false, misleading or unlawful listings, or listings for property you have no right to let;</li>
        <li>harass, threaten or discriminate against other users;</li>
        <li>use Lodger to arrange payments outside the platform to avoid fees or to defraud anyone;</li>
        <li>upload content you do not have the rights to, or that is offensive or unsafe;</li>
        <li>scrape, copy or overload the service, or try to get around its security.</li>
      </ul>

      <h2>6. Your content</h2>
      <p>
        You keep ownership of the photos, text and other content you post. You give Lodger permission to host, display
        and adapt it (for example, resizing photos) to run and promote the service while it is on Lodger. You confirm
        you have the right to post it.
      </p>

      <h2>7. Suspension and closing accounts</h2>
      <p>
        We may remove content, or suspend or close an account, that breaks these terms, puts other users at risk or is
        required by law. Where it is safe to, we will tell you why and give you a chance to respond.
      </p>

      <h2>8. Our responsibility</h2>
      <p>
        We work to keep Lodger available and safe, but we cannot guarantee the service will always be uninterrupted or
        error-free, or that every user or listing is honest. Except where the law does not allow it, Lodger is not
        liable for losses caused by another user, a landlord or tenant&apos;s breach of their lease, or indirect losses.
        Nothing in these terms limits your rights under the Federal Competition and Consumer Protection Act 2018 or any
        other law that cannot be excluded, or our liability for fraud or negligence.
      </p>

      <h2>9. Complaints and disputes</h2>
      <p>
        Tell us first at <MailLink email={siteConfig.supportEmail} /> and we will try to resolve it within 14 days.
        These terms are governed by the laws of the Federal Republic of Nigeria, and the courts of Nigeria have
        jurisdiction.
      </p>

      <h2>10. Changes</h2>
      <p>
        We may update these terms. If a change is material, we will tell you at least 30 days before it takes effect.
        Continuing to use Lodger after that means you accept the new terms; if you do not, you can delete your account.
      </p>
    </LegalPage>
  );
}
