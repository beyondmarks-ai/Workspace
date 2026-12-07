"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { useAccount } from '../components/use-account';

const pendingCheckout = 'workspace-pending-checkout';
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

export default function PlanActions({ name, resume, needsPlan }) {
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [error, setError] = useState('');
  const [coupon, setCoupon] = useState('');
  const [quote, setQuote] = useState(null);
  const couponDetails = useRef(null);
  const session = useAccount();
  const planId = name.toLowerCase().replaceAll(' ', '-');

  const confirm = useCallback(async (result) => {
    setConfirmation(result);
    setBusy(true);
    setError('');
    try {
      await paymentRequest({ action:'confirm', ...result });
      window.location.replace('/dashboard');
    } catch (error) {
      if (error.message === 'This payment was refunded.') {
        setConfirmation(null);
        setError(error.message);
      } else {
        setError('Payment confirmation is pending. Check again to see your balance.');
      }
    } finally { setBusy(false); }
  }, []);

  const choose = useCallback(async (action, couponCode) => {
    setError('');
    setBusy(true);
    try {
      if (action === 'quote') {
        setQuote(await paymentRequest({ action:'quote', plan:planId, coupon:couponCode }));
        setBusy(false);
        return;
      }
      await loadCheckout();
      const order = await paymentRequest({ action:'create', plan:planId, coupon:couponCode });
      if (order.confirmed) { window.location.replace('/dashboard'); return; }
      const checkout = new window.Razorpay({
        key:order.key, order_id:order.id, amount:order.amount, currency:'INR',
        name:'Beyond Marks', description:name,
        theme:{color:'#793d1e'}, handler:confirm,
        modal:{ondismiss:() => setBusy(false)}
      });
      checkout.open();
    } catch (err) { setBusy(false); setError(err.message); }
  }, [confirm, name, planId]);

  useEffect(() => {
    if (!resume || !session) return;
    let intent;
    try {
      intent = JSON.parse(sessionStorage.getItem(pendingCheckout));
      if (intent?.plan !== planId || !['pay', 'quote'].includes(intent.action) || typeof intent.coupon !== 'string') return;
      sessionStorage.removeItem(pendingCheckout);
    } catch { return; }
    setCoupon(intent.coupon);
    if (intent.coupon) couponDetails.current.open = true;
    void choose(intent.action, intent.coupon);
  }, [choose, planId, resume, session]);

  function select(action) {
    const couponCode = coupon.trim();
    if (session) {
      void choose(action, couponCode);
      return;
    }
    try {
      sessionStorage.setItem(pendingCheckout, JSON.stringify({ plan: planId, action, coupon: couponCode }));
    } catch {
      // The student can select the plan again after signing in if storage is unavailable.
    }
    window.location.assign('/?signin=1&from=pricing' + (needsPlan ? '&access=required' : ''));
  }

  return <>
    <button className="plan-cta" type="button" disabled={session === undefined || busy} onClick={() => confirmation ? confirm(confirmation) : select('pay')}>
      {busy ? 'Please wait…' : confirmation ? 'Check payment status' : 'Choose ' + name}
    </button>
    <details className="plan-coupon" ref={couponDetails}>
      <summary>Have a coupon?</summary>
      <div>
        <input aria-label={name + ' coupon code'} placeholder="Coupon code" maxLength={24} value={coupon} onChange={event => { setCoupon(event.target.value.toUpperCase()); setQuote(null); }} disabled={busy || !!confirmation} />
        <button type="button" disabled={session === undefined || busy || !coupon.trim() || !!confirmation} onClick={() => select('quote')}>Apply</button>
      </div>
      {quote && <p role="status">Coupon applied. Pay {new Intl.NumberFormat('en-IN', { style:'currency', currency:'INR' }).format(quote.amount / 100)}.</p>}
    </details>
    {error && <p className="preview-session-error" role="status">{error}</p>}
  </>;
}
