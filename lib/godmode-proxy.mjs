import { authOrigin, limitedBody, sessionHeader } from './auth-proxy.mjs';
import { findAcademyWatermark } from './academy-video.mjs';

const unlockCookie = 'astra_admin_access';
const routes = { '': ['GET', 'POST'], '/academy': ['GET', 'POST'], '/academy/watermark': ['POST'], '/database': ['POST'], '/database/compute': ['GET', 'POST'] };
const responseHeaders = { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };

export async function forwardGodmode(request, segments = []) {
  const fail = (error, status) => Response.json({ error }, { status, headers: responseHeaders });
  const path = segments.length ? '/' + segments.join('/') : '';
  if (!Object.hasOwn(routes, path) || !routes[path].includes(request.method)) return fail('Not found.', 404);
  const host = request.headers.get('host') || new URL(request.url).host;
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  if (!local && host !== 'beyondmarks.ai') return fail('Not found.', 404);

  let body;
  if (request.method === 'POST') {
    const expectedOrigin = `${local ? 'http' : 'https'}://${host}`;
    if (request.headers.get('origin') !== expectedOrigin || request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
      return fail('Invalid admin request.', 403);
    }
    try { body = await limitedBody(request); }
    catch { return fail('Admin request is too large.', 413); }
  }

  const rawCookies = request.headers.get('cookie') || '';
  const account = sessionHeader(rawCookies);
  if (!account) return fail('Sign in to continue.', 401);
  const unlock = sessionHeader(rawCookies, unlockCookie);
  const cookie = [account, unlock].filter(Boolean).join('; ');
  const lookup = path === '/academy/watermark';
  let code;
  if (lookup) {
    if (!unlock) return fail('Admin verification required.', 401);
    try {
      const input = JSON.parse(body)?.viewerId;
      code = typeof input === 'string' ? input.trim().toUpperCase() : '';
    } catch { return fail('Enter a valid BM- watermark ID.', 400); }
    if (!/^BM-[0-9A-F]{12}$/.test(code)) return fail('Enter a valid BM- watermark ID.', 400);
  }
  try {
    const upstream = authOrigin();
    // The Workshop roster GET enforces the owner account and session-bound admin unlock.
    const response = await fetch(`${upstream}/api/admin${lookup ? '' : path}`, {
      method: lookup ? 'GET' : request.method, body: lookup ? undefined : body,
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(60000),
      headers: { 'Content-Type': 'application/json', Origin: upstream, Cookie: cookie },
    });
    if (!response.headers.get('content-type')?.includes('application/json')) return fail('Admin service is unavailable.', 503);
    if (lookup) {
      if (!response.ok) return fail('Student lookup is unavailable.', response.status);
      const { users } = await response.json();
      if (!Array.isArray(users)) return fail('Student lookup is unavailable.', 503);
      const matches = findAcademyWatermark(code, users);
      if (!matches) return fail('No Academy recordings are configured for lookup.', 503);
      if (!matches.length) return fail('No student matched this watermark ID.', 404);
      if (matches.length > 1) return fail('More than one record matched this watermark ID.', 409);
      return Response.json(matches[0], { headers: responseHeaders });
    }
    const headers = new Headers(responseHeaders);
    for (let cookieValue of response.headers.getSetCookie()) {
      if (!cookieValue.startsWith(`${unlockCookie}=`)) continue;
      cookieValue = cookieValue.replace(/;\s*Domain=[^;]+/ig, '');
      if (local) cookieValue = cookieValue.replace(/;\s*Secure\b/ig, '');
      headers.append('Set-Cookie', cookieValue);
    }
    return new Response(response.body, { status: response.status, headers });
  } catch {
    return fail('Admin service is unavailable.', 503);
  }
}
