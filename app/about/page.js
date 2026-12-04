import Link from 'next/link';
import Gallery from './gallery';
import styles from './about.module.css';

export const metadata = {
  title: 'About the Academy | Beyond Marks',
  description: 'Explore Beyond Marks video classes, practical work in Atlas and Alter, academy credits, and the Workspace refund policy.',
};

const products = [
  {
    name: 'Workspace', href: '/dashboard', link: 'Enter the classroom',
    description: 'Follow a system design lesson, trace a request from browser to database, then build along with the instructor. Watching videos included in your plan uses zero credits.',
    slides: [
      ['workspace-spotlight', 'Your next class', 'Workspace classroom with the featured lesson about entering a URL'],
      ['classroom', 'The class catalogue', 'Illustrated class outlines for browser requests, APIs and DNS'],
      ['workspace-outline', 'Inside a lesson', 'Open class outline with the problem, system architecture and practical exercise'],
    ],
  },
  {
    name: 'Atlas', href: 'https://atlas.beyondmarks.ai', link: 'Explore Atlas',
    description: 'Turn a question into a visual workflow. Start a concept for 15 credits, explore a subtopic for 5, or spend 1 credit on a chat question or prompt enhancement.',
    slides: [
      ['atlas', 'Ask a question on the canvas', 'A language model diagram with the Ask Atlas conversation open'],
      ['atlas-dispatch', 'Work through a delivery decision', 'Interactive Uber Eats courier dispatch example with timing sliders'],
      ['atlas-streaming', 'Trace a streaming session', 'Spotify Connect diagram showing a listener connecting a laptop to their account'],
    ],
  },
  {
    name: 'Alter', href: 'https://alter.beyondmarks.ai', link: 'Open Alter',
    description: 'Take a problem from class to GPT or another available AI model. Explore a design choice, diagram an idea or create an image using your academy credits. Beyond Marks connects to OpenAI models and Microsoft Azure services.',
    slides: [
      ['alter', 'From conversation to diagram', 'An Alter conversation mapping an idea into a diagram'],
      ['alter-models', 'Choose your model', 'The model selector above the Alter message composer'],
      ['alter-image', 'Generate an image', 'An orange ceramic mug created from a prompt in Alter'],
    ],
  },
];

export default function About() {
  return <main className={styles.page}>
    <div className={styles.mast}>
      <header className={styles.header}>
        <Link className={styles.brand} href="/">Beyond Marks<span>.</span></Link>
        <nav aria-label="About page"><a href="#refunds">Refund policy</a><Link href="/pricing">Pricing</Link></nav>
      </header>
      <section className={styles.hero}>
        <h1>About the <em>Academy</em></h1>
        <p>Learn how real systems work. Follow a class, map the idea in Atlas, and build it for yourself in Alter.</p>
        <a href="#workspace">Inside the academy <span aria-hidden="true">↓</span></a>
      </section>
    </div>
    {products.map(product => <section key={product.name} id={product.name.toLowerCase()} className={styles.product} aria-labelledby={product.name + '-title'}>
      <div className={styles.heading}>
        <div><h2 id={product.name + '-title'}>{product.name}</h2>
          <a href={product.href}>{product.link} <span aria-hidden="true">↗</span></a></div>
        <div><p>{product.description}</p>
          {product.name === 'Workspace' && <p>Selected classes are in development across 12+ languages, including English and Kannada. Kannada lessons may use familiar English technical terms. Practical exercises and AI requests use the balance shown beneath your name.</p>}
        </div>
      </div>
      <Gallery name={product.name} slides={product.slides}/>
    </section>)}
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
  </main>;
}
