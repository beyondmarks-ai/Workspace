'use client';
import { useState } from 'react';
import { accountRequest } from './use-account';

export default function SecondFactor({ onComplete, onBack }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function verify(event) {
    event.preventDefault();
    const code = event.currentTarget.elements.code.value.trim();
    setBusy(true);
    setError('');
    try {
      const result = await accountRequest({ action: 'verify-otp', code });
      onComplete(result.user);
    } catch (cause) {
      setError(cause.message);
    } finally { setBusy(false); }
  }
  return <form onSubmit={verify}>
    <label className="auth-field">Authenticator or recovery code
      <input name="code" autoComplete="one-time-code" maxLength={24} required autoFocus />
    </label>
    <button className="auth-submit" type="submit" disabled={busy}>Verify and sign in</button>
    {error && <p className="auth-message" role="alert">{error}</p>}
    <button className="auth-alternative" type="button" disabled={busy} onClick={onBack}>Back to sign in</button>
  </form>;
}
