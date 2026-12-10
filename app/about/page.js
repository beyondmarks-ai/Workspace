import Image from 'next/image';
import Link from 'next/link';
import { demoCertificate } from '../../lib/academy-certificates.mjs';
import Gallery from './gallery';
import styles from './about.module.css';

export const metadata = {
  title: 'About the Academy | Beyond Marks Online',
  description: 'Download the Codex notes and see how to use Developer Community, recharge Academy credits, and verify your certificate.',
};

const codexNotes = '/about/Beyond-Marks-Codex-Notes.pdf';

const products = [
  {
    name: 'Workspace', href: '/dashboard', link: 'Enter the classroom',
    description: 'Explore 120 system design outlines, from browser requests to distributed systems. The classroom includes a free video player demo. Lesson recordings are in development.',
    slides: [
      ['workspace-spotlight-current', 'Your next class', 'Workspace dashboard with the featured lesson about what happens when you enter a URL'],
      ['workspace-catalog-current', 'The class catalogue', 'Workspace class catalogue with a session selector and six illustrated system design lessons'],
      ['workspace-outline-current', 'Inside a lesson', 'Open lesson outline with class format topics covering system architecture, trade-offs and a practical exercise'],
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
    description: 'Take a problem from class to GPT or another available AI model. Explore a design choice, diagram an idea or create an image using your academy credits. Beyond Marks Online connects to OpenAI models and Microsoft Azure services.',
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
        <Link className={styles.brand} href="/">Beyond Marks Online</Link>
        <nav aria-label="About page">
          <a href="#notes">Notes</a><a href="#community">Community</a><a href="#recharge">Recharge</a>
          <a href="#certificate">Certificates</a><a href="#refunds">Refund policy</a><Link href="/pricing">Pricing</Link><Link href="/contact">Contact</Link>
        </nav>
      </header>
      <section className={styles.hero}>
        <h1>About the <em>Academy</em></h1>
        <p>Study, map and build real systems.</p>
        <a href="#workspace">Inside the academy <span aria-hidden="true">↓</span></a>
      </section>
    </div>
    {products.map(product => <section key={product.name} id={product.name.toLowerCase()} className={styles.product} aria-labelledby={product.name + '-title'}>
      <div className={styles.heading}>
        <div><h2 id={product.name + '-title'}>{product.name}</h2>
          <a href={product.href}>{product.link} <span aria-hidden="true">↗</span></a></div>
        <div><p>{product.description}</p>
          {product.name === 'Workspace' && <p>English and Kannada are among the languages planned for recordings. Reading outlines, trying the player demo and working independently on project briefs use no credits. AI actions may spend credits.</p>}
        </div>
      </div>
      <Gallery name={product.name} slides={product.slides}/>
    </section>)}
      <section id="notes" className={styles.guide} aria-labelledby="notes-heading">
        <div className={styles.guideCopy}>
          <h2 id="notes-heading">Codex notes</h2>
          <p>Download the beginner’s guide to Codex. The 10-page PDF walks through signing in, using slash commands, choosing models and permissions, and testing and reviewing your first code change.</p>
          <div className={styles.guideActions}>
            <a className={styles.guideButton} href={codexNotes} download>Download Codex notes (PDF)</a>
            <a href={codexNotes}>Open PDF</a>
          </div>
          <p>The guide uses the standard Codex CLI. For the Academy version and its credit-based sign-in, open <strong>Codex</strong> in the <a href="https://dashboard.beyondmarks.ai/dashboard">Workshop dashboard</a> for the Academy installation steps.</p>
        </div>
        <figure className={styles.notesPreview}>
          <Image src="/about/codex-notes-cover.webp" width={417} height={545} sizes="(max-width: 740px) 72vw, 320px"
            alt="First page of the Beyond Marks Codex notes, introducing the terminal and a first command" />
          <figcaption>Beyond-Marks-Codex-Notes.pdf</figcaption>
        </figure>
      </section>
      <section id="community" className={styles.guide} aria-labelledby="community-heading">
        <div className={styles.guideCopy}>
          <h2 id="community-heading">Developer Community</h2>
          <p>Ask for help with a build, share a project update, or find someone to work with. Discussions are available to signed-in Academy members with Community access.</p>
          <ol>
            <li>Open <strong>Developer Community</strong> from the dashboard menu. On your first visit, choose a unique username and a display name. You can add a profile picture.</li>
            <li>Start a discussion and pick a category, or open an existing thread to reply. You can add media, GIFs and emojis.</li>
            <li>Check <strong>Activity</strong> for replies to your discussions and comments.</li>
          </ol>
          <div className={styles.guideActions}><Link className={styles.guideButton} href="/dashboard/community">Open Developer Community</Link></div>
        </div>
        <figure className={styles.guideScreenshot}>
          <a href="/about/community-discussions-dark.webp" aria-label="View the full-size Developer Community dark mode screenshot">
            <Image src="/about/community-discussions-dark.webp" width={1280} height={950} sizes="(max-width: 740px) 88vw, 52vw"
              alt="Developer Community in dark mode with categories, sample discussions and the Start a discussion button" />
          </a>
          <figcaption>Dark mode with sample discussions</figcaption>
        </figure>
      </section>
      <section id="recharge" className={styles.guide} aria-labelledby="recharge-heading">
        <div className={styles.guideCopy}>
          <h2 id="recharge-heading">Recharge credits</h2>
          <p>Students with an active <strong>Interactive</strong> or <strong>All Access</strong> plan can add credits from the dashboard’s <strong>Recharge</strong> menu.</p>
          <ol>
            <li>Enter at least <strong>100 credits</strong> in multiples of 100. Credits cost ₹0.50 each, so 200 credits cost ₹100.</li>
            <li>Review the total and select <strong>Pay with Razorpay</strong>. Credits appear in your wallet after payment is confirmed.</li>
            <li>If checkout closes before confirmation, use <strong>Check payment status</strong> or <strong>Resume payment</strong> on the Recharge page.</li>
          </ol>
          <p>Purchased credits stay in your wallet when unused daily plan credits expire.</p>
          <div className={styles.guideActions}><Link className={styles.guideButton} href="/dashboard/recharge">Open Recharge</Link></div>
        </div>
        <figure className={styles.guideScreenshot}>
          <a href="/about/recharge-form.webp" aria-label="View the full-size Recharge screenshot">
            <Image src="/about/recharge-form.webp" width={563} height={476} sizes="(max-width: 740px) 88vw, 480px"
              alt="Recharge form with 200 credits selected, a total of ₹100 and a Pay with Razorpay button" />
          </a>
          <figcaption>Example checkout for 200 credits</figcaption>
        </figure>
      </section>
      <section id="certificate" className={styles.certificate} aria-labelledby="certificate-heading">
        <h2 id="certificate-heading">Course certificates</h2>
        <Link className={styles.verify} href="/certificates">Verify a certificate</Link>
        <figure>
          <a href={demoCertificate.image} aria-label="View full-size sample certificate">
            <Image src={demoCertificate.image} alt="Green-and-gold Beyond Marks AI Academy certificate presented to Student, with DEMO as the certificate ID."
              width={1536} height={1024} sizes="(max-width: 960px) 88vw, 840px" />
          </a>
          <figcaption>Sample certificate for System Design and AI Engineer</figcaption>
        </figure>
      </section>
      <section id="refunds" className={styles.policy} aria-labelledby="policy-heading">
        <div><h2 id="policy-heading">Refund policy</h2><p>For Classes, Interactive and All Access purchases.</p></div>
        <div className={styles.terms}>
          <h3>Trying a plan</h3>
          <p>You can ask support to review a full refund within <strong>7 calendar days of payment</strong> if you have used <strong>at most 10 credits</strong> from that purchase and have only watched introductions or free previews, or watched nothing. Reading an outline or replaying a free demo is fine.</p>
          <details><summary>Paid videos and the 10-credit limit</summary><p>Eligibility ends as soon as a paid lesson starts playing or your successful usage exceeds 10 credits, whichever comes first. A video that fails before playback starts does not count. A 15-credit workflow crosses the limit in one action.</p><p>Usage of plan credits adds up across Academy tools and allowance refreshes, including after a three-day reset. Credits restored after a failed action are excluded.</p></details>
          <details><summary>Exceptions for billing and service problems</summary><p>We review these cases regardless of the seven-day window, playback or credit usage.</p><ul>
            <li><strong>Duplicate payment.</strong> We refund the extra captured charge in full. You keep your intended purchase.</li>
            <li><strong>Missing access or credits.</strong> Once we confirm payment, you can choose activation or a full refund for the undelivered purchase.</li>
            <li><strong>Service outage.</strong> If we cannot restore a paid feature within two business days of your report, choose an extension or a proportionate refund for the affected time.</li>
            <li><strong>Pending or failed payment.</strong> Send the payment reference so we can trace the debit and confirm whether it is being reversed or qualifies for a refund.</li>
          </ul></details>
          <details><summary>How a refund affects your balance</summary><p>A full refund ends access and future allowances from that purchase and removes its unspent plan credits. Purchased recharge credits stay in your wallet. Refunding an upgrade can restore the previous plan through its original end date if it is still active. A partial outage refund keeps the plan active through its original end date.</p></details>
          <details><summary>How to request a refund</summary><p>Email <a href="mailto:contact@beyondmarks.ai?subject=Workspace%20refund%20request">contact@beyondmarks.ai</a> with your account email or phone number, plan, payment date, payment ID if available, and what happened. We aim to reply within two business days.</p><p>Approved refunds go to the original payment method. We send a reference once the refund is initiated. Your bank determines when it appears on your statement. Your rights under applicable consumer law are preserved.</p></details>
        </div>
      </section>
  </main>;
}
