import test from 'node:test';
import assert from 'node:assert/strict';
import { watermarkPosition } from '../../lib/academy-video-timing.mjs';
import { availableAcademyRecordings, rewriteAcademyManifest, serveAcademyMedia, startAcademyPlayback } from '../../lib/academy-video.mjs';

const lesson = 'lesson-001';
const origin = 'https://beyondmarks.ai';
const base = origin + '/api/academy/video/' + lesson;
const env = {
  NODE_ENV: 'production',
  ACADEMY_VIDEO_SIGNING_KEY: 'a'.repeat(64),
  ACADEMY_VIDEO_BLOB_URL: 'https://exampleaccount.blob.core.windows.net/recordings?sr=c&sp=r&sig=fixture-secret',
  ACADEMY_VIDEO_LESSONS: 'lesson-001, lesson-002, lesson-001, invalid',
};
const now = () => 1_800_000_000_000;
const account = { id: 'fixture-user', academyAccess: 'paid', email: 'student@example.invalid', verifiedPhone: '+91 12345 67890' };
const session = 'beyondmarks_session=fixture-account';
const authorize = (cookie = session, expectedOrigin = origin, item = lesson) =>
  new Request(origin + '/api/academy/video/' + item, { method: 'POST', headers: { Cookie: cookie, Origin: expectedOrigin } });
const media = (cookie, { range, method = 'GET' } = {}) => new Request(base + '/media/master.m3u8', {
  method, headers: { Cookie: cookie, ...(range && { Range: range }) },
});
const grant = async () => (await startAcademyPlayback(authorize(), lesson, { env, now, accountFor: async () => account }))
  .headers.get('set-cookie').split(';')[0];

test('only configured recordings with a private read-only Azure container can be advertised in production', () => {
  assert.deepEqual(availableAcademyRecordings(env), ['lesson-001', 'lesson-002']);
  assert.deepEqual(availableAcademyRecordings({ ...env, ACADEMY_VIDEO_LESSONS: 'demo' }), ['demo']);
  for (const bad of ['', 'https://blob.example.net/private?sr=c&sp=r&sig=test',
    'https://exampleaccount.blob.core.windows.net/recordings?sr=c&sp=rw&sig=test', 'http://127.0.0.1:3199/recordings']) {
    assert.deepEqual(availableAcademyRecordings({ ...env, ACADEMY_VIDEO_BLOB_URL: bad }), []);
  }
  assert.deepEqual(availableAcademyRecordings({ ...env, ACADEMY_VIDEO_SIGNING_KEY: 'weak' }), []);
});

test('playback requires same-origin sign-in and current Academy access', async () => {
  const start = (request, user) => startAcademyPlayback(request, lesson, { env, now, accountFor: async () => user });
  assert.equal((await start(authorize('', origin), account)).status, 401);
  assert.equal((await start(authorize(session, 'https://outside.example'), account)).status, 403);
  assert.equal((await start(authorize(), null)).status, 401);
  assert.equal((await start(authorize(), { ...account, academyAccess: null })).status, 403);
  assert.equal((await start(authorize(), { ...account, allowed: false })).status, 403);
  assert.equal((await start(authorize(), { ...account, academyAccess: 'complimentary' })).status, 200);
  const proxied = new Request('http://localhost:8080/api/academy/video/lesson-001', {
    method: 'POST', headers: { Cookie: session, Host: 'beyondmarks.ai', Origin: origin },
  });
  const protectedStart = await start(proxied, account);
  assert.equal(protectedStart.status, 200);
  assert.match(protectedStart.headers.get('set-cookie'), /; Secure$/);

  assert.equal((await startAcademyPlayback(authorize(session, origin, 'lesson-003'), 'lesson-003', {
    env, now, accountFor: async () => account,
  })).status, 404);
});

test('authorized response sets a short-lived cookie and only masked watermark fields', async () => {
  const response = await startAcademyPlayback(authorize(), lesson, { env, now, accountFor: async () => account });
  const raw = await response.text();
  const data = JSON.parse(raw);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.match(response.headers.get('set-cookie'), /Path=\/api\/academy\/video\/lesson-001\/media\/; HttpOnly; SameSite=Strict; Max-Age=300; Secure/);
  assert.equal(data.source, '/api/academy/video/lesson-001/media/master.m3u8');
  assert.equal(data.renewInSeconds, 240);
  assert.equal(data.expiresInSeconds, 300);
  assert.equal(data.watermark.email, 's•••@example.invalid');
  assert.equal(data.watermark.phone, '•••• 7890');
  assert.match(data.watermark.viewerId, /^BM-[0-9A-F]{12}$/);
  for (const privateValue of [account.email, account.verifiedPhone, 'fixture-secret', 'blob.core.windows.net']) {
    assert.ok(!raw.includes(privateValue));
  }
});

test('signup contact number fills the watermark alongside the masked email', async () => {
  const signup = { id: 'signup', academyAccess: 'paid', email: 'learner@example.invalid', contactNumber: '+91 98765-43210' };
  const request = user => startAcademyPlayback(authorize(), lesson, { env, now, accountFor: async () => user });
  const response = await request(signup);
  const raw = await response.text();
  assert.equal(response.status, 200);
  assert.equal(JSON.parse(raw).watermark.email, 'l\u2022\u2022\u2022@example.invalid');
  assert.equal(JSON.parse(raw).watermark.phone, '\u2022\u2022\u2022\u2022 3210');
  assert.ok(!raw.includes(signup.email) && !raw.includes(signup.contactNumber));
  const linked = await (await request({ ...signup, verifiedPhone: '+91 95875 49999' })).json();
  assert.equal(linked.watermark.phone, '\u2022\u2022\u2022\u2022 9999');
  const invalid = await (await request({ ...signup, verifiedPhone: 'invalid9999' })).json();
  assert.equal(invalid.watermark.phone, '\u2022\u2022\u2022\u2022 3210');
  const legacy = await (await request({ ...signup, email: undefined, contact: signup.email })).json();
  assert.equal(legacy.watermark.email, 'l\u2022\u2022\u2022@example.invalid');
});

test('demo watermark follows video time across three intervals, pauses and seeks', () => {
  const points = [0, 4.99, 5, 14.99, 15, 19.99, 20, 29.99, 30, 34.99, 35, 40.5, 1, NaN, -1];
  assert.deepEqual(points.map(watermarkPosition), [0, 0, null, null, 1, 1, null, null, 2, 2, null, null, 0, null, null]);
});

test('watermark works for an account without email or verified phone', async () => {
  const response = await startAcademyPlayback(authorize(), lesson, {
    env, now, accountFor: async () => ({ id: account.id, academyAccess: 'paid' }),
  });
  const { watermark } = await response.json();
  assert.equal(watermark.email, null);
  assert.equal(watermark.phone, null);
  assert.match(watermark.viewerId, /^BM-/);
});

test('expired, copied and tampered grants do not reach storage', async () => {
  const scoped = await grant();
  const options = { env, now, fetcher: () => assert.fail('Storage must not be called') };
  assert.equal((await serveAcademyMedia(media(scoped), lesson, ['master.m3u8'], options)).status, 401);
  assert.equal((await serveAcademyMedia(media(session), lesson, ['master.m3u8'], options)).status, 403);
  assert.equal((await serveAcademyMedia(media('beyondmarks_session=another; ' + scoped), lesson, ['master.m3u8'], options)).status, 403);
  assert.equal((await serveAcademyMedia(media(session + '; ' + scoped), 'lesson-002', ['master.m3u8'], options)).status, 403);
  assert.equal((await serveAcademyMedia(media(session + '; ' + scoped + 'a'), lesson, ['master.m3u8'], options)).status, 403);
  assert.equal((await serveAcademyMedia(media(session + '; ' + scoped), lesson, ['master.m3u8'], {
    ...options, now: () => now() + 300_000,
  })).status, 403);
  assert.equal((await serveAcademyMedia(media(session + '; ' + scoped), lesson, ['..', 'other.mp4'], options)).status, 404);
});

test('HLS playlist rewrites variants, alternate tracks and init segments into the scoped media route', () => {
  const input = '#EXTM3U\n#EXT-X-MEDIA:TYPE=AUDIO,GROUP-ID="a",URI="../audio/en.m3u8"\n#EXT-X-MAP:URI="init.mp4"\nchunk-01.m4s\n';
  const prefix = '/api/academy/video/lesson-001/media/';
  const playlist = rewriteAcademyManifest(input, lesson, ['video', 'stream.m3u8']);
  assert.ok(playlist.includes('URI="' + prefix + 'audio/en.m3u8"'));
  assert.ok(playlist.includes('URI="' + prefix + 'video/init.mp4"'));
  assert.ok(playlist.includes('\n' + prefix + 'video/chunk-01.m4s'));
  for (const bad of ['https://outside.example/a.mp4', '/unscoped.mp4', '../unscoped.mp4', 'seg%2fout.mp4', 'asset.txt', 'asset.ts?sig=a',
    '#EXT-X-CONTENT-STEERING:SERVER-URI="steering.json"']) {
    assert.throws(() => rewriteAcademyManifest('#EXTM3U\n' + bad, lesson, ['master.m3u8']));
  }
});

test('media forwards ranges, rewrites playlists and never exposes storage credentials', async () => {
  const cookie = session + '; ' + await grant();
  const fetcher = async (url, options) => {
    assert.equal(url.searchParams.get('sig'), 'fixture-secret');
    assert.equal(options.redirect, 'error');
    if (url.pathname.endsWith('/master.m3u8')) {
      assert.equal(url.pathname, '/recordings/lesson-001/master.m3u8');
      assert.equal(options.headers, undefined);
      return new Response('#EXTM3U\nvideo/sub.m3u8\n');
    }
    assert.equal(url.pathname, '/recordings/lesson-001/video/segment.m4s');
    assert.equal(options.headers.Range, 'bytes=2-4');
    return new Response(options.method === 'HEAD' ? null : 'ABC', { status: 206, headers: {
      'content-length': '3', 'content-range': 'bytes 2-4/10', 'set-cookie': 'origin=secret',
    } });
  };
  const playlist = await serveAcademyMedia(media(cookie), lesson, ['master.m3u8'], { env, now, fetcher });
  assert.equal(await playlist.text(), '#EXTM3U\n/api/academy/video/lesson-001/media/video/sub.m3u8\n');
  const segment = await serveAcademyMedia(media(cookie, { range: 'bytes=2-4' }), lesson, ['video', 'segment.m4s'], { env, now, fetcher });
  assert.equal(segment.status, 206);
  assert.equal(segment.headers.get('content-range'), 'bytes 2-4/10');
  assert.equal(segment.headers.get('cache-control'), 'private, no-store');
  assert.equal(segment.headers.get('set-cookie'), null);
  assert.equal(await segment.text(), 'ABC');
  assert.equal((await serveAcademyMedia(media(cookie, { range: 'bytes=2-4', method: 'HEAD' }), lesson, ['video', 'segment.m4s'],
    { env, now, fetcher })).body, null);
  assert.equal((await serveAcademyMedia(media(cookie, { range: 'bytes=0-1,3-5' }), lesson, ['video', 'segment.m4s'],
    { env, now, fetcher })).status, 416);
});

test('license-free implementation renews only after rechecking Academy access', async () => {
  const previous = await grant();
  const renewalTime = () => now() + 240000;
  const renewed = await startAcademyPlayback(authorize(), lesson, { env, now: renewalTime, accountFor: async () => account });
  const latest = renewed.headers.get('set-cookie').split(';')[0];
  assert.notEqual(latest, previous);
  const unavailable = await startAcademyPlayback(authorize(), lesson, {
    env, now: renewalTime, accountFor: async () => ({ ...account, academyAccess: null }),
  });
  assert.equal(unavailable.status, 403);
  const response = await serveAcademyMedia(media(session + '; ' + latest), lesson, ['master.m3u8'], {
    env, now: () => now() + 301_000, fetcher: async () => new Response('#EXTM3U\nchunk.ts\n'),
  });
  assert.equal(response.status, 200);
});
