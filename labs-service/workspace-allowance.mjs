import { recordBalanceChange } from './credit-history.mjs';

const day = 86400000;
const rolloverDays = 7;
const rolloverCycle = (window, start, days = rolloverDays) => window < start ? -1 : Math.floor((window - start) / days);
export const workspacePlans = Object.freeze({
  classes: {amount:200000, months:1, credits:0, interval:day},
  interactive: {amount:450000, months:3, credits:500, interval:day},
  'all-access': {amount:600000, months:6, credits:1500, interval:day}
});

const round = value => Math.round(value*100)/100;
const purchases = user => Object.entries(user?.workspacePurchases || {});

export function termEnd(start, months) {
  const date = new Date(start), original = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth()+months+1,0);
  date.setUTCDate(Math.min(date.getUTCDate(),original));
  return date.getTime();
}

export function activePurchase(p, now) {
  return Boolean(p.paidAt && !p.refundedAt && !p.superseded && !p.upgradeRevoked && p.start <= now && now < p.end);
}

export function paidUsage(user, now=Date.now()) {
  return purchases(user).some(([,p])=>activePurchase(p,now));
}

export function nextCreditGrantAt(user, now = Date.now()) {
  let next = null;
  for (const [, purchase] of purchases(user)) {
    if (!purchase.allowance || !activePurchase(purchase, Math.max(now, purchase.start))) continue;
    const scheduled = purchase.start > now
      ? purchase.start
      : purchase.start + ((purchase.window ?? -1) + 1) * purchase.interval;
    if (Number.isSafeInteger(scheduled) && scheduled < purchase.end && (next === null || scheduled < next)) {
      next = scheduled;
    }
  }
  return next;
}

export const rechargeCreditPrice = 50;

export function rechargeAmount(quantity) {
  if (!Number.isSafeInteger(quantity) || quantity < 100 || quantity % 100 !== 0) return null;
  const amount = quantity * rechargeCreditPrice;
  return Number.isSafeInteger(amount) ? amount : null;
}

export function canRechargeCredits(user, now=Date.now()) {
  return user?.allowed !== false && purchases(user).some(([,p]) =>
    (p.plan === 'interactive' || p.plan === 'all-access') && activePurchase(p,now));
}

export function academyAccess(user) {
  if (user?.email === 'contact@beyondmarks.ai') return 'owner';
  if (paidUsage(user)) return 'paid';
  if (user?.academyGrant === true) return 'complimentary';
  return null;
}

export function canSpendCredits(user) {
  if (academyAccess(user)) return true;
  return process.env.ACADEMY_REQUIRE_PAYMENT !== 'true' && (user?.role === 'admin' || user?.verified === true);
}

export function refreshAllowances(user, now=Date.now()) {
  const ledger = user.workspacePurchases || {};
  for (const [, p] of purchases(user)) {
    if (p.superseded) delete p.superseded;
    if (!p.upgradeFrom || !p.paidAt) continue;
    let source = ledger[p.upgradeFrom];
    let valid = Boolean(source?.paidAt);
    // Upgrade tiers strictly increase, so this chain has at most two predecessors.
    for (let depth = 0; source && depth < 2; depth++) {
      valid &&= Boolean(source.paidAt && !source.refundedAt);
      source = ledger[source.upgradeFrom];
    }
    p.upgradeRevoked = !valid;
  }
  for (const [, p] of purchases(user)) {
    if (p.upgradeFrom && p.paidAt && !p.refundedAt && !p.upgradeRevoked) ledger[p.upgradeFrom].superseded = true;
  }
  for (const [id,p] of purchases(user)) {
    if (!p.paidAt || !p.allowance) continue;
    const plan = workspacePlans[p.plan];
    const interval = plan?.interval ?? p.interval;
    const allowance = plan?.credits ?? p.allowance;
    const current = activePurchase(p,now) ? Math.floor((now-p.start)/interval) : -1;
    // A previously granted week covers seven daily slots, including its remaining days.
    const covered = ((p.window ?? -1)+1)*p.interval/interval-1;
    const previous = p.remaining || 0;
    const rolloverFrom = p.rolloverFrom ?? (p.interval > interval ? covered + 1 : 0);
    if (rolloverFrom > 0) p.rolloverFrom = rolloverFrom;
    // Remember the previous policy's last processed slot so expired debits cannot become refundable.
    p.weeklyRolloverFrom ??= p.interval === interval ? covered + 1 : 0;
    const cycleStart = rolloverFrom + rolloverCycle(current, rolloverFrom) * rolloverDays;
    const days = current < rolloverFrom ? 0 : Math.max(0, current - Math.max(covered, cycleStart - 1));
    const carry = current < 0 || (current >= rolloverFrom && covered < cycleStart) ? 0 :
      current < rolloverFrom ? previous : Math.min(previous, allowance * (rolloverDays - days));
    const added = round(days * allowance);
    const name = p.plan === 'all-access' ? 'All Access' : p.plan === 'interactive' ? 'Interactive' : 'Academy plan';
    if (previous > carry) {
      const balance = Number(user.credits) || 0;
      user.credits = Math.max(0, round(balance - (previous - carry)));
      const reason = current >= 0 ? `${name} seven-day rollover reset` : p.refundedAt ? `${name} plan refunded` :
        p.upgradeRevoked ? `${name} credits removed after upgrade access ended` : p.superseded ? `${name} credits removed after upgrade` :
        p.end <= now ? `${name} plan expired` : `${name} credits unavailable`;
      const at = current >= 0 ? p.start + cycleStart * interval : p.refundedAt || (!p.superseded && !p.upgradeRevoked && p.end <= now ? p.end : now);
      recordBalanceChange(user, `allowance:${id}:${at}:removed`, balance, reason, at);
    }
    if (added) {
      const balance = Number(user.credits) || 0;
      user.credits = round(balance + added);
      const at = p.start + current * interval;
      recordBalanceChange(user, `allowance:${id}:${at}:added`, balance, `${name} daily credits${days > 1 ? ` (${days} days)` : ''}`, at);
    }
    p.allowance = allowance;
    p.interval = interval;
    p.window = current < 0 ? (p.superseded ? p.window : -1) : Math.max(current,covered);
    p.remaining = round(carry + added);
  }
  return user;
}

// Spend expiring allowances before purchased and previously granted permanent credits.
export function allowanceDebits(user, amount) {
  const sources = [];
  const available=purchases(user).filter(([,p])=>p.remaining>0 && !p.refundedAt)
    .sort((a,b)=>(a[1].end ?? Infinity)-(b[1].end ?? Infinity));
  for (const [id,p] of available) {
    if (amount <= 0) break;
    const used=Math.min(p.remaining,amount);
    sources.push({id,window:p.window,amount:used});
    amount=round(amount-used);
  }
  return sources;
}

export function refundCharge(user, charged, sources=[]) {
  let restored=charged;
  for (const source of sources) {
    const p=user.workspacePurchases?.[source.id];
    if (p?.plan === 'recharge') {
      const capacity = p.rechargeCredits - (p.rechargeRefundPaise || 0) / rechargeCreditPrice;
      const returned = p.paidAt && !p.refundedAt ? Math.max(0, Math.min(source.amount, capacity - p.remaining)) : 0;
      p.remaining = round(p.remaining + returned);
      restored -= source.amount - returned;
      continue;
    }
    const anchor = p?.rolloverFrom || 0;
    const firstWeekly = p?.weeklyRolloverFrom ?? 0;
    const expiredBeforeSwitch = source.window < firstWeekly &&
      rolloverCycle(source.window, anchor, 3) !== rolloverCycle(firstWeekly - 1, anchor, 3);
    if (p && !p.refundedAt && !p.superseded && !p.upgradeRevoked && p.window >= 0 && p.window >= source.window &&
        !expiredBeforeSwitch && rolloverCycle(p.window, anchor) === rolloverCycle(source.window, anchor) && p.remaining >= 0) {
      // The ledger refunds each debit once; legacy grants can exceed today's rate.
      p.remaining=round(p.remaining+source.amount);
    } else restored-=source.amount;
  }
  user.credits=round(Number(user.credits || 0)+restored);
  return round(restored);
}
