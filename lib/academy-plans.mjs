export const academyPlans = {
  classes: { name: 'Classes', amount: 200000, months: 1, dailyCredits: 0 },
  interactive: { name: 'Interactive', amount: 450000, months: 3, dailyCredits: 500 },
  'all-access': { name: 'All Access', amount: 600000, months: 6, dailyCredits: 1500 },
};

const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
export const planPrice = plan => number.format(plan.amount / 100);
export const planPeriod = plan => plan.months + (plan.months === 1 ? ' month' : ' months');
export const dailyCreditLabel = plan => number.format(plan.dailyCredits) + ' credits per day';
export const planCreditReset = 'Unused daily plan credits carry forward within each 7-day cycle. Your first cycle starts when your plan starts, regardless of the day of the week. On day 8, unused plan credits from the previous cycle expire and your next daily grant starts a new cycle. Plan credits also expire when the plan ends. Separately purchased recharge credits do not expire or reset.';
export const planCreditExample = 'With no spending, Interactive can build up to 3,500 plan credits by day 7, then returns to 500 on day 8. All Access can reach 10,500, then returns to 1,500. Any unspent recharge credits are added to those balances.';
