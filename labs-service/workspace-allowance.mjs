const day = 86400000;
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
  return Boolean(p.paidAt && !p.refundedAt && p.start <= now && now < p.end);
}

export function paidUsage(user, now=Date.now()) {
  return purchases(user).some(([,p])=>activePurchase(p,now));
}

export function canSpendCredits(user) {
  return user?.email === 'contact@beyondmarks.ai' || user?.academyGrant === true ||
    user?.role === 'admin' || user?.verified === true || paidUsage(user);
}

export function refreshAllowances(user, now=Date.now()) {
  for (const [,p] of purchases(user)) {
    if (!p.paidAt || !p.allowance) continue;
    const plan = workspacePlans[p.plan];
    const interval = plan?.interval ?? p.interval;
    const allowance = plan?.credits ?? p.allowance;
    const current = activePurchase(p,now) ? Math.floor((now-p.start)/interval) : -1;
    // A previously granted week covers seven daily slots, including its remaining days.
    const covered = ((p.window ?? -1)+1)*p.interval/interval-1;
    const previous = p.remaining || 0;
    const remaining = current < 0 ? 0 : round(previous + Math.max(0,current-covered)*allowance);
    user.credits = Math.max(0,round((Number(user.credits)||0) + remaining - previous));
    p.allowance = allowance;
    p.interval = interval;
    p.window = current < 0 ? -1 : Math.max(current,covered);
    p.remaining = remaining;
  }
  return user;
}

// Spend the soonest-expiring allowance first, preserving permanent credits.
export function allowanceDebits(user, amount) {
  const sources = [];
  const available=purchases(user).filter(([,p])=>p.remaining>0).sort((a,b)=>a[1].end-b[1].end);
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
    if (p && p.window >= 0 && p.window >= source.window && p.remaining >= 0) {
      // The ledger refunds each debit once; legacy grants can exceed today's rate.
      p.remaining=round(p.remaining+source.amount);
    } else restored-=source.amount;
  }
  user.credits=round(Number(user.credits || 0)+restored);
  return round(restored);
}
