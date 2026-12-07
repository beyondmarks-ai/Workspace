"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import AuthDialog from '../components/AuthDialog';
import { useAccount, accountChanged } from '../components/use-account';

let loading;
function loadCheckout() {
  if (window.Razorpay) return Promise.resolve();
  if (!loading) loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = resolve;
    script.onerror = () => {
      script.remove();
      loading = null;
      reject(new Error('Checkout could not load. Please try again.'));
    };
    document.head.appendChild(script);
  });
  return loading;
}

async function paymentRequest(body) {
  const response = await fetch('/api/auth/checkout', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body) });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Checkout is temporarily unavailable.');
  return result;
}

export default function PlanActions({ plan }) {
  const [loginFor, setLoginFor] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [error, setError] = useState('');
  const [coupon, setCoupon] = useState('');
  const [quote, setQuote] = useState(null);
  const session = useAccount();
  const router = useRouter();
  const planId = plan.name.toLowerCase().replaceAll(' ', '-');

  async function confirm(result) {
    setConfirmation(result);
    setBusy(true);
    setError('');
    try {
      await paymentRequest({ action:'confirm', ...result });
      accountChanged();
      router.push('/dashboard');
    } catch (error) {
      if (error.message === 'This payment was refunded.') {
        setConfirmation(null);
        setError(error.message);
      } else {
        setError('Payment confirmation is pending. Check again to see your balance.');
      }
    } finally { setBusy(false); }
  }

  async function choose(action, signedIn = false) {
    setError('');
    if (!signedIn && !session) { setLoginFor(action); return; }
    setBusy(true);
    try {
      if (action === 'quote') {
        setQuote(await paymentRequest({ action:'quote', plan:planId, coupon:coupon.trim() }));
        setBusy(false);
        return;
      }
      await loadCheckout();
      const order = await paymentRequest({ action:'create', plan:planId, coupon:coupon.trim() });
      if (order.confirmed) { accountChanged(); router.push('/dashboard'); return; }
      const checkout = new window.Razorpay({
        key:order.key, order_id:order.id, amount:order.amount, currency:'INR',
        name:'Beyond Marks', description:plan.name,
        theme:{color:'#793d1e'}, handler:confirm,
        modal:{ondismiss:() => setBusy(false)}
      });
      checkout.open();
    } catch (err) { setBusy(false); setError(err.message); }
  }

  return <>
    <button className="plan-cta" type="button" disabled={session === undefined || busy} onClick={() => confirmation ? confirm(confirmation) : choose('pay')}>
      {busy ? 'Please wait…' : confirmation ? 'Check payment status' : 'Choose ' + plan.name}
    </button>
    <details className="plan-coupon">
      <summary>Have a coupon?</summary>
      <div>
        <input aria-label={plan.name + ' coupon code'} placeholder="Coupon code" maxLength={24} value={coupon} onChange={event => { setCoupon(event.target.value.toUpperCase()); setQuote(null); }} disabled={busy || !!confirmation} />
        <button type="button" disabled={session === undefined || busy || !coupon.trim() || !!confirmation} onClick={() => choose('quote')}>Apply</button>
      </div>
      {quote && <p role="status">Coupon applied. Pay {new Intl.NumberFormat('en-IN', { style:'currency', currency:'INR' }).format(quote.amount / 100)}.</p>}
    </details>
    {error && <p className="preview-session-error" role="status">{error}</p>}
    {loginFor && <AuthDialog plan={{...plan, action:loginFor}} onClose={() => setLoginFor('')} onComplete={() => { const action=loginFor; setLoginFor(''); void choose(action,true); }} />}
  </>;
}
