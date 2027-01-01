import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, MailLink } from "@/components/marketing/legal-page";

export const metadata: Metadata = {
  title: "Cookie policy",
  description: "The cookies and browser storage Lodger uses, and why.",
  alternates: { canonical: "/cookies" },
};

const items = [
  {
    name: "Sign-in session",
    provider: "Lodger (Google Firebase)",
    where: "Browser storage (IndexedDB)",
    purpose: "Keeps you signed in between visits.",
    lasts: "Until you sign out",
  },
  {
    name: "Sign-up progress",
    provider: "Lodger",
    where: "Session storage",
    purpose: "Holds your details for a moment while your new account is created.",
    lasts: "Until the tab closes",
  },
  {
    name: "lodger-cookie-notice",
    provider: "Lodger",
    where: "Local storage",
    purpose: "Remembers that you have seen the cookie notice.",
    lasts: "Until you clear it",
  },
  {
    name: "__stripe_mid, __stripe_sid",
    provider: "Stripe",
    where: "Cookies, set only when you open the card payment form",
    purpose: "Prevent fraud and keep card payments secure.",
    lasts: "1 year and 30 minutes",
  },
];

export default function CookiePolicyPage() {
  return (
    <LegalPage
      title="Cookie Policy"
      intro={
        <p>
          Cookies and similar browser storage are small pieces of data a website saves on your device. Lodger uses only
          the ones the service needs to work. We do not use advertising, analytics or social media tracking cookies.
        </p>
      }
    >
      <h2>What we use</h2>
      <div className="not-prose overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b text-muted-foreground">
            <tr>
              <th className="py-2 pr-4 font-semibold">Name</th>
              <th className="py-2 pr-4 font-semibold">Set by</th>
              <th className="py-2 pr-4 font-semibold">Purpose</th>
              <th className="py-2 font-semibold">How long</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.name} className="border-b align-top">
                <td className="py-3 pr-4">
                  <span className="font-medium">{item.name}</span>
                  <span className="block text-xs text-muted-foreground">{item.where}</span>
                </td>
                <td className="py-3 pr-4">{item.provider}</td>
                <td className="py-3 pr-4">{item.purpose}</td>
                <td className="py-3">{item.lasts}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p>
        When you pay rent online in naira you leave Lodger for Paystack&apos;s checkout page, which sets its own
        cookies under{" "}
        <a href="https://paystack.com/cookies" target="_blank" rel="noopener noreferrer">
          Paystack&apos;s cookie policy
        </a>
        . Lodger does not read them.
      </p>

      <h2>Why there is no &quot;accept&quot; button</h2>
      <p>
        These are all strictly necessary: without them you could not sign in or pay safely, so the law does not require
        your consent for them, only that we tell you. If we ever add optional cookies, such as analytics, we will ask
        first and they will stay off unless you agree.
      </p>

      <h2>Maps and images</h2>
      <p>
        Maps are loaded from Mapbox (or, where Mapbox isn&apos;t available, from OpenStreetMap) and some photos from
        image services, which receive your IP address to send them. See our <Link href="/privacy">Privacy Policy</Link>.
      </p>

      <h2>Controlling cookies</h2>
      <p>
        You can block or delete cookies and site data in your browser settings. If you block the ones above, signing in
        and card payments will not work.
      </p>

      <h2>Questions</h2>
      <p>
        Email <MailLink />.
      </p>
    </LegalPage>
  );
}
