'use client';

import { useRef, useState } from 'react';
import { accountRequest } from './use-account';
import PhoneVerification from './PhoneVerification';

export default function SignupVerification({ details, onBack, onComplete }) {
  const phoneProof = useRef('');
  const [challengeId, setChallengeId] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function sendEmail(idToken) {
    const { challengeId: id } = await accountRequest({ action: 'signup-email', email: details.email, contactNumber: details.contactNumber, idToken });
    phoneProof.current = idToken;
    setChallengeId(id);
    setMessage('');
  }

  async function resend() {
    setBusy(true);
    try { await sendEmail(phoneProof.current); setMessage('A new code was sent.'); }
    catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  async function finish(event) {
    event.preventDefault();
    const emailCode = event.currentTarget.elements.emailCode.value;
    setBusy(true); setMessage('');
    try {
      await accountRequest({ ...details, action:'signup', challengeId, emailCode, idToken:phoneProof.current });
      onComplete();
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  return <>
    {challengeId ? <form onSubmit={finish}>
      <p>Step 2 of 2. Enter the code sent to {details.email}. It expires in 10 minutes.</p>
      <label className="auth-field">Email verification code<input name="emailCode" autoFocus autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required /></label>
      <button type="submit" className="auth-submit" disabled={busy}>Verify and create account</button>
      <button type="button" className="auth-alternative" disabled={busy} onClick={resend}>Resend email code</button>
      {message && <p className="auth-message" role="status">{message}</p>}
    </form> : <PhoneVerification signupNumber={details.contactNumber} onProof={sendEmail} />}
    <button type="button" className="auth-alternative" disabled={busy} onClick={onBack}>Back to signup details</button>
  </>;
}
