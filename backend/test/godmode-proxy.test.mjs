import assert from 'node:assert/strict';
import test from 'node:test';
import { forwardGodmode } from '../../lib/godmode-proxy.mjs';

const site = 'https://beyondmarks.ai';
const request = (path, options) => new Request(site + '/api/admin' + path, options);

test('Godmode proxy denies guests, cross-origin writes, oversized bodies and unknown paths before forwarding', async t => {
  t.mock.method(globalThis, 'fetch', async () => assert.fail('Denied request reached Workshop'));
  const post = { method: 'POST', headers: { origin: site, 'content-type': 'application/json', cookie: 'beyondmarks_session=primary' }, body: '{}' };
  assert.equal((await forwardGodmode(request(''))).status, 401);
  assert.equal((await forwardGodmode(request('', { ...post, headers: { ...post.headers, origin: 'https://alter.beyondmarks.ai' } }))).status, 403);
  assert.equal((await forwardGodmode(request('', { ...post, body: 'x'.repeat(16001) }))).status, 413);
  assert.equal((await forwardGodmode(request('/other', post), ['other'])).status, 404);
  assert.equal((await forwardGodmode(request('/database'), ['database'])).status, 404);
  assert.equal(fetch.mock.callCount(), 0);
});

test('Godmode preserves Workshop authorization and passes only session cookies and host-only unlocks', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({ url, options });
    if (url.endsWith('/compute')) return Response.json({ error: 'Denied.' }, { status: 401 });
    const headers = new Headers();
    headers.append('Set-Cookie', 'astra_admin_access=unlock; Domain=beyondmarks.ai; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=900');
    headers.append('Set-Cookie', 'beyondmarks_session=unexpected; Path=/');
    return Response.json({ verified: true }, { headers });
  });
  const headers = { origin: site, cookie: 'private=value; beyondmarks_session=primary; astra_admin_access=previous', 'content-type': 'application/json' };
  const response = await forwardGodmode(request('', { method: 'POST', headers, body: '{"action":"verify-admin"}' }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(response.headers.getSetCookie(), ['astra_admin_access=unlock; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=900']);
  assert.equal(calls[0].options.headers.Cookie, 'beyondmarks_session=primary; astra_admin_access=previous');
  assert.equal(calls[0].options.headers.Origin, new URL(calls[0].url).origin);
  assert.equal(calls[0].options.redirect, 'error');
  assert.equal(calls[0].options.body, '{"action":"verify-admin"}');
  const denied = await forwardGodmode(request('/database/compute', { headers }), ['database', 'compute']);
  assert.equal(denied.status, 401);
  assert.match(calls.at(-1).url, /\/api\/admin\/database\/compute$/);
});
