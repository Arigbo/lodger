
import type { Metadata } from "next";
import { LegalPage } from "@/components/marketing/legal-page";
import { siteConfig } from "@/config/site";

const LAST_UPDATED = "28 December 2026";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How Lodger collects, uses and protects your personal information.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPage title="Privacy policy" updated={LAST_UPDATED} intro="How Lodger collects, uses and protects your personal information.">

          <h2>1. Information We Collect</h2>
          <p>
            We collect information you provide directly to us, such as when you create an account, list a property, or communicate with other users. This may include your name, email address, phone number, and any messages or images you send through our platform.
          </p>

          <h2>2. How We Use Your Information</h2>
          <p>
            We use the information we collect to operate, maintain, and provide you with the features and functionality of the Lodger service. This includes connecting students with landlords, processing rental requests, and personalizing your experience.
          </p>

          <h2>3. Sharing of Your Information</h2>
          <p>
            We may share your information with other users as necessary to facilitate a rental transaction (e.g., sharing a student's request with a landlord). We do not sell your personal information to third parties.
          </p>

          <h2>4. Service Providers</h2>
          <p>
            We use trusted providers to run Lodger, and they process data on our behalf: Google Firebase (accounts, database and hosting of
            app data), Stripe (card payments and landlord payouts; Lodger never sees or stores card numbers), Cloudinary (storing listing and
            profile photos and videos), and Google Gemini (automatically checking uploaded photos for inappropriate content).
          </p>

          <h2>5. Data Security</h2>
          <p>
            We use commercially reasonable safeguards to help keep the information collected through the Service secure. However, no security system is impenetrable and we cannot guarantee the security of our systems 100%.
          </p>

          <h2>6. Your Choices About Your Information</h2>
          <p>
            You may, of course, decline to submit personally identifiable information through the Service, in which case Lodger may not be able to provide certain services to you. You may update or correct your account information at any time by logging in to your account.
          </p>
          <p>
            You can delete your account at any time from Settings, once you have no open lease. Deleting your account removes your profile,
            listings, drafts and rental requests. Payment records and closed leases are kept, because the other party needs them for their
            records.
          </p>

          <h2>7. Contact Us</h2>
          <p>
            If you have any questions about this Privacy Policy, please contact us at <a href={`mailto:${siteConfig.supportEmail}`}>{siteConfig.supportEmail}</a>.
          </p>
    </LegalPage>
  );
}


