'use client';
import { useState } from 'react';
import { accountRequest } from './use-account';
import EmailCodeField from './EmailCodeField';

export default function SecondFactor({ challenge, onChallenge, onComplete, onBack }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [resends, setResends] = useState(0);
  const emailStep = challenge.type === 'email';
  async function submit(body) {
    setBusy(true);
    setError('');
    try {
      const result = await accountRequest(body);
      if (result.challenge) {
        onChallenge(result.challenge);
        if (body.action === 'resend-otp') setResends(count => count + 1);
      } else onComplete(result.user);
    } catch (cause) {
      if (cause.code === 'CHALLENGE_EXPIRED') onBack(cause.message);
      else setError(cause.message);
    } finally { setBusy(false); }
  }
  return <form onSubmit={event => {
    event.preventDefault();
    void submit({ action: 'verify-otp', code: event.currentTarget.elements.code.value.trim() });
  }}>
    {emailStep ? <>
      <p className="auth-preview-note" role="status">{resends > 0 ? 'We sent a new code' : 'We sent a six-digit code'} to <strong>{challenge.email}</strong>. It expires in 5 minutes.</p>
      <EmailCodeField key={resends} name="code" label="Email verification code" />
    </> : <label className="auth-field">Authenticator or recovery code
      <input name="code" autoComplete="one-time-code" maxLength={24} required autoFocus />
    </label>}
    <button className="auth-submit" type="submit" disabled={busy}>{emailStep ? 'Verify email' : 'Verify and sign in'}</button>
    {error && <p className="auth-message" role="alert">{error}</p>}
    {emailStep && <button className="auth-alternative" type="button" disabled={busy} onClick={() => void submit({ action: 'resend-otp' })}>Resend code</button>}
    <button className="auth-alternative" type="button" disabled={busy} onClick={() => onBack()}>Back to sign in</button>
  </form>;
}
