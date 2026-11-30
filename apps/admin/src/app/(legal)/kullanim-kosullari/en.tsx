import { LEGAL } from '../legal';

/** English terms of use (draft - must be reviewed by a lawyer before publishing). */
export function TermsEn() {
  return (
    <>
      <h1>Terms of Use</h1>
      <p>
        These terms govern the use of the BetonIQ concrete quality management service (the &quot;Service&quot;) provided by{' '}
        {LEGAL.controller}. By creating an account you accept these terms.
      </p>

      <h2>1. The Service</h2>
      <p>
        BetonIQ is a software service offering sample tracking, laboratory results, field control, nonconformity management and reporting
        tools for ready-mix concrete plants and independent laboratories. The scope of the Service may evolve over time.
      </p>

      <h2>2. Account and company</h2>
      <ul>
        <li>You must provide accurate information when signing up and keep your password secret.</li>
        <li>The user who creates a company becomes its administrator; the company is responsible for inviting and authorising its staff.</li>
        <li>The company is responsible for the accuracy and lawfulness of the data it enters.</li>
      </ul>

      <h2>3. Trial and subscription</h2>
      <ul>
        <li>New companies start with a 14-day free trial. Each user can open only one trial company.</li>
        <li>Subscriptions are purchased through Google Play or the App Store; payment, renewal, cancellation and refunds follow those stores&apos; terms.</li>
        <li>
          When a subscription ends, the company switches to <strong>read-only</strong> mode: data is not deleted and can be viewed and
          exported, but no new records can be added.
        </li>
        <li>Prices and plan limits (for example, the number of plants) are shown on the store page and in the app.</li>
      </ul>

      <h2>4. EBİS and official systems</h2>
      <p>
        The EBİS section in BetonIQ is for <strong>manual tracking</strong> only. The Service does not integrate automatically with EBİS or
        any other official system; making official notifications correctly and on time is the user&apos;s responsibility.
      </p>

      <h2>5. Professional responsibility</h2>
      <p>
        The Service is a tool that helps record and calculate quality processes. Evaluating test results, deciding conformity with the
        relevant standards and professional responsibility remain with your authorised staff.
      </p>

      <h2>6. Unacceptable use</h2>
      <ul>
        <li>attempting to access other companies&apos; data or to bypass security measures,</li>
        <li>using the Service for unlawful purposes or in ways that infringe others&apos; rights,</li>
        <li>sending automated requests that disrupt the Service are prohibited.</li>
      </ul>

      <h2>7. Availability</h2>
      <p>
        We take reasonable care to provide the Service without interruption; however, maintenance, updates or third-party infrastructure
        may cause outages. We recommend exporting your important data regularly.
      </p>

      <h2>8. Limitation of liability</h2>
      <p>
        To the extent permitted by law, we are not liable for indirect damages or loss of profit. In any case our liability is limited to
        the amount you paid for the Service in the 12 months before the damage occurred.
      </p>

      <h2>9. Termination</h2>
      <p>
        You can close your company at any time under <strong>Company settings → Close company</strong>. We reserve the right to suspend an
        account in case of serious breach of these terms.
      </p>

      <h2>10. Governing law</h2>
      <p>These terms are governed by the laws of the Republic of Türkiye.</p>
    </>
  );
}
