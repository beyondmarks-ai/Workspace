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
        <p id="credit-guide-intro">See what uses your balance, when credits expire, and how to recharge or request a refund.</p>
      </header>
      <div className={styles.content}>
        <section className={styles.notice}>
          <h3>Plan credits expire</h3>
          <p>Unused plan credits roll over until your plan ends. Upgrading clears unused plan credits and starts the new plan's allowance. Purchased recharge credits stay in your wallet.</p>
        </section>
        <section>
          <h3>Use credits</h3>
          <p>Check the listed cost before unlocking a model or renting storage in Marketplace. AI actions in Academy tools also use credits. Review deductions in <strong>Credit history</strong> on the Academy dashboard.</p>
        </section>
        <section>
          <h3>Recharge your balance</h3>
          <p>With an active Interactive or All Access plan, use <Link href="/dashboard/recharge">Recharge credits</Link> to buy in blocks of 100. Each credit costs ₹0.50, so 100 credits cost ₹50. Credits are added after payment confirmation.</p>
        </section>
        <section>
          <h3>Request a refund</h3>
          <p>For course purchases, you can request a full refund within 7 calendar days if you used at most 10 credits from the purchase and have only watched free previews or introductions, or watched nothing. A full refund ends access and removes the purchase's unused plan credits. Approved refunds go to the original payment method.</p>
          <p>For duplicate charges, missing credits, or other payment issues, email <a href="mailto:contact@beyondmarks.ai">contact@beyondmarks.ai</a> with your payment reference. Read the <Link href="/about#refunds">full course refund policy</Link> for eligibility and exceptions.</p>
        </section>
      </div>
      <footer className={styles.footer}>
        <button type="button" onClick={acknowledge}>I’ve read this</button>
      </footer>
    </dialog>
  </>;
}
