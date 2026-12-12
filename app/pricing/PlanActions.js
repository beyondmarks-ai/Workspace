"use client";

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useAccount } from '../components/use-account';
import { loadCheckout, paymentRequest } from '../components/razorpay-checkout';
import { academyPlans } from '../../lib/academy-plans.mjs';

const pendingCheckout = 'workspace-pending-checkout';
const courseOrderPattern = /^order_[A-Za-z0-9]{1,64}$/;
const rupees = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2, trailingZeroDisplay: 'stripIfInteger' });
const confettiColors = ['#ffc75e', '#ff6da8', '#66deff', '#a995ff', '#b7f379'];

const planNames = Object.fromEntries(Object.entries(academyPlans).map(([id, plan]) => [id, plan.name]));
const date = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeZone: 'Asia/Kolkata' });
const upgradeDeadline = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
});
const tierOrder = Object.keys(academyPlans);
const interactiveBenefits = ['Build visual workflows and explore subtopics in Atlas', 'Use AI chat and model tools in Alter'];
const money = amount => '\u20b9' + rupees.format(amount / 100);

export default function PlanActions({ planId, name, price, period, resume, needsPlan, children }) {
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [pendingOrder, setPendingOrder] = useState('');
  const [error, setError] = useState('');
  const [coupon, setCoupon] = useState('');
  const [quote, setQuote] = useState(null);
  const couponDetails = useRef(null);
  const dialog = useRef(null);
  const title = useId();
  const [checkoutState, setCheckoutState] = useState(null);
  const [modalError, setModalError] = useState('');
  const session = useAccount();
  const orderKey = session?.id ? 'workspace-course-order:' + session.id + ':' + planId : null;

  useEffect(() => {
    setPendingOrder('');
    if (!orderKey) return;
    try {
      const id = localStorage.getItem(orderKey);
      if (courseOrderPattern.test(id || '')) setPendingOrder(id);
    } catch { /* The course review can still recover the order from Workshop. */ }
  }, [orderKey]);

  const rememberOrder = useCallback((id, target = planId) => {
    if (!orderKey) return;
    const key = 'workspace-course-order:' + session.id + ':' + target;
    if (target === planId) setPendingOrder(id);
    try {
      if (id) localStorage.setItem(key, id);
      else localStorage.removeItem(key);
    } catch { /* The course review can still recover the order from Workshop. */ }
  }, [orderKey, planId, session?.id]);

  const confirm = useCallback(async (result, target = planId) => {
    setConfirmation(result);
    setBusy(true);
    setError('');
    try {
      await paymentRequest({ action:'confirm', ...result });
      rememberOrder('', target);
      window.location.replace('/dashboard');
    } catch (error) {
      if (error.message === 'This payment was refunded.') {
        setConfirmation(null);
        rememberOrder('', target);
        setError(error.message);
      } else {
        setError('Payment confirmation is pending. Check this payment again before starting another.');
      }
    } finally { setBusy(false); }
  }, [planId, rememberOrder]);

  async function checkOrder() {
    setBusy(true);
    setError('');
    try {
      const order = await paymentRequest({ action: 'resume-course', orderId: pendingOrder });
      if (order.confirmed) {
        rememberOrder('');
        window.location.replace('/dashboard');
      } else {
        setError('Payment has not been confirmed yet. If your bank shows a debit, contact Academy billing with the order reference before paying again.');
      }
    } catch (cause) {
      if (['Course order not found.', 'This payment was refunded.'].includes(cause.message)) rememberOrder('');
      setError(cause.message);
    } finally { setBusy(false); }
  }

  const choose = useCallback(async (action, couponCode, target = planId, options = {}) => {
    setError('');
    setBusy(true);
    setModalError('');
    try {
      if (action === 'quote') {
        setQuote(null);
        setQuote(await paymentRequest({ action:'quote', plan:planId, coupon:couponCode }));
        setBusy(false);
        return;
      }
      const order = await paymentRequest(action === 'resume'
        ? { action:'resume-course', orderId:options.orderId }
        : { action:'create', plan:target, coupon:couponCode, upgradeFrom:options.upgradeFrom, reviewCheckout:options.reviewCheckout });
      if (order.confirmed) { rememberOrder('', target); window.location.replace('/dashboard'); return; }
      if (courseOrderPattern.test(order.id || '')) rememberOrder(order.id, target);
      await loadCheckout();
      dialog.current?.close();
      const checkout = new window.Razorpay({
        key:order.key, order_id:order.id, amount:order.amount, currency:'INR',
        name:'Beyond Marks', description:planNames[target],
        theme:{color:'#793d1e'}, handler:result => confirm(result, target),
        modal:{ondismiss:() => setBusy(false)}
      });
      checkout.open();
    } catch (err) {
      setBusy(false);
      if (err.details && Array.isArray(err.details.upgrades)) {
        setQuote(null);
        setCheckoutState({ ...err.details, requestedPlan: target });
      } else if (dialog.current?.open) setModalError(err.message);
      else if (action !== 'quote') setCheckoutState({ requestedPlan: target, failure: err.message });
      else setError(err.message);
    }
  }, [confirm, planId, rememberOrder]);

  useEffect(() => {
    if (checkoutState && !dialog.current.open) dialog.current.showModal();
  }, [checkoutState]);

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
    void choose(intent.action, intent.coupon, planId, { reviewCheckout: intent.action === "pay" });
  }, [choose, planId, resume, session]);

  function select(action) {
    const couponCode = coupon.trim();
    if (session) {
      void choose(action, couponCode, planId, { reviewCheckout: action === "pay" });
      return;
    }
    try {
      sessionStorage.setItem(pendingCheckout, JSON.stringify({ plan: planId, action, coupon: couponCode }));
    } catch {
      // The student can select the plan again after signing in if storage is unavailable.
    }
    window.location.assign('/?signin=1&from=pricing' + (needsPlan ? '&access=required' : ''));
  }

  const discounted = quote && quote.amount < quote.originalAmount;
  const course = checkoutState?.course;
  const pending = checkoutState?.pending;
  const requested = checkoutState?.requestedPlan;
  const upgrades = checkoutState?.upgrades ?? [];
  const selectedUpgrade = upgrades.find(option => option.plan === requested);
  const ownsSelected = course?.plan === requested;
  const isDowngrade = course?.active && tierOrder.indexOf(requested) < tierOrder.indexOf(course.plan);
  let heading = checkoutState?.failure ? 'Could not open checkout' : 'Checkout in progress';
  if (course) heading = 'You already purchased this course';
  if (ownsSelected) heading = 'You already bought ' + planNames[requested];
  if (isDowngrade) heading = 'Your current plan is a higher tier';
  if (selectedUpgrade) heading = 'Upgrade to ' + planNames[requested];
  const differentPending = pending && pending.plan !== requested;
  const shownUpgrades = pending
    ? (selectedUpgrade ? [selectedUpgrade] : [])
    : (selectedUpgrade ? [selectedUpgrade, ...upgrades.filter(option => option !== selectedUpgrade)] : upgrades);
  return <>
    <dialog ref={dialog} className="plan-checkout-dialog" aria-labelledby={title}>
      <div className="plan-checkout-header">
        <h2 id={title}>{heading}</h2>
        <button type="button" aria-label="Close checkout details" onClick={() => dialog.current.close()}>&times;</button>
      </div>
      {course && <div className="plan-checkout-summary">
        <strong>Your plan: {planNames[course.plan]}</strong>
        <span>{course.active ? 'Active plan' : 'Previous purchase'}</span>
        {course.paidAt && <span>Last payment: {money(course.amount)} on {date.format(course.paidAt)}</span>}
        {course.refundedAt && <span>Refunded {money(course.amount)} on {date.format(course.refundedAt)}</span>}
        {course.active && <span>Access until {date.format(course.end)}</span>}
      </div>}
      {course && <p>
        {selectedUpgrade ? <>Move from {planNames[course.plan]} to {planNames[requested]} and pay the difference.</>
          : ownsSelected ? <>This account has already purchased the course.{course.active && " Your access continues until the date above."}</>
            : isDowngrade ? <>You selected {planNames[requested]}. Your {planNames[course.plan]} plan already includes that tier's features. You can only move to a higher tier.</>
              : course.active && Number.isFinite(checkoutState.upgradeUntil)
                ? <>The window for starting a new upgrade ended on {upgradeDeadline.format(checkoutState.upgradeUntil)} IST.</>
                : <>You can start an upgrade to a higher tier during the first month of an active plan.</>}
      </p>}
      {pending && <p>{differentPending && <>You selected {planNames[requested]}. </>}
        Your unpaid {planNames[pending.plan]} checkout is still open. You can only have one open payment order at a time.</p>}
      {course && (pending || upgrades.length > 0) && <aside className="plan-upgrade-warning" aria-label="Credit and access changes">
        <strong>Before you upgrade</strong>
        {!pending && Number.isFinite(checkoutState.upgradeUntil) && <p>Start your upgrade before <b>{upgradeDeadline.format(checkoutState.upgradeUntil)} IST</b>.</p>}
        <p>Once payment is confirmed, your current plan and its daily credit grants end. <b>Any unused plan credits, including rollover credits, will be lost.</b> Purchased recharge credits stay in your wallet.</p>
      </aside>}
      {shownUpgrades.map(option => <div className="plan-checkout-option" key={option.plan}>
        <strong>{planNames[option.plan]} &middot; {option.months} months</strong>
        <div className="plan-upgrade-benefits">
          <b>What you get</b>
          <ul>
            <li>A new {option.months}-month term starting after payment</li>
            {course.plan === 'classes' && interactiveBenefits.map(benefit => <li key={benefit}>{benefit}</li>)}
            <li>{rupees.format(academyPlans[option.plan].dailyCredits)} credits per day, up from {rupees.format(academyPlans[course.plan].dailyCredits)}</li>
          </ul>
        </div>
        <dl className="plan-upgrade-price">
          <div><dt>{planNames[option.plan]} price</dt><dd>{money(option.originalAmount)}</dd></div>
          <div><dt>Credit for what you already paid</dt><dd>&minus;{money(option.credit)}</dd></div>
          <div><dt>{pending ? "Upgrade price" : "Amount due today"}</dt><dd>{money(option.amount)}</dd></div>
        </dl>
        {pending ? (differentPending && <p>Resume the open {planNames[pending.plan]} order below.</p>) : <button className="plan-cta" type="button" disabled={busy} onClick={() => choose('pay', '', option.plan, { upgradeFrom:option.from })}>
          {busy ? 'Please wait...' : 'Upgrade to ' + planNames[option.plan] + ' for ' + money(option.amount)}
        </button>}
      </div>)}
      {pending && <div className="plan-checkout-option">
        <strong>Open order: {planNames[pending.plan]} &middot; {money(pending.amount)}</strong>
        <p>{pending.createdAt ? 'Started ' + date.format(pending.createdAt) : 'Awaiting payment'}</p>
        <button className="plan-cta" type="button" disabled={busy} onClick={() => pending.id
          ? choose('resume', '', pending.plan, { orderId:pending.id })
          : choose('pay', pending.coupon, pending.plan, { upgradeFrom:pending.upgradeFrom })}>
          {busy ? 'Please wait...' : 'Resume ' + planNames[pending.plan] + ' checkout'}
        </button>
      </div>}
      {(modalError || checkoutState?.failure) && <p role="alert">{modalError || checkoutState.failure}</p>}
    </dialog>
    <div className="plan-price-wrap">
      <p className="plan-price">
        {discounted && <del aria-label={'Original price ₹' + rupees.format(quote.originalAmount / 100)}>₹{rupees.format(quote.originalAmount / 100)}</del>}
        <span className="plan-price-value" aria-label={discounted ? 'Discounted price ₹' + rupees.format(quote.amount / 100) : undefined}><sup>₹</sup>{discounted ? rupees.format(quote.amount / 100) : price}</span>
        <small className="plan-validity">Valid for <strong>{period}</strong></small>
      </p>
      {discounted && <div className="plan-confetti" aria-hidden="true">
        {Array.from({ length: 20 }, (_, index) => {
          const angle = index * Math.PI / 10;
          const distance = 90 + (index % 4) * 23;
          return <i key={index} style={{
            '--confetti-x': `${Math.round(Math.cos(angle) * distance)}px`,
            '--confetti-y': `${Math.round(Math.sin(angle) * distance)}px`,
            '--confetti-color': confettiColors[index % confettiColors.length],
            '--confetti-delay': `${(index % 4) * 28}ms`,
            '--confetti-spin': `${index % 2 === 0 ? 280 : -280}deg`,
          }} />;
        })}
      </div>}
    </div>
    {children}
    <button className="plan-cta" type="button" disabled={session === undefined || busy} onClick={() => confirmation ? confirm(confirmation) : select('pay')}>
      {busy ? 'Please wait…' : confirmation ? 'Check payment status' : 'Choose ' + name}
    </button>
    {pendingOrder && !confirmation && <div className="plan-coupon">
      <button type="button" disabled={busy} onClick={checkOrder}>Check original payment status</button>
    </div>}
    <details className="plan-coupon" ref={couponDetails}>
      <summary>Have a coupon?</summary>
      <div>
        <input aria-label={name + ' coupon code'} placeholder="Coupon code" maxLength={24} value={coupon} onChange={event => { setCoupon(event.target.value.toUpperCase()); setQuote(null); }} disabled={busy || !!confirmation} />
        <button type="button" disabled={session === undefined || busy || !coupon.trim() || !!confirmation} onClick={() => select('quote')}>Apply</button>
      </div>
      {quote && <p role="status">Coupon applied. Pay ₹{rupees.format(quote.amount / 100)}.</p>}
    </details>
    {error && <p className="preview-session-error" role="status">{error}{pendingOrder && <> <a href="/contact">Academy billing support</a></>}</p>}
  </>;
}
