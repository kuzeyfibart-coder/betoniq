import { LEGAL } from '../legal';

/**
 * English translation of the KVKK (Turkish Personal Data Protection Law) notice.
 * Draft - must be reviewed by a lawyer before publishing.
 */
export function KvkkEn() {
  return (
    <>
      <h1>KVKK Privacy Notice (Türkiye)</h1>
      <p>
        Under the Turkish Personal Data Protection Law No. 6698 (&quot;KVKK&quot;), {LEGAL.controller}, as data controller, informs you
        that your personal data is processed as described below.
      </p>

      <h2>1. Personal data processed</h2>
      <ul>
        <li>Identity and contact: full name, email, phone, job title,</li>
        <li>Customer transactions: company and plant details, subscription status,</li>
        <li>Transaction security: IP address, sign-in records, audit (log) records,</li>
        <li>Professional: staff details included in quality records entered into the Service.</li>
      </ul>

      <h2>2. Purposes of processing</h2>
      <p>
        Entering into and performing the service contract, identity verification, ensuring information security, preventing unauthorised
        access, sending service notifications and fulfilling legal obligations.
      </p>

      <h2>3. Legal grounds</h2>
      <p>
        Under KVKK Art. 5/2: entering into and performing a contract (c), fulfilling a legal obligation (ç), establishing, exercising or
        protecting a right (e) and legitimate interest (f).
      </p>

      <h2>4. Transfers</h2>
      <p>
        Your personal data may be transferred to hosting, authentication and email service providers and to app stores as far as needed to
        provide the Service. Our database is hosted in {LEGAL.hostingRegion.en}; transfers abroad comply with KVKK Art. 9.
      </p>

      <h2>5. Method of collection</h2>
      <p>Data is collected electronically, by automated and partly automated means, when you sign up for and use the Service.</p>

      <h2>6. Your rights (KVKK Art. 11)</h2>
      <ul>
        <li>to learn whether your personal data is processed and to request information,</li>
        <li>to learn the purpose of processing and whether it is used accordingly,</li>
        <li>to know the third parties to whom it is transferred,</li>
        <li>to request correction if incomplete or inaccurate and, where the conditions are met, deletion,</li>
        <li>to object to a result against you arising solely from automated analysis,</li>
        <li>to claim compensation for damage caused by unlawful processing.</li>
      </ul>
      <p>
        You can send your requests to <a href={`mailto:${LEGAL.contactEmail}`}>{LEGAL.contactEmail}</a>. Requests are answered free of
        charge within 30 days at the latest.
      </p>
    </>
  );
}
