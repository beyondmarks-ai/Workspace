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
          <div id={'home-menu-' + label} hidden={open !== label} className={styles.panel}>
            {label === 'Products' && products.map(([name, purpose, href]) =>
              <Link href={href} key={name} className={styles.product} onClick={() => setOpen(null)}>
                <span><strong>{name}</strong><small>{purpose}</small></span><span aria-hidden="true">↗</span>
              </Link>)}
            {label === 'Contact' && <><h2>Contact Beyond Marks</h2><a className={styles.email} href="mailto:contact@beyondmarks.ai">contact@beyondmarks.ai</a></>}
          </div>
        </div>)}
    </nav>
  </header>;
}
