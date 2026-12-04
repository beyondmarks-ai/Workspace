import Link from 'next/link';
import Image from 'next/image';
import styles from './about.module.css';

export const metadata = {
  title: 'About the Academy | Beyond Marks',
  description: 'Explore Beyond Marks video classes, practical work in Atlas and Alter, academy credits, and the Workspace refund policy.',
};

export default function About() {
  return <main className={styles.page}>
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link className={styles.brand} href="/">Beyond Marks<span>.</span></Link>
        <nav aria-label="About page"><a href="#refunds">Refund policy</a><Link href="/pricing">Pricing</Link></nav>
      </header>

      <section className={styles.hero}>
        <div>
          <h1>About the <em>Academy</em></h1>
          <p>Follow a real system design lesson, trace how the system works, then build a version of your own alongside the instructor.</p>
          <p>We’re developing selected classes across 12+ languages, including English and Kannada. Language options depend on the lesson. You may hear familiar English technical terms in Kannada explanations.</p>
          <Link className={styles.action} href="/dashboard">Explore the classroom <span aria-hidden="true">→</span></Link>
        </div>
        <figure className={styles.classroom}>
          <Image src="/about/classroom.webp" alt="Workspace class catalogue with illustrated lessons on URLs, browser requests and APIs" width={1016} height={588} priority sizes="(max-width: 780px) 92vw, 52vw"/>
          <figcaption>Workspace <span>System Design Foundations</span></figcaption>
        </figure>
      </section>

      <section className={styles.tools} aria-labelledby="practice">
        <h2 id="practice">From class to practice</h2>
        <p className={styles.intro}>Watching video classes included in your plan uses zero credits. Hands-on exercises and AI actions use your shared academy credits. You can check your balance beneath your name in the classroom.</p>
        <div className={styles.cards}>
          <article><Image src="/about/atlas.webp" alt="Atlas workflow canvas showing a prompt moving through a language model, with Ask Atlas open" width={1230} height={770} sizes="(max-width: 780px) 92vw, 46vw"/>
            <div><h3>Map a concept in Atlas</h3><p>Ask how a system works and follow its steps on a visual canvas. A new workflow costs 15 credits, a subtopic costs 5, and a chat question or prompt enhancement costs 1.</p><a href="https://atlas.beyondmarks.ai">Open Atlas <span aria-hidden="true">↗</span></a></div>
          </article>
          <article><Image src="/about/alter.webp" alt="An Alter conversation turning a product idea into a workspace diagram" width={885} height={626} sizes="(max-width: 780px) 92vw, 46vw"/>
            <div><h3>Try an idea in Alter</h3><p>Take an example from class, ask GPT to explain a design choice, or try another available AI model. Beyond Marks connects to OpenAI models and Microsoft Azure services. Your AI requests use academy credits.</p><a href="https://alter.beyondmarks.ai">Open Alter <span aria-hidden="true">↗</span></a></div>
          </article>
        </div>
      </section>

      <section id="refunds" className={styles.policy} aria-labelledby="policy-heading">
        <div><h2 id="policy-heading">Refund policy</h2><p>For Classes, Interactive and All Access purchases.</p></div>
        <div className={styles.terms}>
          <h3>Trying a plan</h3>
          <p>You can request a full refund within <strong>7 calendar days</strong> if you have used <strong>at most 10 credits</strong> from that purchase and have only watched introductions or free previews, or watched nothing. Opening a class or replaying its introduction is fine.</p>
          <details><summary>Paid videos and the 10-credit limit</summary><p>Eligibility ends as soon as a paid lesson starts playing or your successful usage exceeds 10 credits, whichever comes first. A video that fails before playback starts does not count. A 15-credit workflow crosses the limit in one action.</p><p>Usage adds up across Atlas and Alter and across daily or weekly allowance refreshes. Credits restored after a failed action are excluded. For an advance renewal, you can request a refund before the new term begins, and its seven-day window starts when the new term begins.</p></details>
          <details><summary>Exceptions for billing and service problems</summary><p>We review these cases regardless of the seven-day window, playback or credit usage.</p><ul>
            <li><strong>Duplicate payment.</strong> We refund the extra captured charge in full. You keep your intended purchase.</li>
            <li><strong>Missing access or credits.</strong> Once we confirm payment, you can choose activation or a full refund for the undelivered purchase.</li>
            <li><strong>Service outage.</strong> If we cannot restore a paid feature within two business days of your report, choose an extension or a proportionate refund for the affected time.</li>
            <li><strong>Pending or failed payment.</strong> Send the payment reference so we can trace the debit and confirm whether it is being reversed or qualifies for a refund.</li>
          </ul></details>
          <details><summary>How a refund affects your balance</summary><p>A full refund ends access and future allowances from that purchase and removes its unspent credits. You keep independent credits and other purchases. A partial outage refund keeps the plan active through its original end date.</p></details>
          <details><summary>How to request a refund</summary><p>Email <a href="mailto:contact@beyondmarks.ai?subject=Workspace%20refund%20request">contact@beyondmarks.ai</a> with your account email or phone number, plan, payment date, payment ID if available, and what happened. We aim to reply within two business days.</p><p>Approved refunds go to the original payment method. We send a reference once the refund is initiated. Your bank determines when it appears on your statement. Your rights under applicable consumer law are preserved.</p></details>
        </div>
      </section>
    </div>
  </main>;
}
