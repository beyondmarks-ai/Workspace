'use client';

import { useEffect, useState } from 'react';
import { accountRequest } from './use-account';
import EmailCodeField from './EmailCodeField';

export default function SignupVerification({ details, initialChallengeId, onBack, onComplete }) {
  const [challengeId, setChallengeId] = useState(initialChallengeId);
  const [retryAt, setRetryAt] = useState(() => Date.now() + 60000);
  const [now, setNow] = useState(Date.now);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  async function resend() {
    setBusy(true); setMessage('');
    try {
      const { challengeId: id } = await accountRequest({ action: 'signup-email', email: details.email, contactNumber: details.contactNumber });
      setChallengeId(id);
      setRetryAt(Date.now() + 60000);
      setMessage('A new code was sent. Use the latest email; earlier codes no longer work.');
    }
    catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  async function finish(event) {
    event.preventDefault();
    const emailCode = event.currentTarget.elements.emailCode.value;
    setBusy(true); setMessage('');
    try {
      await accountRequest({ ...details, action:'signup', challengeId, emailCode });
      onComplete();
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  const seconds = Math.max(0, Math.ceil((retryAt - now) / 1000));
  return <>
    <form onSubmit={finish}>
      <p className="auth-code-instructions">We sent a six-digit code to <strong>{details.email}</strong>. It expires in 10 minutes. If it hasn’t arrived, check spam and verify the address before requesting a new code.</p>
      <EmailCodeField key={challengeId} name="emailCode" label="Email verification code" />
      <button type="submit" className="auth-submit" disabled={busy}>{busy ? 'Please wait…' : 'Verify and create account'}</button>
      <button type="button" className="auth-alternative" disabled={busy || seconds > 0} onClick={resend}>{seconds ? `Resend in ${seconds}s` : 'Resend email code'}</button>
      {message && <p className="auth-message" role="status">{message}</p>}
    </form>
    <button type="button" className="auth-alternative" disabled={busy} onClick={onBack}>Back to signup details</button>
  </>;
}
