import { authOrigin, forwardAuth, sessionHeader } from '../../../lib/auth-proxy.mjs';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const fail = (error, status) => Response.json({ error }, { status, headers: { 'Cache-Control': 'private, no-store' } });
const attachmentId = /^[0-9]{13}-[a-f0-9]{32}$/;
const readHeaders = ['range', 'if-range', 'if-match', 'if-none-match', 'if-modified-since', 'if-unmodified-since'];
const mediaHeaders = ['content-type', 'content-range', 'accept-ranges', 'content-disposition', 'etag', 'last-modified', 'content-security-policy'];

async function media(request) {
  const id = new URL(request.url).searchParams.get('media') || '';
  if (!attachmentId.test(id)) return fail('This attachment is unavailable.', 404);
  const token = sessionHeader(request.headers.get('cookie') || '');
  if (!token) return fail('Sign in to open Developer Community.', 401);
  try {
    const origin = authOrigin();
    const headers = new Headers({ Cookie: token, Origin: origin, 'Accept-Encoding': 'identity' });
    const writing = request.method === 'PUT';
    if (writing) {
      const requestOrigin = new URL(request.headers.get('origin') || 'https://invalid.example');
      const host = request.headers.get('host') || new URL(request.url).host;
      const local = ['127.0.0.1', 'localhost'].includes(requestOrigin.hostname);
      if (requestOrigin.host !== host || (!local && requestOrigin.protocol !== 'https:')) {
        return fail('Invalid community request.', 403);
      }
      const length = request.headers.get('content-length');
      if (length !== null && Number(length) > 50 * 1024 * 1024) return fail('Choose a file up to 50 MB.', 413);
      if (length !== null) headers.set('Content-Length', length);
      headers.set('Content-Type', request.headers.get('content-type') || 'application/octet-stream');
    } else {
      for (const key of readHeaders) if (request.headers.has(key)) headers.set(key, request.headers.get(key));
    }
    const upstream = await fetch(`${origin}/api/auth/community?media=${id}`, {
      method: request.method, headers,
      ...(writing && { body: request.body, duplex: 'half' }),
      cache: 'no-store', redirect: 'error',
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(150_000)]),
    });
    const result = new Headers({
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Cross-Origin-Resource-Policy': 'same-origin',
    });
    for (const key of mediaHeaders) if (upstream.headers.has(key)) result.set(key, upstream.headers.get(key));
    if (!upstream.headers.has('content-encoding') && upstream.headers.has('content-length')) {
      result.set('Content-Length', upstream.headers.get('content-length'));
    }
    return new Response(request.method === 'HEAD' ? null : upstream.body, { status: upstream.status, headers: result });
  } catch {
    return fail('The attachment service is unavailable. Please try again.', 503);
  }
}

export function GET(request) {
  const source = new URL(request.url).searchParams;
  if (source.has('media')) return media(request);
  const query = new URLSearchParams();
  for (const key of ['discussion', 'category', 'cursor', 'profile', 'avatar', 'notifications', 'notificationCursor', 'gifs', 'member', 'mention']) {
    const value = source.get(key);
    if (value !== null) query.set(key, value);
  }
  return forwardAuth(request, '/community?' + query.toString(), { allowAvatar: query.has('avatar') });
}

export function PUT(request) { return media(request); }
export function HEAD(request) { return media(request); }

export function POST(request) {
  return forwardAuth(request, '/community');
}
