const balanceEvent = (id, amount, note, at) => ({
  id, service: 'academy-wallet', action: amount > 0 ? 'credit-added' : 'credit-removed',
  creditsUsed: amount, createdAt: new Date(at).toISOString(), note,
});

export function recordBalanceChange(user, id, previous, note, at) {
  const amount = Math.round((user.credits - previous) * 100) / 100;
  if (amount) user.creditBalanceHistory = [...(user.creditBalanceHistory || []), balanceEvent(id, amount, note, at)].slice(-200);
}
