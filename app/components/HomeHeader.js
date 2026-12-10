'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import styles from './home-header.module.css';

const products = [
  ['Workspace', 'Classes and learning', '/dashboard'],
  ['Atlas', 'Visual workflows', 'https://atlas.beyondmarks.ai'],
  ['Alter', 'AI chat and creation', 'https://alter.beyondmarks.ai'],
  ['Dashboard', 'Account and credits', 'https://dashboard.beyondmarks.ai/dashboard'],
];
const navigation = [['Products'], ['Course', '/course'], ['Pricing', '/pricing'], ['About', '/about'], ['Contact']];
const academyContacts = [
  ['Email', 'contact@beyondmarks.ai', 'mailto:contact@beyondmarks.ai'],
  ['Phone', '+91 91132 60846', 'tel:+919113260846'],
  ['WhatsApp', '+91 91132 60846', 'https://wa.me/919113260846'],
  ['GitHub', 'beyondmarks-ai', 'https://github.com/beyondmarks-ai'],
  ['Instagram', '@beyondmarks.ai', 'https://www.instagram.com/beyondmarks.ai/'],
];
const developerContacts = [
  ['Email', 'its.rakeshkumar.dev@gmail.com', 'mailto:its.rakeshkumar.dev@gmail.com'],
  ['Instagram', '@its.the.rk', 'https://www.instagram.com/its.the.rk/'],
];

function ContactLinks({ contacts }) {
  return <ul className={styles.contactLinks}>
    {contacts.map(([label, value, href]) => <li key={label}>
      <a href={href}><strong>{label}</strong><span>{value}</span></a>
    </li>)}
  </ul>;
}

export default function HomeHeader({ currentPage } = {}) {
  const [open, setOpen] = useState(null);
  const header = useRef(null);

  useEffect(() => {
    if (!open) return;
    const outside = event => {
      if (!header.current?.contains(event.target)) setOpen(null);
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('focusin', outside);
    };
  }, [open]);

  function escape(event) {
    if (event.key === 'Escape' && open) {
      header.current.querySelector('[aria-expanded="true"]')?.focus();
      setOpen(null);
    }
  }

  return <header ref={header} className={styles.header} onKeyDown={escape}>
    <nav aria-label="Main navigation" className={styles.nav}>
      {navigation.map(([label, href]) => href
        ? <Link key={label} className={styles.item} href={href} aria-current={currentPage === href ? 'page' : undefined}>{label}</Link>
        : <div key={label}>
          <button type="button" className={styles.item} aria-expanded={open === label}
            aria-controls={'home-menu-' + label} onClick={() => setOpen(open === label ? null : label)}>
            {label}{label === 'Products' && <i aria-hidden="true" className={styles.chevron} />}
          </button>
          <div id={'home-menu-' + label} hidden={open !== label}
            className={label === 'Contact' ? `${styles.panel} ${styles.contact}` : styles.panel}>
            {label === 'Products' && products.map(([name, purpose, href]) =>
              <Link href={href} key={name} className={styles.product} onClick={() => setOpen(null)}>
                <span><strong>{name}</strong><small>{purpose}</small></span><span aria-hidden="true">↗</span>
              </Link>)}
            {label === 'Contact' && <>
              <h2>Contact Beyond Marks</h2>
              <div className={styles.contactColumns}>
                <section aria-labelledby="academy-contact-title">
                  <h3 id="academy-contact-title">Academy support</h3>
                  <ContactLinks contacts={academyContacts} />
                </section>
                <section aria-labelledby="developer-contact-title">
                  <h3 id="developer-contact-title">Rakesh Kumar · Developer</h3>
                  <ContactLinks contacts={developerContacts} />
                  <div className={styles.communitySupport}>
                    <h3>Report an issue or suggest a feature</h3>
                    <p>Mention <strong>@dev</strong> in Developer Community for complaints, requests, errors, or bugs. Describe what happened and how to reproduce it.</p>
                    <p>Verified bug reports can earn Academy credits and early access to new models.</p>
                    <Link href="/dashboard/community" onClick={() => setOpen(null)}>Open Developer Community <span aria-hidden="true">↗</span></Link>
                  </div>
                </section>
              </div>
            </>}
          </div>
        </div>)}
    </nav>
  </header>;
}
