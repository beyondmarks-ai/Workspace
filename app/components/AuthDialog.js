"use client";

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { accountRequest, accountChanged } from './use-account';
import SignupVerification from './SignupVerification';
import PhoneVerification from './PhoneVerification';
import PricingBackdrop from './PricingBackdrop';
import landing from './workspace-landing.module.css';
import SecondFactor from './SecondFactor';
import IndianPhoneInput from './IndianPhoneInput';

import './auth-dialog.css';

function PasswordField({ name, label, signup, error, defaultValue }) {
  const [visible, setVisible] = useState(false);
  return <div className="auth-field">
    <label htmlFor={`auth-${name}`}>{label}</label>
    <div className="auth-password">
      <input id={`auth-${name}`} name={name} defaultValue={defaultValue} type={visible ? 'text' : 'password'} autoComplete={signup ? 'new-password' : 'current-password'} placeholder={name === 'confirmPassword' ? 'Repeat password' : signup ? 'At least 8 characters' : 'Enter your password'} maxLength={128} minLength={signup ? 8 : undefined} aria-invalid={error ? true : undefined} aria-describedby={error ? 'auth-password-error' : undefined} required />
      <button type="button" aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`} aria-pressed={visible} onClick={() => setVisible(!visible)}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />{visible && <path d="m3 3 18 18" />}</svg>
      </button>
    </div>
  </div>;
}

export default function AuthDialog({ onClose, onComplete, plan, standalone = false }) {
  const router = useRouter();
  const dialog = useRef(null);
  const [portal, setPortal] = useState(null);
  const [signup, setSignup] = useState(false);
  const [loginMethod, setLoginMethod] = useState('email');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const [challenge, setChallenge] = useState(false);

  const [opened, setOpened] = useState(!standalone);
  const [registration, setRegistration] = useState(null);
  const lastDetails = useRef(null);
  const heading = useRef(null);
  const previousBounds = useRef(null);

  useEffect(() => {
    if (!standalone) return;
    const params = new URLSearchParams(location.search);
    if (params.has('signup') || params.has('signin')) {
      setSignup(params.has('signup'));
      if (params.get('method') === 'phone') setLoginMethod('phone');
      setOpened(true);
    }
  }, [standalone]);
  useLayoutEffect(() => {
    if (!opened || !previousBounds.current) return;
    const current = heading.current.getBoundingClientRect();
    const previous = previousBounds.current;
    const dy = previous.top + previous.height / 2 - current.top - current.height / 2;
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      heading.current.animate([{transform: `translateY(${dy}px) scale(${previous.width / current.width})`}, {transform:'translateY(0)'}], {duration:550,easing:'cubic-bezier(.2,.75,.2,1)'});
    }
    previousBounds.current = null;
    dialog.current.querySelector('#auth-title')?.focus({preventScroll:true});
  }, [opened]);

  useEffect(() => { if (!standalone) setPortal(document.body); }, [standalone]);
  useEffect(() => {
    if (!portal) return;
    const previous = document.activeElement;
    dialog.current.querySelector('button').focus();
    return () => { if (previous?.isConnected) previous.focus(); };
  }, [portal]);

  function handleKeyDown(event) {
    if (event.key === 'Escape') { event.stopPropagation(); onClose(); }
    if (event.key !== 'Tab') return;
    const controls = [...dialog.current.querySelectorAll('button:not(:disabled), input:not(:disabled), a[href], iframe, [tabindex="0"]')].filter(element => element.getClientRects().length);
    const first = controls[0], last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  }

  function changeMode() {
    setSignup(!signup);
    lastDetails.current = null;
    setRegistration(null);
    setChallenge(false);
    setMessage('');
    setPasswordError('');
  }

  async function submit(event) {
    event.preventDefault();
    const fields = event.currentTarget.elements;
    if (signup && fields.password.value !== fields.confirmPassword.value) {
      setPasswordError('Passwords do not match. Please try again.');
      fields.confirmPassword.setCustomValidity('Passwords do not match.');
      fields.confirmPassword.reportValidity();
      return;
    }
    if (signup) {
      if (!fields.name.value.trim()) { setMessage('Enter your full name.'); return; }
      lastDetails.current = { name: fields.name.value.trim(), email: fields.email.value.trim(), contactNumber: '+91' + fields.whatsapp.value, password: fields.password.value };
      setRegistration(lastDetails.current);
      return;
    }
    setBusy(true); setMessage('');
    try {
      const result = await accountRequest({ action: 'signin', contact: fields.identifier.value, password: fields.password.value });
      if (result.challenge) setChallenge(true);
      else complete();
    } catch (error) { setMessage(error.message); }
    finally { setBusy(false); }
  }

  function complete() { accountChanged(); if (onComplete) onComplete(); else if (!standalone) router.push('/dashboard'); }

  if (!standalone && !portal) return null;
  const Container = standalone ? 'main' : 'div';
  // Google mounts its challenge under body; a native modal would make it inert.
  const view = (
    <Container ref={dialog} className={standalone ? 'auth-dialog auth-home' : 'auth-dialog'}
      role={standalone ? undefined : 'dialog'} aria-modal={standalone ? undefined : true}
      aria-labelledby={standalone && !opened ? "welcome-title" : "auth-title"} onKeyDown={standalone ? undefined : handleKeyDown}>
      <div className={standalone ? `auth-scene ${landing.page}` : "auth-scene"}>
        {standalone && <PricingBackdrop />}
        {!standalone && <button type="button" className="auth-close" aria-label="Close login" onClick={onClose}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M6 18 18 6" /></svg>
        </button>}
        {standalone ? <header ref={heading} className={`auth-home-heading ${landing.welcome}`}>
          <span className={landing.greeting}>Welcome to</span>
          <span id="welcome-title" className={landing.name}>Beyond Marks</span>
          <span className={landing.online}>Online</span>
        </header> : <div className="auth-story">
          <p>YOUR NEXT CHAPTER</p>
          <h2>A little curiosity.<br /><em>Endless possibility.</em></h2>
          <span>A space to learn, create, and go beyond.</span>
        </div>}
        {standalone && !opened ? <button className={`auth-open ${landing.enter}`} type="button" onClick={() => {
          previousBounds.current = heading.current.getBoundingClientRect();
          setOpened(true);
        }}>Get started <span aria-hidden="true">&rarr;</span></button> : <div className="auth-panel">
          {!standalone && <div className="auth-brand"><span>BEYOND MARKS</span><span>AI ACADEMY</span></div>}
          <section className="auth-card">
            <div className="auth-card-content">
              {standalone ? <div className="auth-home-modes" role="group" aria-label="Account access">
                <button type="button" aria-pressed={!signup} onClick={() => signup && changeMode()}>Sign in</button>
                <button type="button" aria-pressed={signup} onClick={() => !signup && changeMode()}>Sign up</button>
              </div> : <p className="auth-eyebrow">WORKSPACE</p>}
              <h1 id="auth-title" tabIndex={-1}>{registration ? "Verify your account" : standalone ? (signup ? 'Create your account' : 'Welcome back') : signup ? <>Begin your <em>story.</em></> : <>Welcome <em>back.</em></>}</h1>
              {!standalone && <p className="auth-subtitle">{signup ? 'Curiosity brought you here. Let\u2019s make it count.' : 'Good to see you. Your next chapter awaits.'}</p>}
              {plan && <div className="auth-selected-plan" aria-label="Selected plan">
                <span>Continue with <strong>{plan.name}</strong></span>
                <span>&#8377;{plan.price} / {plan.period}</span>
              </div>}
              {!signup && <div className="auth-methods" role="group" aria-label="Login with">
                {['email', 'phone'].map(method => <button type="button" key={method} aria-pressed={loginMethod === method} onClick={() => { setLoginMethod(method); setChallenge(false); setMessage(''); }}>{method === 'email' ? 'Email address' : 'Phone number'}</button>)}
              </div>}
              {registration ? <SignupVerification details={registration} onComplete={complete} onBack={() => setRegistration(null)} /> : challenge ? <SecondFactor onComplete={complete} onBack={() => setChallenge(false)} /> : !signup && loginMethod === 'phone' ? <PhoneVerification onComplete={complete} /> : <form key={signup ? 'signup' : 'email'} onSubmit={submit} onInput={event => {
                if (signup) { event.currentTarget.elements.confirmPassword.setCustomValidity(''); setPasswordError(''); }
                setMessage('');
              }}>
                {signup ? <div className="auth-signup-fields">
                  <label className="auth-field auth-wide">Full name<input name="name" defaultValue={lastDetails.current?.name} autoComplete="name" placeholder="Your full name" maxLength={80} required /></label>
                  <label className="auth-field auth-wide">Email address<input name="email" defaultValue={lastDetails.current?.email} type="email" autoComplete="email" placeholder="you@example.com" required /></label>
                  <label className="auth-field auth-wide">WhatsApp number<IndianPhoneInput name="whatsapp" initialNumber={lastDetails.current?.contactNumber} /></label>
                  <PasswordField name="password" label="Create password" defaultValue={lastDetails.current?.password} signup />
                  <PasswordField name="confirmPassword" label="Confirm password" defaultValue={lastDetails.current?.password} signup error={passwordError} />
                  {passwordError && <p id="auth-password-error" className="auth-field-error auth-wide" role="alert">{passwordError}</p>}
                </div> : <>
                  <label className="auth-field">{loginMethod === 'email' ? 'Email address' : 'Phone number'}
                    <input name="identifier" type={loginMethod === 'email' ? 'email' : 'tel'} autoComplete={loginMethod === 'email' ? 'email' : 'tel'} placeholder={loginMethod === 'email' ? 'you@example.com' : '+919876543210'} pattern={loginMethod === 'phone' ? '[+]?[1-9][0-9]{7,14}' : undefined} title={loginMethod === 'phone' ? 'Include country code, without spaces. For example: +919876543210' : undefined} required />
                  </label>
                  <PasswordField name="password" label="Password" />
                </>}
                {signup && <p className="auth-preview-note">Next sends an SMS code to your WhatsApp number. A second code will verify your email.</p>}
                <button className={standalone ? `auth-submit ${landing.enter}` : "auth-submit"} type="submit" disabled={busy}>{busy ? 'Please wait…' : signup ? 'Next' : standalone ? 'Sign in' : 'Log in'}<span aria-hidden="true">{standalone ? '\u2192' : '\u2197'}</span></button>
                {message && <p className="auth-message" role="status">{message}</p>}
              </form>}
              {!standalone && <><p className="auth-switch">{signup ? 'Already have an account?' : 'New to Workspace?'}{' '}<a href="/?signup=1&from=pricing" onClick={() => sessionStorage.setItem('workspace-plan-resume',JSON.stringify({plan:plan?.name, action:plan?.action}))}>Create account</a></p>
              <div className="auth-footer">A new way to learn. A new place to begin.</div></>}
            </div>
          </section>
        </div>}
      </div>
    </Container>
  );
  if (standalone) return view;
  return createPortal(
    <div className="auth-overlay" onClick={event => { if (event.target === event.currentTarget) onClose(); }}>{view}</div>,
    portal
  );
}
