import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, MailLink } from "@/components/marketing/legal-page";
import { siteConfig } from "@/config/site";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What personal data Lodger collects, why, who we share it with, how long we keep it and your rights under Nigerian law.",
  alternates: { canonical: "/privacy" },
};

const { entity, address } = siteConfig.legal;

export default function PrivacyPolicyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      intro={
        <p>
          This policy explains how {entity} (&quot;Lodger&quot;, &quot;we&quot;, &quot;us&quot;), of {address}, handles personal
          data when you use our website and apps to find, rent or let student housing. We are the data controller for
          that data. We follow the Nigeria Data Protection Act 2023 (NDPA) and the rules of the Nigeria Data
          Protection Commission (NDPC).
        </p>
      }
    >
      <h2>1. The personal data we collect</h2>
      <ul>
        <li>
          <strong>Account details:</strong> your name, email address, password (stored only as a secure hash by our
          sign-in provider), whether you are a student or landlord, and a profile photo or avatar if you add one.
        </li>
        <li>
          <strong>Profile details you choose to add:</strong> phone number, school, country, state, city, a short bio,
          and links to your WhatsApp or X (Twitter) profile.
        </li>
        <li>
          <strong>Listings (landlords):</strong> property address and location on a map, photos, description, price
          and features. Listing details are public.
        </li>
        <li>
          <strong>Rental activity:</strong> rental requests, lease agreements and signatures, maintenance requests,
          reviews, and messages you send to other users.
        </li>
        <li>
          <strong>Payments:</strong> amounts, dates and status of rent payments. Card, bank transfer and USSD details
          are entered directly with our payment providers, Paystack (naira) and Stripe (other currencies); we never
          see or store your full card number. Landlords who receive naira payouts give us their bank and account
          number, which we send to Paystack to confirm the account name and pay them; we keep the bank name, the
          account name, the last four digits and the Paystack account reference. Stripe payouts work the same way
          through Stripe.
        </li>
        <li>
          <strong>How you found us:</strong> when you sign up we ask how you heard about Lodger (for example a campus
          ambassador, by name, or a WhatsApp group). We use the answers only in totals, to see which ways of reaching
          students work and to pay ambassadors.
        </li>
        <li>
          <strong>Technical data:</strong> your IP address and basic request details, used to keep the service secure
          and to limit abuse (for example, too many sign-in attempts).
        </li>
      </ul>
      <p>
        We do not use advertising or analytics trackers. We do not collect sensitive personal data (such as health,
        religion or biometric data) and ask you not to put it in listings or messages.
      </p>

      <h2>2. Why we use it, and our lawful basis</h2>
      <ul>
        <li>
          <strong>To provide the service you signed up for</strong> (performance of a contract): creating your account,
          showing listings, passing rental requests between students and landlords, preparing leases, processing rent
          and sending messages and notifications about your rentals.
        </li>
        <li>
          <strong>To keep Lodger safe</strong> (legitimate interests): preventing fraud, scams and abuse, checking
          uploaded photos for unsafe or irrelevant content, enforcing our Terms and protecting other users.
        </li>
        <li>
          <strong>To meet legal duties</strong> (legal obligation): keeping payment and tax records and responding to
          lawful requests from authorities.
        </li>
        <li>
          <strong>Service emails</strong> (performance of a contract): messages about your account, your rentals and
          important changes to Lodger. We do not send marketing emails unless you have agreed to them.
        </li>
      </ul>

      <h2>3. Who we share it with</h2>
      <p>We share personal data only as needed to run Lodger:</p>
      <ul>
        <li>
          <strong>Other users:</strong> signed-in users can see your public profile: your name, photo or avatar,
          role, school, location, bio and any WhatsApp or X links you add. Your email address, phone number and
          legal name are not part of it. When you send a rental request, that landlord sees your request along with
          your email, phone number and legal name, so they can contact you about it, whether or not they accept. If
          you withdraw the request, they can no longer see it or those details in Lodger, but anything they already
          noted and the message you sent with it stay with them. Once a landlord accepts your request, you can see
          their email, phone number and legal name too, as needed for the lease. Other users never see your phone
          number, email or legal name. Payout details and saved homes are never shown to other users. Listings are
          public.
        </li>
        <li>
          <strong>Service providers that process data for us:</strong> Google Firebase (accounts, database and file
          storage), Paystack (naira payments, bank account checks and landlord payouts), Stripe (payments in other
          currencies), Anthropic (automatically checking listing photos and
          videos), Resend (sending emails), Upstash (rate limiting to stop abuse), Vercel
          (hosting), and Mapbox and OpenStreetMap for maps: when a map loads, Mapbox sends the map tiles (built from
          OpenStreetMap data) and receives your IP address; where Mapbox isn&apos;t available, tiles come from
          OpenStreetMap&apos;s servers instead. Landlords&apos; address searches when placing a listing on the map are
          also sent to Mapbox.
        </li>
        <li>
          <strong>Authorities:</strong> when the law requires it, or to protect someone&apos;s safety.
        </li>
      </ul>
      <p>We do not sell your personal data.</p>

      <h2>4. Transfers outside Nigeria</h2>
      <p>
        Most of our service providers store or process data outside Nigeria, mainly in the United States and the
        European Union. We use providers that commit by contract to protect personal data, and we transfer only what
        each needs, as the NDPA requires.
      </p>

      <h2>5. How long we keep it</h2>
      <ul>
        <li>Account and profile data: until you delete your account.</li>
        <li>Listings, rental requests and notifications: deleted when you delete your account.</li>
        <li>
          Lease agreements and payment records: up to six years after the lease ends, for tax, accounting and possible
          legal claims. The other party to a lease keeps their copy.
        </li>
        <li>
          Messages: the person you wrote to keeps their copy; your name is replaced with &quot;Deleted user&quot; when
          you delete your account.
        </li>
        <li>Security logs and rate-limit counters: a few days at most.</li>
      </ul>

      <h2>6. Your rights</h2>
      <p>Under the NDPA you can:</p>
      <ul>
        <li>ask for a copy of the personal data we hold about you;</li>
        <li>correct inaccurate data (most of it you can edit in your account settings);</li>
        <li>
          delete your account and data: use <strong>Delete account</strong> in your account settings, or email us.
          While a lease is active or pending we need to keep your account open, and we keep the records described in
          section 5;
        </li>
        <li>object to, or ask us to restrict, how we use your data;</li>
        <li>receive your data in a common, machine-readable format;</li>
        <li>withdraw consent you have given, at any time.</li>
      </ul>
      <p>
        Email <MailLink /> to use these rights. We reply within 30 days. If you are unhappy with our answer, you can
        complain to the Nigeria Data Protection Commission (ndpc.gov.ng).
      </p>

      <h2>7. Security and breaches</h2>
      <p>
        Data is encrypted in transit and at rest by our providers, staff access is limited to people who need it, and
        our database rules stop users from reading each other&apos;s leases, payments and messages. No system is perfectly secure. If a breach is likely to put your
        rights at risk, we will tell the NDPC within 72 hours of finding out and tell you without undue delay.
      </p>

      <h2>8. Cookies</h2>
      <p>
        We use only essential cookies and similar storage. See our <Link href="/cookies">Cookie Policy</Link>.
      </p>

      <h2>9. Age</h2>
      <p>
        Lodger is for people aged 18 or over. We do not knowingly collect data from anyone younger. If you believe a
        child has given us data, email us and we will delete it.
      </p>

      <h2>10. Changes and contact</h2>
      <p>
        If we change this policy in a way that matters, we will tell you in the app or by email before the change takes
        effect. Questions: <MailLink />.
      </p>
    </LegalPage>
  );
}
