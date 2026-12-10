import Link from 'next/link';
import HomeHeader from '../components/HomeHeader';
import styles from './contact.module.css';

export const metadata = {
  title: 'Contact | Beyond Marks AI Academy',
  description: 'Reach Beyond Marks Academy support, contact developer Rakesh Kumar, or report an issue in Developer Community.',
};

const support = [
  ['mail', 'Email', 'contact@beyondmarks.ai', 'mailto:contact@beyondmarks.ai'],
  ['whatsapp', 'WhatsApp', '+91 91132 60846', 'https://wa.me/919113260846'],
  ['phone', 'Phone', '+91 91132 60846', 'tel:+919113260846'],
];
const socials = [
  ['github', 'GitHub', 'beyondmarks-ai', 'https://github.com/beyondmarks-ai'],
  ['instagram', 'Instagram', '@beyondmarks.ai', 'https://www.instagram.com/beyondmarks.ai/'],
];
const developer = [
  ['mail', 'Email', 'its.rakeshkumar.dev@gmail.com', 'mailto:its.rakeshkumar.dev@gmail.com'],
  ['instagram', 'Instagram', '@its.the.rk', 'https://www.instagram.com/its.the.rk/'],
];

const lineIcons = {
  mail: 'M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Zm-1 2 9 6 9-6',
  phone: 'M8 3H5a2 2 0 0 0-2 2c0 8.8 7.2 16 16 16a2 2 0 0 0 2-2v-3l-5-2-1.5 2a12 12 0 0 1-6.5-6.5L10 8 8 3Z',
  chat: 'M20 11.5a7.5 7.5 0 0 1-7.5 7.5H5l1.2-3A7.5 7.5 0 1 1 20 11.5ZM9 11.5h.01m3.5 0h.01m3.5 0h.01',
};

function ContactIcon({ name }) {
  const path = lineIcons[name];
  return <span className={styles.icon} data-icon={name} aria-hidden="true">
    {path
      ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={path}/></svg>
      : <span className={styles.brandIcon}/>}
  </span>;
}

function ContactLinks({ contacts }) {
  return <ul className={styles.links}>
    {contacts.map(([icon, label, value, href]) => <li key={label}>
      <a href={href}>
        <ContactIcon name={icon}/>
        <span className={styles.linkText}><strong>{label}</strong><span>{value}</span></span>
        <span className={styles.arrow} aria-hidden="true">↗</span>
      </a>
    </li>)}
  </ul>;
}

export default function ContactPage() {
  return <div className={styles.page}>
    <HomeHeader currentPage="/contact"/>
    <main className={styles.wrap}>
      <header className={styles.hero}>
        <Link className={styles.brand} href="/">Beyond Marks AI Academy</Link>
        <h1>Contact <em>Beyond Marks</em></h1>
        <p>Get help with your Academy account, reach the developer, or report an issue.</p>
      </header>

      <div className={styles.columns}>
        <section className={styles.card} aria-labelledby="support-title">
          <h2 id="support-title">Academy support</h2>
          <p>For course access, account questions, and billing.</p>
          <ContactLinks contacts={support}/>
          <h3 className={styles.socialHeading}>Follow Beyond Marks</h3>
          <ContactLinks contacts={socials}/>
        </section>

        <div className={styles.side}>
          <section className={styles.card} aria-labelledby="developer-title">
            <h2 id="developer-title">Contact the developer</h2>
            <p>Rakesh Kumar</p>
            <ContactLinks contacts={developer}/>
          </section>

          <section className={styles.community} aria-labelledby="reports-title">
            <div className={styles.communityHeading}>
              <ContactIcon name="chat"/>
              <h2 id="reports-title">Report an issue</h2>
            </div>
            <p>Mention <strong>@dev</strong> in Developer Community for complaints, requests, errors, or bugs. Include what happened and the steps to reproduce it.</p>
            <p>Verified bug reports can earn Academy credits and early access to new models.</p>
            <Link className={styles.communityLink} href="/dashboard/community">Open Developer Community <span aria-hidden="true">↗</span></Link>
          </section>
        </div>
      </div>
    </main>
  </div>;
}
