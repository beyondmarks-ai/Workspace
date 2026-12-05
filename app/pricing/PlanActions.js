"use client";

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import AuthDialog from '../components/AuthDialog';
import { useAccount, accountChanged } from '../components/use-account';
import { previewDashboardUrl } from '../components/preview-session.mjs';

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
  const session = useAccount();
  const router = useRouter();
  const planId = plan.name.toLowerCase().replaceAll(' ', '-');

  useEffect(() => {
    if (!session || new URLSearchParams(location.search).get('resume') !== '1') return;
    const raw = sessionStorage.getItem('workspace-plan-resume');
    if (!raw) return;
    let saved;
    try { saved=JSON.parse(raw); } catch { return; }
    if (saved?.plan !== plan.name || !['pay','preview'].includes(saved.action)) return;
    sessionStorage.removeItem('workspace-plan-resume');
    void choose(saved.action,true);
  }, [session,plan.name]);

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
    if (action === 'preview') { router.push(previewDashboardUrl(planId)); return; }
    setBusy(true);
    try {
      await loadCheckout();
      const order = await paymentRequest({ action:'create', plan:planId });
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
    <button className="plan-preview" type="button" disabled={session === undefined || busy} onClick={() => choose('preview')}>Preview your dashboard &#8599;</button>
    {error && <p className="preview-session-error" role="status">{error}</p>}
    {loginFor && <AuthDialog plan={{...plan, action:loginFor}} onClose={() => setLoginFor('')} onComplete={() => { const action=loginFor; setLoginFor(''); void choose(action,true); }} />}
  </>;
}
