import { LEGAL } from '../legal';

/** English privacy policy (draft - must be reviewed by a lawyer before publishing). */
export function PrivacyEn() {
  return (
    <>
      <h1>Privacy Policy</h1>
      <p>
        This policy explains which data is processed when you use the BetonIQ web panel and mobile app (the &quot;Service&quot;), why it is
        processed and what your rights are. The Service is provided by {LEGAL.controller} (&quot;we&quot;).
      </p>

      <h2>1. What data we process</h2>
      <ul>
        <li><strong>Account data:</strong> full name, email address, an irreversible hash of your password, phone and job title (if provided).</li>
        <li><strong>Company data:</strong> company name, tax number, address, plants, logo and report branding settings.</li>
        <li><strong>Quality records:</strong> sample, test, field control and nonconformity records your company enters into the Service.</li>
        <li><strong>Usage and security logs:</strong> sign-in times, IP address, device/browser details and audit logs of changes.</li>
        <li><strong>Subscription data:</strong> plan and subscription status. Payments are taken by Google Play or the App Store; your card details never reach us.</li>
      </ul>

      <h2>2. Why we process it</h2>
      <ul>
        <li>to create your account, verify your identity and provide the Service,</li>
        <li>to show your company&apos;s records only to authorised people and keep them secure,</li>
        <li>to send service emails such as invitations, password resets and trial reminders,</li>
        <li>to meet our legal obligations and to use as evidence in disputes.</li>
      </ul>
      <p>We do not sell your data and do not use it for advertising.</p>

      <h2>3. Who we share it with</h2>
      <p>To provide the Service we share data with the following providers, only as far as necessary:</p>
      <ul>
        <li><strong>Supabase</strong> - database, authentication and file storage ({LEGAL.hostingRegion.en}),</li>
        <li><strong>Email service provider</strong> - delivery of service emails,</li>
        <li><strong>Google / Apple</strong> - app stores and subscription payments,</li>
        <li><strong>Cloudflare</strong> - bot protection on the sign-up form.</li>
      </ul>
      <p>Some of these providers process data outside Türkiye. International transfers follow Article 9 of the Turkish Law No. 6698.</p>

      <h2>4. Who sees it inside a company</h2>
      <p>
        Quality records are visible only to users your company administrator authorises, to the extent their role allows. Companies
        cannot see each other&apos;s data.
      </p>

      <h2>5. How long we keep it</h2>
      <p>
        Account data is kept while your account is open. When you delete your account, your personal data is deleted or anonymised.
        Your company&apos;s quality records are kept even after your account is deleted, because of legal retention obligations, and are
        shown as &quot;Deleted user&quot;.
      </p>

      <h2>6. Your rights and deleting your account</h2>
      <p>
        You have the right to access, correct, delete and object to the processing of your data. You can delete your account yourself
        in the web panel under <strong>My profile → Delete account</strong>, or in the mobile app under <strong>Profile → Delete account</strong>.
      </p>

      <h2>7. Users in the EEA and the UK (GDPR)</h2>
      <p>If you use the Service from the European Economic Area or the United Kingdom, the following also applies:</p>
      <ul>
        <li>
          <strong>Legal bases:</strong> performance of a contract (providing the Service), compliance with legal obligations, and our
          legitimate interests (security, fraud prevention, improving the Service).
        </li>
        <li>
          <strong>Your rights:</strong> access, rectification, erasure, restriction of processing, data portability and objection. You can
          export your company&apos;s data as CSV in the web panel.
        </li>
        <li>
          <strong>International transfers:</strong> where data leaves the EEA/UK, we rely on appropriate safeguards such as the European
          Commission&apos;s Standard Contractual Clauses used by our providers.
        </li>
        <li><strong>Complaints:</strong> you may lodge a complaint with your local data protection supervisory authority.</li>
      </ul>

      <h2>8. Security</h2>
      <p>
        Connections are encrypted (HTTPS). Company data is separated at database level, and every change is written to tamper-proof audit
        logs.
      </p>

      <h2>9. Children</h2>
      <p>The Service is for business use and is not intended for anyone under 18.</p>

      <h2>10. Changes</h2>
      <p>When we update this policy we publish the new version on this page and notify significant changes by email.</p>
    </>
  );
}
