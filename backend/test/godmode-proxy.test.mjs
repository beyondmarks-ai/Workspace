import assert from 'node:assert/strict';
import test from 'node:test';
import { forwardGodmode } from '../../lib/godmode-proxy.mjs';
import { authOrigin } from '../../lib/auth-proxy.mjs';
import { startAcademyPlayback } from '../../lib/academy-video.mjs';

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

test('Watermark lookup uses the unlocked owner roster and resolves existing lesson codes', async t => {
  process.env.ACADEMY_VIDEO_BLOB_URL = 'https://example.blob.core.windows.net/recordings?sp=r&sr=c&sig=fixture';
  process.env.ACADEMY_VIDEO_SIGNING_KEY = 'a'.repeat(64);
  process.env.ACADEMY_VIDEO_LESSONS = 'demo,lesson-002';
  t.after(() => {
    delete process.env.ACADEMY_VIDEO_BLOB_URL;
    delete process.env.ACADEMY_VIDEO_SIGNING_KEY;
    delete process.env.ACADEMY_VIDEO_LESSONS;
  });
  const lesson = 'lesson-002';
  const student = { id: 'student-1', role: 'student', academyAccess: 'paid', email: 'student@example.invalid' };
  const play = new Request(site + '/api/academy/video/' + lesson, {
    method: 'POST', headers: { origin: site, cookie: 'beyondmarks_session=student' },
  });
  const { watermark } = await (await startAcademyPlayback(play, lesson, { accountFor: async () => student })).json();
  const rows = [student, { id: 'student-2', role: 'student' }];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, authOrigin() + '/api/admin');
    assert.equal(options.method, 'GET');
    assert.equal(options.body, undefined);
    if (options.headers.Cookie !== 'beyondmarks_session=owner; astra_admin_access=current') {
      return Response.json({ error: 'Admin verification required.' }, { status: 401 });
    }
    return Response.json({ users: rows });
  });
  const path = '/academy/watermark';
  const search = (input, cookie = 'beyondmarks_session=owner; astra_admin_access=current', origin = site) =>
    forwardGodmode(request(path, {
      method: 'POST', headers: { origin, cookie, 'content-type': 'application/json' },
      body: JSON.stringify({ viewerId: input }),
    }), ['academy', 'watermark']);
  assert.equal((await search(watermark.viewerId, '')).status, 401);
  assert.equal((await search(watermark.viewerId, 'beyondmarks_session=owner')).status, 401);
  assert.equal((await search(watermark.viewerId, undefined, 'https://alter.beyondmarks.ai')).status, 403);
  assert.equal((await search('BM-123')).status, 400);
  assert.equal(fetch.mock.callCount(), 0);
  assert.equal((await search(watermark.viewerId, 'beyondmarks_session=student; astra_admin_access=current')).status, 401);
  assert.equal((await search(watermark.viewerId, 'beyondmarks_session=owner; astra_admin_access=expired')).status, 401);
  assert.equal((await search('BM-000000000000')).status, 404);
  const found = await search('  ' + watermark.viewerId.toLowerCase() + '  ');
  assert.equal(found.status, 200);
  assert.equal(found.headers.get('cache-control'), 'private, no-store');
  assert.deepEqual(await found.json(), { studentId: student.id, lesson });

  rows.push({ ...student, role: 'admin' });
  assert.equal((await search(watermark.viewerId)).status, 200);
  rows.push(student);
  assert.equal((await search(watermark.viewerId)).status, 409);
  delete process.env.ACADEMY_VIDEO_LESSONS;
  assert.equal((await search(watermark.viewerId)).status, 503);
});
