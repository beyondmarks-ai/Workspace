import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';
import { allowanceDebits, refreshAllowances, refundCharge, termEnd } from '../../labs-service/workspace-allowance.mjs';

const day = 86_400_000;
const start = Date.UTC(2026, 11, 1, 10);
const plan = (id, allowance, begins = start) => ({
  plan: id, paidAt: begins, start: begins, end: termEnd(begins, 3),
  allowance, interval: day, window: -1, remaining: 0,
});
const wallet = () => ({
  credits: 200,
  workspacePurchases: {
    course: plan('interactive', 500),
    recharge: { plan: 'recharge', paidAt: start, rechargeCredits: 200, remaining: 200 },
  },
});

test('Labs grants daily for seven days, then resets only plan credits', () => {
  const account = wallet();
  const balances = Array.from({length: 8}, (_, i) => refreshAllowances(account, start + i * day).credits);
  assert.deepEqual(balances, [700, 1200, 1700, 2200, 2700, 3200, 3700, 700]);
  assert.equal(account.workspacePurchases.recharge.remaining, 200);
  refreshAllowances(account, start + 7 * day);
  assert.equal(account.credits, 700);
  assert.equal(account.creditBalanceHistory.filter(event => event.action === 'credit-removed').length, 1);
});

test('Labs settles reserved credits into their original buckets only while eligible', () => {
  const account = wallet();
  refreshAllowances(account, start + 6 * day);
  const sources = allowanceDebits(account, 3600);
  for (const debit of sources) account.workspacePurchases[debit.id].remaining -= debit.amount;
  account.credits -= 3600;
  refreshAllowances(account, start + 7 * day);
  assert.equal(refundCharge(account, 3600, sources), 100);
  assert.equal(account.credits, 700);
  assert.equal(account.workspacePurchases.recharge.remaining, 200);
});

test('Labs honors a confirmed upgrade and does not resurrect its old allowance', () => {
  const account = wallet();
  refreshAllowances(account, start);
  const held = allowanceDebits(account, 100);
  account.workspacePurchases.course.remaining -= 100;
  account.credits -= 100;
  account.workspacePurchases.upgrade = { ...plan('all-access', 1500, start + day), upgradeFrom: 'course' };
  refreshAllowances(account, start + day);
  assert.equal(account.workspacePurchases.course.remaining, 0);
  assert.equal(account.credits, 1700);
  assert.equal(refundCharge(account, 100, held), 0);
});

test('Labs rental GET shows a fresh post-reset balance without writing the wallet', async t => {
  const require = createRequire(import.meta.url);
  const store = require.resolve('../../labs-service/store.js');
  const handler = require.resolve('../../labs-service/rentals/index.js');
  const account = wallet();
  refreshAllowances(account, start + 6 * day);
  const id = 'a'.repeat(64);
  require.cache[store] = { exports: {
    load: async () => ({ user: structuredClone(account) }),
    edit: () => assert.fail('A wallet read must not write account state'),
  } };
  t.after(() => { delete require.cache[store]; delete require.cache[handler]; });
  t.mock.method(Date, 'now', () => start + 7 * day);
  t.mock.method(globalThis, 'fetch', async () => Response.json({ user: { id } }));
  const context = {};
  await require(handler)(context, { method: 'GET', headers: { cookie: 'beyondmarks_session=fixture' } });
  assert.equal(context.res.status, 200);
  assert.deepEqual(JSON.parse(context.res.body), { credits: 700, rental: null });
  assert.equal(account.credits, 3700);
});
