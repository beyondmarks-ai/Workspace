import assert from 'node:assert/strict';
import test from 'node:test';
import { answerMarks } from '../../lib/marks-help.mjs';
import { academyPlans, dailyCreditLabel, planPrice } from '../../lib/academy-plans.mjs';

test('Marks quotes the canonical full-term plan prices and daily allowances', () => {
  const { cards } = answerMarks('What are the Academy prices and plans?');
  const price = cards.find(card => card.title === 'Academy pricing');
  assert.equal(price.link[1], '/pricing');
  for (const [key, plan] of Object.entries(academyPlans)) {
    const row = price.items.find(item => item.startsWith(plan.name));
    assert.ok(row.includes('₹' + planPrice(plan)));
    assert.ok(row.includes(plan.dailyCredits ? dailyCreditLabel(plan) : 'no daily credits'));
    assert.ok(answerMarks('How much is ' + key + '?').cards[0].items[0].includes(plan.name));
  }
});

test('Marks answers bundled questions and follows up on a chosen plan', () => {
  const result = answerMarks('What is the pricing, what we will get, and what are credits?');
  assert.deepEqual(result.cards.map(card => card.title), ['What you get', 'How Academy credits work', 'Academy pricing']);
  const follow = answerMarks('What about All Access?', result.topic);
  assert.equal(follow.cards[0].title, 'What All Access includes');
  assert.match(follow.cards[0].text, /1,500 credits per day/);
});

test('credit question routing distinguishes rollover, recharges and model limits', () => {
  assert.match(answerMarks('how long do my credits roll over?').cards.at(-1).text, /three-day cycle/);
  assert.match(answerMarks('what does a top-up cost?').cards[0].text, /₹0\.50/);
  assert.match(answerMarks('do premium models have a credit limit?').cards[0].text, /separate daily quota/);
  assert.equal(answerMarks('how much does Atlas cost?').cards.length, 1);
  assert.match(answerMarks('how much does Atlas cost?').cards[0].text, /15 credits/);
});

test('Marks links refund, failed payment, class access and support to the right pages', () => {
  const refund = answerMarks('Can I get a refund?').cards[0];
  assert.equal(refund.link[1], '/about#refunds');
  assert.match(refund.text, /at most 10 credits/);
  assert.equal(answerMarks('Razorpay charged me but I am missing credits').cards[0].link[1], '/contact');
  assert.equal(answerMarks('Can I try a free demo?').cards[0].link[1], '/dashboard');
  assert.equal(answerMarks('Can I reach a human?').cards[0].link[1], '/contact');
  assert.equal(answerMarks('What is the temperature on Mars?').cards[0].link[1], '/contact');
});

test('Marks distinguishes tools, support topics and missing knowledge', () => {
  const cases = [
    ['Does Codex support Windows?', 'codex'], ['Which languages are supported?', 'language'],
    ['How much does an Azure VM rental cost?', 'labs'], ['How do I verify a certificate?', 'certificate'],
    ['Where can I ask the Developer Community?', 'community'], ['I forgot my password', 'account'],
    ['Can I apply a promo code?', 'coupons'], ['How do I change my plan?', 'upgrade'],
  ];
  for (const [question, key] of cases) assert.equal(answerMarks(question).topic, key);
  assert.equal(answerMarks('hello').cards[0].link, undefined);
  assert.equal(answerMarks(null).cards[0].link[1], '/contact');
});
