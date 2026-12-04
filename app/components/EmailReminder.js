'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { accountRequest } from './use-account';
import './email-reminder.css';

export default function EmailReminder({ onVerified }) {
  const [step,setStep] = useState('notice');
  const [email,setEmail] = useState('');
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const router = useRouter();

  async function requestCode() {
    const result = await accountRequest({action:'contact-email-send',email});
    if (result.verified) { setStep('done'); onVerified?.(result.email); router.refresh(); return; }
    setStep('code');
    setMessage('Code sent to '+email+'. It expires in 10 minutes.');
  }
  async function submit(event) {
    event.preventDefault();
    const code = event.currentTarget.elements.code?.value;
    setBusy(true); setMessage('');
    try {
      if (step === 'email') await requestCode();
      else {
        await accountRequest({action:'contact-email-verify',email,code});
        setStep('done'); onVerified?.(email); router.refresh();
      }
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  return <section className="contact-reminder" id="add-email" aria-label="Email notification">
    {step==='done' ? <p role="status">Email address verified.</p> : step==='notice' ? <>
      <strong>Add an email to your account</strong>
      <button type="button" onClick={()=>setStep('email')}>Add email</button>
    </> : <form onSubmit={submit}>
      {step==='email' ? <label>Email address<input autoFocus type="email" autoComplete="email" maxLength={254} required value={email} onChange={e=>setEmail(e.target.value)} /></label>
      : <label>Email verification code<input autoFocus key="otp" name="code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required /></label>}
      <button disabled={busy}>{step==='email'?'Send code':'Verify email'}</button>
      {step==='code' && <button type="button" disabled={busy} onClick={async ()=>{
        setBusy(true);
        try { await requestCode(); } catch(error) { setMessage(error.message); } finally { setBusy(false); }
      }}>Resend code</button>}
      <button type="button" disabled={busy} onClick={()=>{setStep(step==='code'?'email':'notice');setMessage('');}}>{step==='code'?'Change email':'Later'}</button>
      {message && <p role="status">{message}</p>}
    </form>}
  </section>;
}
