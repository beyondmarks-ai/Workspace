'use client';

import { useEffect, useState } from 'react';
import { accountChanged } from '../../components/use-account';
import { loadCheckout, paymentRequest } from '../../components/razorpay-checkout';
import styles from './recharge.module.css';

const formatAmount = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const formatCredits = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
const validQuantity = value => Number.isSafeInteger(value * 50) && value >= 100 && value % 100 === 0;

export default function RechargeForm({ accountId, initialBalance }) {
  const storageKey = 'workspace-recharge:' + accountId;
  const [quantity, setQuantity] = useState('200');
  const [balance, setBalance] = useState(initialBalance);
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const count = Number(quantity);
  const valid = validQuantity(count);

  useEffect(() => {
    let saved;
    try { saved = localStorage.getItem(storageKey); } catch { /* Fall back to the current tab. */ }
    try {
      const order = JSON.parse(saved || sessionStorage.getItem(storageKey));
      if (/^order_[A-Za-z0-9]{1,64}$/.test(order?.id) && validQuantity(order.quantity)) {
        setPending(order);
        setQuantity(String(order.quantity));
      }
    } catch { /* Payment can still be confirmed by the server webhook. */ }
  }, [storageKey]);

  function remember(order) {
    setPending(order);
    try {
      if (order) localStorage.setItem(storageKey, JSON.stringify(order));
      else localStorage.removeItem(storageKey);
    } catch { /* Try session storage if browser-local persistence is disabled. */ }
    try {
      if (order) sessionStorage.setItem(storageKey, JSON.stringify(order));
      else sessionStorage.removeItem(storageKey);
    } catch { /* Preserve the pending state for the current page. */ }
  }

  function complete(result) {
    if (!result.confirmed || !Number.isFinite(result.credits) || !Number.isFinite(result.creditsAdded)) {
      throw new Error('Payment has not been confirmed yet.');
    }
    setBalance(result.credits);
    remember(null);
    accountChanged();
    setMessage(formatCredits.format(result.creditsAdded) + ' credits added to your balance.');
  }

  async function confirm(response) {
    setBusy(true);
    setError('');
    try {
      complete(await paymentRequest({ action: 'confirm', ...response }));
    } catch (cause) {
      setError(cause.message);
    } finally { setBusy(false); }
  }

  async function pay(resume = false) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const order = await paymentRequest(pending
        ? { action: 'recharge-status', orderId: pending.id }
        : { action: 'create', plan: 'recharge', quantity: count });
      const purchased = pending?.quantity ?? count;
      if (order.confirmed) {
        complete(order);
      } else if (!resume && pending) {
        setMessage('Payment has not been confirmed yet. If your bank shows a debit, check again or contact Academy billing before paying again.');
      } else {
        if (order.amount !== purchased * 50) throw new Error('The checkout amount did not match. Please try again.');
        remember({ id: order.id, quantity: purchased });
        await loadCheckout();
        const checkout = new window.Razorpay({
          key: order.key, order_id: order.id, amount: order.amount, currency: 'INR',
          name: 'Beyond Marks', description: formatCredits.format(purchased) + ' Academy credits',
          theme: { color: '#793d1e' }, handler: confirm,
          modal: { ondismiss: () => setBusy(false) },
        });
        checkout.open();
        return;
      }
    } catch (cause) {
      if (cause.message === 'This payment was refunded.') remember(null);
      setError(cause.message);
    }
    setBusy(false);
  }

  return <>
    <p className={styles.balance}>Current balance <strong aria-live="polite">{formatCredits.format(balance ?? 0)} credits</strong></p>
    <form onSubmit={event => { event.preventDefault(); if (valid) void pay(); }}>
      <label htmlFor="recharge-quantity">Credits to add</label>
      <input id="recharge-quantity" type="number" min="100" step="100" inputMode="numeric" required
        value={quantity} onChange={event => setQuantity(event.target.value)} disabled={busy || !!pending}
        aria-describedby="recharge-rate" />
      <p id="recharge-rate">₹0.50 per credit. Buy in multiples of 100. Purchased credits do not expire or reset when your plan credits reset.</p>
      <p className={styles.total}>Total <strong>{valid ? formatAmount.format(count / 2) : '—'}</strong></p>
      <button type="submit" className={styles.primary} disabled={busy || !valid}>
        {busy ? 'Please wait…' : pending ? 'Check payment status' : 'Pay with Razorpay'}
      </button>
      {pending && <div className={styles.actions}>
        <button type="button" disabled={busy} onClick={() => void pay(true)}>Resume payment</button>
        <button type="button" disabled={busy} onClick={() => { remember(null); setError(''); setMessage(''); }}>Change amount</button>
      </div>}
    </form>
    {message && <p role="status" className={styles.message}>{message}</p>}
    {error && <p role="alert" className={styles.error}>{error}</p>}
  </>;
}
