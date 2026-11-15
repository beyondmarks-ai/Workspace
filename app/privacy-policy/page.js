import styles from './privacy-policy.module.css';

export const metadata = {
  title: 'Privacy policy | Maya and Codex | Beyond Marks AI Academy',
  description: 'How Beyond Marks AI Academy handles information used by its Maya and Codex assistants, including WhatsApp messages, voice calls and data deletion requests.',
  alternates: { canonical: 'https://beyondmarks.ai/privacy-policy' },
};

export default function PrivacyPolicy() {
  return (
    <main className={styles.page}>
      <article className={styles.document}>
        <a className={styles.brand} href="/">Beyond Marks AI Academy</a>
        <header className={styles.header}>
          <p className={styles.eyebrow}>Maya and Codex</p>
          <h1>Privacy policy</h1>
          <p>Effective date: <time dateTime="2026-11-15">15 November 2026</time></p>
        </header>

        <p>Beyond Marks AI Academy operates the Maya and Codex AI assistants. This policy explains how we collect, use, store and share information when you contact these assistants through WhatsApp or telephone, use their connected task features, or visit this policy page. It covers the Maya app connected to the WhatsApp Business Platform and the Codex business number.</p>

        <section aria-labelledby="information">
          <h2 id="information">Information we collect</h2>
          <ul>
            <li><strong>WhatsApp information:</strong> your phone number, message content, message identifiers, timestamps, and delivery or read status information supplied by WhatsApp. If you send attachments, the service may receive their identifiers and related metadata.</li>
            <li><strong>Voice calls:</strong> caller information, audio, recordings, transcripts, call timing and the requests you make. Our voice service provider may record and transcribe calls to operate the assistant and support troubleshooting.</li>
            <li><strong>Requested tasks and memory:</strong> instructions, file names and paths, selected file contents, project ideas, task results, reminders, and information you explicitly ask the assistant to remember. Connected services are accessed when needed for an authorized task.</li>
            <li><strong>Technical information:</strong> service errors and usage records. Website hosting and network providers may process your IP address, browser information and request logs when serving this page.</li>
          </ul>
          <p>Please avoid sending passwords, verification codes, payment-card details, or information you do not have permission to share. Only share the information needed for your request.</p>
        </section>

        <section aria-labelledby="use">
          <h2 id="use">How we use information</h2>
          <p>We use information to receive and respond to requests, operate voice and messaging features, carry out authorized tasks, provide requested reminders and callbacks, maintain requested memory, and diagnose failures. We also use limited technical records to protect the service and prevent misuse.</p>
          <p>The WhatsApp receiver currently stores incoming messages and delivery events. Receiving a WhatsApp message does not by itself authorize computer control or connect the sender to the owner's private files. Voice, task and memory features have separate access controls.</p>
        </section>

        <section aria-labelledby="sharing">
          <h2 id="sharing">Service providers and sharing</h2>
          <p>Information needed for a feature may be processed by service providers, including Meta/WhatsApp for messaging, Sarvam and its telephony providers for calls, Microsoft Azure for AI and memory services, Google Cloud for AI and web research, Firecrawl for retrieving public web information, and Hostinger for website hosting. The providers used depend on the feature and request. They may process information on servers outside your country under their own terms and privacy policies.</p>
          <p>AI services may receive the request and relevant context needed to produce a response. If you authorize sending a file or message, its contents and the necessary recipient information are shared with that recipient and the delivery service. We may also disclose information when required by law or to protect people and the security of the service.</p>
          <p>We do not sell your personal information.</p>
        </section>

        <section aria-labelledby="storage">
          <h2 id="storage">Storage and retention</h2>
          <p>WhatsApp message content and delivery events are stored in a local database on the operator's computer, separately from the assistant's task memory. Task records and files may also be stored locally. Explicitly saved assistant memory may be indexed in Microsoft Azure. Call recordings and transcripts may remain in the voice provider's call history.</p>
          <p>The local WhatsApp inbox currently has no automatic expiry period: records remain until manually deleted. Requested memory and task artifacts can also persist until removed. Contact us to request deletion. Provider records and backups may follow separate retention periods, and we may retain information that we are legally required to keep.</p>
        </section>

        <section aria-labelledby="choices">
          <h2 id="choices">Your choices and deletion requests</h2>
          <p>You can stop contacting the assistants at any time. For access, correction or deletion of your information, or to withdraw permission for further optional processing, email <a href="mailto:contact@beyondmarks.ai">contact@beyondmarks.ai</a> with the subject <strong>Privacy request</strong>.</p>
          <p>Include the phone number you used, the approximate interaction date and what you want us to access, correct or delete. Do not include passwords or verification codes. We may ask for information needed to verify that the records belong to you before acting. Requests are reviewed manually; deletion is not automatic when you remove a chat from your phone.</p>
          <p>Depending on where you live, you may have additional rights under applicable data-protection law. Contact us to exercise those rights or raise a privacy concern.</p>
        </section>

        <section aria-labelledby="security">
          <h2 id="security">Security</h2>
          <p>We use access controls, protected credential storage, HTTPS for public service connections and signature verification for incoming WhatsApp events. These measures reduce risk, but no system can guarantee absolute security.</p>
        </section>

        <section aria-labelledby="website">
          <h2 id="website">This page and other services</h2>
          <p>This policy page does not ask you to sign in or submit information. It uses the website's shared styles and fonts; font and hosting providers receive the network requests needed to display it. Other Beyond Marks website features, such as student accounts and document tools, may process additional information described in their own notices.</p>
        </section>

        <section aria-labelledby="updates">
          <h2 id="updates">Changes and contact</h2>
          <p>We update this page when these practices change and revise the effective date above. For questions about this policy, contact Beyond Marks AI Academy at <a href="mailto:contact@beyondmarks.ai">contact@beyondmarks.ai</a>.</p>
        </section>
        <footer className={styles.footer}><a href="/">Return to Beyond Marks</a></footer>
      </article>
    </main>
  );
}
