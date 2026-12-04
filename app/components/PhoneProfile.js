'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { accountRequest } from './use-account';
import { needsPhoneName } from './phone-profile.mjs';
import PricingBackdrop from './PricingBackdrop';
import styles from './workspace-landing.module.css';
import './auth-dialog.css';

export default function PhoneProfile({ account }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save(event) {
    event.preventDefault();
    const name = event.currentTarget.elements.fullName.value.trim();
    if (needsPhoneName({ ...account, name })) { setError('Enter your full name to continue.'); return; }
    setBusy(true); setError('');
    try {
      await accountRequest({ name }, 'PATCH');
      router.refresh();
    } catch (cause) { setError(cause.message); }
    finally { setBusy(false); }
  }
  return <main className={`auth-dialog auth-home ${styles.page}`}>
    <PricingBackdrop />
    <div className="auth-panel"><section className="auth-card"><div className="auth-card-content">
      <h1>Complete your profile</h1>
      <form onSubmit={save}>
        <label className="auth-field">Full name<input name="fullName" autoComplete="name" maxLength={100} required autoFocus /></label>
        <label className="auth-field">Verified phone number<input type="tel" value={account.verifiedPhone} readOnly /></label>
        <button type="submit" className={`auth-submit ${styles.enter}`} disabled={busy}>{busy ? 'Saving…' : 'Save and continue'}</button>
        {error && <p className="auth-message" role="alert">{error}</p>}
      </form>
    </div></section></div>
  </main>;
}
