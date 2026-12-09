'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import styles from './credit-guide.module.css';

const marketplace = 'https://dashboard.beyondmarks.ai/dashboard?marketplace=models';

function openGuide(dialog) {
  if (dialog.open) return;
  dialog.showModal();
  dialog.querySelector('h2').focus({ preventScroll: true });
}

export default function CreditGuide({ accountId }) {
  const dialog = useRef(null);
  const reopen = useRef(null);
  const needsAcknowledgement = useRef(false);
  const key = 'academy-credit-guide:v1:' + accountId;

  useEffect(() => {
    try {
      if (localStorage.getItem(key) === 'read') return;
    } catch {
      // The guide still opens when the browser prevents storage access.
    }
    needsAcknowledgement.current = true;
    openGuide(dialog.current);
  }, [key]);

  function acknowledge() {
    try { localStorage.setItem(key, 'read'); } catch {}
    needsAcknowledgement.current = false;
    dialog.current.close();
  }

  return <>
    <div className={styles.shortcuts}>
      <a href={marketplace}>Use credits in Marketplace</a>
      <button ref={reopen} type="button" onClick={() => openGuide(dialog.current)}>How credits work</button>
    </div>
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="credit-guide-title" aria-describedby="credit-guide-intro"
      onCancel={event => { if (needsAcknowledgement.current) event.preventDefault(); }}
      onClose={() => reopen.current?.focus({ preventScroll: true })}>
      <header className={styles.header}>
        <h2 id="credit-guide-title" tabIndex={-1}>Before you spend credits</h2>
        <p id="credit-guide-intro">Your Academy balance pays for AI tools, model unlocks, and Marketplace rentals.</p>
      </header>
      <div className={styles.content}>
        <section className={styles.notice}>
          <h3>Plan credits expire</h3>
          <p>Unused plan credits roll over until your plan ends. An upgrade clears them and starts a new allowance. Purchased recharge credits stay in your wallet.</p>
        </section>
        <div className={styles.actions}>
          <section className={styles.card}>
            <h3>Use credits</h3>
            <p>Check the listed cost before unlocking a model or renting storage. See charges in <strong>Credit history</strong> on the Academy dashboard.</p>
            <a className={styles.action} href={marketplace}>Open Marketplace <span aria-hidden="true">&rarr;</span></a>
          </section>
          <section className={styles.card}>
            <h3>Recharge your balance</h3>
            <p className={styles.rate}><strong>₹50</strong><span>per 100 credits</span></p>
            <p>Available on active Interactive and All Access plans. Credits arrive after payment is confirmed.</p>
            <Link className={styles.action} href="/dashboard/recharge">Recharge credits <span aria-hidden="true">&rarr;</span></Link>
          </section>
        </div>
        <section className={styles.card}>
          <h3>Request a course refund</h3>
          <p>You can request a full refund if all three conditions apply.</p>
          <ul className={styles.conditions}>
            <li>Within <strong>7 calendar days</strong></li>
            <li>Used <strong>at most 10 credits</strong> from the purchase</li>
            <li><strong>No paid lessons</strong> played</li>
          </ul>
          <p>A full refund ends access and removes unused credits from that plan. Approved refunds go to the original payment method.</p>
          <p>For duplicate charges or missing credits, include your payment reference when you contact support.</p>
          <div className={styles.refundLinks}>
            <Link className={styles.action} href="/about#refunds">Full course refund policy <span aria-hidden="true">&rarr;</span></Link>
            <a className={styles.action} href="mailto:contact@beyondmarks.ai?subject=Academy%20refund%20request">Email billing support</a>
          </div>
        </section>
      </div>
      <footer className={styles.footer}>
        <button type="button" onClick={acknowledge}>I’ve read this</button>
      </footer>
    </dialog>
  </>;
}
