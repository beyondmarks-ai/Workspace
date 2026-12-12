import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { answerMarksRequest, groundedMarksCard, marksProviderConfig } from '../../lib/marks-rag.mjs';
import { rankMarksVectors, reserveMarksRequest, saveMarksVectors, savedMarksVectors } from '../../lib/marks-vector-store.mjs';

const origin = 'https://beyondmarks.ai';
const env = { MARKS_AZURE_ENDPOINT: 'https://sample.openai.azure.com', MARKS_AZURE_KEY: 'test-only' };
const docs = [
  { id: 'pricing', title: 'Academy pricing', text: 'Interactive costs ₹4,500 for 3 months and includes 500 credits per day.', link: ['Compare plans', '/pricing'] },
  { id: 'refund', title: 'Refund policy', text: 'Refund review is available within seven calendar days if at most 10 credits were used.', link: ['Read the refund policy', '/about#refunds'] },
];
function request(question, earlier = [], site = origin) {
  return new Request(origin + '/api/marks', { method: 'POST', headers: {
    Origin: site, 'Content-Type': 'application/json',
  }, body: JSON.stringify({ question, earlier }) });
}
function openStore(t) {
  const database = new DatabaseSync(':memory:');
  database.exec('CREATE TABLE vectors(version TEXT, topic TEXT, embedding BLOB, PRIMARY KEY(version, topic)); CREATE TABLE requests(visitor TEXT, time INTEGER);');
  t.after(() => database.close());
  return database;
}
const vector = index => Array.from({ length: 256 }, (_, pos) => pos === index ? 1 : 0);

test('Marks restricts Azure provider endpoints and keeps cross-resource credentials separate', () => {
  assert.equal(marksProviderConfig({}), null);
  assert.throws(() => marksProviderConfig({ ...env, MARKS_AZURE_ENDPOINT: 'https://example.invalid' }));
  assert.throws(() => marksProviderConfig({ ...env, MARKS_EMBEDDING_ENDPOINT: 'https://vectors.openai.azure.com' }));
  assert.equal(marksProviderConfig(env).chat, 'gpt-4.1-nano');
  assert.equal(marksProviderConfig({ ...env, MARKS_EMBEDDING_ENDPOINT: 'https://vectors.openai.azure.com',
    MARKS_EMBEDDING_KEY: 'test-vector-only' }).embeddingKey, 'test-vector-only');
});

test('SQLite stores embeddings and ranks relevant documents with bounded allowances', t => {
  const database = openStore(t);
  saveMarksVectors(database, 'v1', docs, [vector(0), vector(1)]);
  const rows = savedMarksVectors(database, 'v1');
  assert.equal(rows.length, 2);
  assert.equal(rankMarksVectors(rows, docs, vector(1), 'refund policy')[0].id, 'refund');
  assert.equal(savedMarksVectors(database, 'v2').length, 0);
  for (let i = 0; i < 12; i++) assert.ok(reserveMarksRequest(database, 'visitor', 1000000 + i));
  assert.equal(reserveMarksRequest(database, 'visitor', 1000000 + 12), false);
  assert.ok(reserveMarksRequest(database, 'visitor', 1600000 + 12));
  for (let i = 0; i < 487; i++) assert.ok(reserveMarksRequest(database, 'visitor-' + i, 2000000));
  assert.equal(reserveMarksRequest(database, 'distinct-visitor', 2000000), false);
});

test('AI replies reject unsupported numbers, source IDs and URLs', () => {
  const card = data => groundedMarksCard(JSON.stringify(data), docs);
  assert.deepEqual(card({ answer: 'Interactive costs ₹4500.', sourceIds: ['pricing'] }),
    { text: 'Interactive costs ₹4500.', links: [['Compare plans', '/pricing']] });
  assert.equal(card({ answer: 'Interactive costs ₹4000.', sourceIds: ['pricing'] }), null);
  assert.equal(card({ answer: 'Interactive costs ₹4500.', sourceIds: ['refund'] }), null);
  assert.equal(card({ answer: 'Look here.', sourceIds: ['unavailable'] }), null);
  assert.equal(card({ answer: 'See https://external.example.', sourceIds: ['pricing'] }), null);
});

test('Marks uses live-provider response shape, reuses the index and limits the conversation payload', async t => {
  const database = openStore(t);
  const documents = [{ id: 'sharding', title: 'Table sharding', text: 'Sharding partitions a large table across nodes.', link: ['View syllabus', '/course'] }];
  const calls = [];
  const fetcher = async (url, options) => {
    const route = new URL(url).pathname.split('/').at(-1);
    const payload = JSON.parse(options.body);
    calls.push({ route, payload });
    if (route === 'embeddings') {
      return Response.json({ data: payload.input.map((_, index) => ({ index, embedding: vector(index) })) });
    }
    assert.equal(payload.store, false);
    assert.equal(payload.text.format.strict, true);
    const context = JSON.parse(payload.input);
    assert.ok(context.sources.some(source => source.id === 'sharding'));
    assert.ok(context.earlier.length <= 2);
    return Response.json({ output: [{ content: [{ type: 'output_text',
      text: JSON.stringify({ answer: 'Sharding partitions the table across nodes.', sourceIds: ['sharding'] }) }] }] });
  };
  const dependencies = { env, fetcher, databaseFor: () => database, documents };
  for (let i = 0; i < 2; i++) {
    const result = await (await answerMarksRequest(request('How does table sharding work?', ['old question', 'user@example.invalid', 'Tables']), dependencies)).json();
    assert.equal(result.mode, 'ai');
    assert.equal(result.cards[0].links[0][1], '/course');
  }
  assert.deepEqual(calls.map(call => call.route), ['embeddings', 'embeddings', 'responses', 'embeddings', 'responses']);
  assert.ok(!JSON.stringify(calls).includes('user@example.invalid'));
});

test('Marks answers with its guide if AI is unavailable and keeps sensitive or cross-origin requests away from the API', async t => {
  const database = openStore(t);
  const blocked = () => assert.fail('Provider should not be contacted');
  const safe = { env, fetcher: blocked, databaseFor: () => database };
  assert.equal((await answerMarksRequest(request('price', [], 'https://outside.example'), safe)).status, 403);
  assert.equal((await answerMarksRequest(request(''), safe)).status, 400);
  const privateReply = await (await answerMarksRequest(request('My phone is +91 9876543210'), safe)).json();
  assert.match(privateReply.cards[0].text, /remove personal details/i);
  let attempts = 0;
  const fallback = await (await answerMarksRequest(request('How does table sharding work?'), {
    ...safe, documents: docs, fetcher: () => { attempts++; return new Response(null, { status: 429 }); },
  })).json();
  assert.equal(fallback.mode, 'guide');
  assert.equal(fallback.cards[0].link[1], '/contact');
  assert.equal(attempts, 1);
});

test('financial questions and recharge follow-ups cannot be overridden by the model', async () => {
  const dependencies = { env, fetcher: () => assert.fail('Policy answers must use the published guide') };
  const rollover = await answerMarksRequest(request('How long before my plan credits reset?'), dependencies);
  assert.equal(rollover.status, 200);
  assert.match(JSON.stringify((await rollover.json()).cards), /7-day cycle.*day 8/);
  const reply = await answerMarksRequest(request('Do they expire?', ['What is a recharge?', 'How much?']), dependencies);
  assert.equal(reply.status, 200);
  const data = await reply.json();
  assert.equal(data.mode, 'guide');
  assert.equal(data.topic, 'recharge');
  assert.match(data.cards[0].text, /do not expire or reset/);
});
