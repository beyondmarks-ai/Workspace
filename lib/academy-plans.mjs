export const academyPlans = {
  classes: { name: 'Classes', amount: 200000, months: 1, dailyCredits: 0 },
  interactive: { name: 'Interactive', amount: 450000, months: 3, dailyCredits: 500 },
  'all-access': { name: 'All Access', amount: 600000, months: 6, dailyCredits: 1500 },
};

const number = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
export const planPrice = plan => number.format(plan.amount / 100);
export const planPeriod = plan => plan.months + (plan.months === 1 ? ' month' : ' months');
export const dailyCreditLabel = plan => number.format(plan.dailyCredits) + ' credits per day';
