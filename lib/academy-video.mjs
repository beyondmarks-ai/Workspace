import { createHmac, timingSafeEqual } from 'node:crypto';
import { authCookie, getAccount, sessionHeader } from './auth-proxy.mjs';

const grantSeconds = 300;
const lessonPattern = /^(?:demo|lesson-[0-9]{3})$/;
const pathPart = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/;
const mediaTypes = {
  m3u8: 'application/vnd.apple.mpegurl',
  m4s: 'video/iso.segment',
  mp4: 'video/mp4',
  ts: 'video/mp2t',
  aac: 'audio/aac',
  vtt: 'text/vtt',
};
const privateHeaders = {
  'Cache-Control': 'private, no-store',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

const fail = (error, status) => Response.json({ error }, { status, headers: privateHeaders });
const basePath = lesson => '/api/academy/video/' + lesson;
const cookieName = 'academy_video_grant';
const localHost = host => ['127.0.0.1', 'localhost'].includes(host);
const extension = path => /\.([a-z0-9]+)$/.exec(path.at(-1))?.[1];
const remoteAllowed = url => url.protocol === 'https:' && /^[a-z0-9]{3,24}\.blob\.core\.windows\.net$/.test(url.hostname) && !url.port;
const validMedia = path => Array.isArray(path) && path.length > 0 && path.length <= 8 &&
  path.every(part => pathPart.test(part)) && Object.hasOwn(mediaTypes, extension(path));

function config(env) {
  const raw = env.ACADEMY_VIDEO_BLOB_URL;
  const key = env.ACADEMY_VIDEO_SIGNING_KEY;
  if (!raw || !/^[a-fA-F0-9]{64}$/.test(key || '')) return null;
  const url = new URL(raw);
  const local = env.NODE_ENV !== 'production' && url.protocol === 'http:' && localHost(url.hostname);
  if (url.username || url.password || url.hash || !/^\/[a-z0-9][a-z0-9-]{1,61}[a-z0-9]\/?$/.test(url.pathname)) return null;
  if (!local && (!remoteAllowed(url) || url.searchParams.get('sp') !== 'r' || url.searchParams.get('sr') !== 'c' ||
      !url.searchParams.get('sig'))) return null;
  return { url, key: Buffer.from(key, 'hex') };
}

export function availableAcademyRecordings(env = process.env) {
  try {
    if (!config(env)) return [];
    return [...new Set((env.ACADEMY_VIDEO_LESSONS || '').split(',').map(id => id.trim()).filter(id => lessonPattern.test(id)))];
  } catch {
    return [];
  }
}

export function canWatchAcademyRecording(account) {
  return typeof account?.id === 'string' && account.id.length > 0 && account.allowed !== false &&
    ['paid', 'complimentary', 'owner'].includes(account.academyAccess);
}

function sign(key, ...fields) {
  return createHmac('sha256', key).update(JSON.stringify(fields)).digest('base64url');
}

function sessionFrom(request) {
  return sessionHeader(request.headers.get('cookie') || '').slice(authCookie.length + 1);
}

function maskedEmail(value) {
  if (typeof value !== 'string') return null;
  const parts = value.trim().split('@');
  if (parts.length !== 2 || !/^\S+$/.test(parts[0]) || !/^[a-z0-9.-]{1,80}$/i.test(parts[1])) return null;
  return Array.from(parts[0])[0] + '\u2022\u2022\u2022@' + parts[1];
}

function maskedPhone(value) {
  if (typeof value !== 'string' || !/^\+?[0-9\s()-]+$/.test(value.trim())) return null;
  const digits = value.replace(/\D/g, '');
  return digits.length >= 7 && digits.length <= 15 ? '\u2022\u2022\u2022\u2022 ' + digits.slice(-4) : null;
}

function viewerId(accountId, lesson, key) {
  return 'BM-' + Buffer.from(sign(key, 'viewer', accountId, lesson), 'base64url').toString('hex').slice(0, 12).toUpperCase();
}

export function findAcademyWatermark(code, students, env = process.env) {
  const lessons = availableAcademyRecordings(env);
  if (!lessons.length) return null;
  const { key } = config(env);
  const matches = [];
  for (const student of students) {
    if (student?.role !== 'student' || typeof student.id !== 'string' || !student.id) continue;
    for (const lesson of lessons) {
      if (viewerId(student.id, lesson, key) === code) matches.push({ studentId: student.id, lesson });
    }
  }
  return matches;
}

function watermark(account, lesson, key) {
  return {
    email: maskedEmail(account.email) ?? maskedEmail(account.contact),
    phone: maskedPhone(account.verifiedPhone) ?? maskedPhone(account.contactNumber) ?? maskedPhone(account.contact),
    viewerId: viewerId(account.id, lesson, key),
  };
}

export async function startAcademyPlayback(request, lesson, { env = process.env, now = Date.now, accountFor = getAccount } = {}) {
  let origin;
  try { origin = new URL(request.headers.get('origin')); }
  catch { return fail('This playback request is not allowed.', 403); }
  const host = request.headers.get('host') || new URL(request.url).host;
  if (origin.hostname === '' || origin.host !== host ||
      (origin.protocol !== 'https:' && !(origin.protocol === 'http:' && localHost(origin.hostname)))) {
    return fail('This playback request is not allowed.', 403);
  }
  const session = sessionFrom(request);
  if (!session) return fail('Sign in to watch this recording.', 401);
  if (!availableAcademyRecordings(env).includes(lesson)) return fail('This recording is unavailable.', 404);
  const settings = config(env);
  let account;
  try { account = await accountFor(session); }
  catch { return fail('Playback could not be verified. Try again.', 503); }
  if (!account) return fail('Sign in to watch this recording.', 401);
  if (!canWatchAcademyRecording(account)) return fail('Academy access is required to watch this recording.', 403);
  const expires = Math.floor(now() / 1000) + grantSeconds;
  const grant = expires + '.' + sign(settings.key, 'stream', lesson, session, expires);
  const headers = new Headers(privateHeaders);
  headers.append('Set-Cookie', cookieName + '=' + grant + '; Path=' + basePath(lesson) + '/media/; HttpOnly; SameSite=Strict; Max-Age=' +
    grantSeconds + (origin.protocol === 'https:' || !localHost(origin.hostname) ? '; Secure' : ''));
  return Response.json({
    source: basePath(lesson) + '/media/master.m3u8',
    renewInSeconds: 240,
    expiresInSeconds: grantSeconds,
    watermark: watermark(account, lesson, settings.key),
  }, { headers });
}

function validGrant(request, lesson, session, key, now) {
  const raw = sessionHeader(request.headers.get('cookie') || '', cookieName).slice(cookieName.length + 1);
  const match = /^(\d{1,12})\.([A-Za-z0-9_-]{43})$/.exec(raw);
  if (!match) return false;
  const expires = Number(match[1]);
  if (expires <= Math.floor(now / 1000) || expires > Math.floor(now / 1000) + grantSeconds) return false;
  return timingSafeEqual(Buffer.from(match[2]), Buffer.from(sign(key, 'stream', lesson, session, expires)));
}

function manifestUrl(lesson, parent, uri) {
  const target = [...parent];
  for (const part of uri.split('/')) {
    if (part === '.') continue;
    if (part === '..' && target.length) target.pop();
    else if (pathPart.test(part)) target.push(part);
    else throw new Error('Invalid HLS media path.');
  }
  if (!validMedia(target)) throw new Error('Invalid HLS media asset.');
  return basePath(lesson) + '/media/' + target.join('/');
}

export function rewriteAcademyManifest(manifest, lesson, path) {
  const lines = manifest.split(/\r?\n/);
  if (lines[0]?.trim() !== '#EXTM3U') throw new Error('Invalid HLS playlist.');
  return lines.map(line => {
    const item = line.trim();
    if (!item) return '';
    const rewrite = uri => manifestUrl(lesson, path.slice(0, -1), uri);
    if (!item.startsWith('#')) return rewrite(item);
    if (/^#EXT-X-(?:DEFINE|CONTENT-STEERING):/.test(item)) throw new Error('Unsupported HLS playlist feature.');
    return item.replace(/\bURI="([^"]*)"/g, (_, uri) => 'URI="' + rewrite(uri) + '"');
  }).join('\n');
}

async function manifestText(response) {
  const reader = response.body.getReader();
  const chunks = [];
  let length = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) return Buffer.concat(chunks, length).toString('utf8');
    length += value.byteLength;
    if (length > 1024 * 1024) {
      await reader.cancel();
      throw new Error('HLS playlist is too large.');
    }
    chunks.push(value);
  }
}

export async function serveAcademyMedia(request, lesson, asset, { env = process.env, now = Date.now, fetcher = fetch } = {}) {
  const session = sessionFrom(request);
  if (!session) return fail('Sign in to watch this recording.', 401);
  if (!validMedia(asset) || !availableAcademyRecordings(env).includes(lesson)) return fail('Media unavailable.', 404);
  const { url, key } = config(env);
  if (!validGrant(request, lesson, session, key, now())) return fail('Playback access has expired.', 403);
  const type = extension(asset);
  const range = request.headers.get('range');
  if (range && !/^bytes=(?:[0-9]{1,15}-[0-9]{0,15}|-[0-9]{1,15})$/.test(range)) return fail('Invalid media range.', 416);
  url.pathname = url.pathname.replace(/\/$/, '') + '/' + lesson + '/' + asset.join('/');
  try {
    const heading = request.method === 'HEAD';
    const upstream = await fetcher(url, {
      method: heading ? 'HEAD' : 'GET',
      headers: range && type !== 'm3u8' ? { Range: range } : undefined,
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(30000)]),
    });
    if ([404, 410].includes(upstream.status)) return fail('Media unavailable.', 404);
    if (!upstream.ok && upstream.status !== 416) return fail('Playback storage is temporarily unavailable.', 502);
    const headers = new Headers({ ...privateHeaders, 'Content-Type': mediaTypes[type] });
    if (type === 'm3u8') {
      if (upstream.status !== 200) return fail('Playback storage is temporarily unavailable.', 502);
      return new Response(heading ? null : rewriteAcademyManifest(await manifestText(upstream), lesson, asset), { headers });
    }
    for (const name of ['content-length', 'content-range', 'accept-ranges']) {
      if (upstream.headers.has(name)) headers.set(name, upstream.headers.get(name));
    }
    if (upstream.status === 416) {
      headers.delete('content-length');
      return new Response(null, { status: 416, headers });
    }
    if (![200, 206].includes(upstream.status)) return fail('Playback storage is temporarily unavailable.', 502);
    return new Response(heading ? null : upstream.body, { status: upstream.status, headers });
  } catch {
    return fail('Playback storage is temporarily unavailable.', 502);
  }
}
