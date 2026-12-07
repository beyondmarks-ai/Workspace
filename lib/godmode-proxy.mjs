import { authOrigin, limitedBody, sessionHeader } from './auth-proxy.mjs';

const unlockCookie = 'astra_admin_access';
const routes = { '': ['GET', 'POST'], '/academy': ['GET', 'POST'], '/database': ['POST'], '/database/compute': ['GET', 'POST'] };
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
  const cookie = [account, sessionHeader(rawCookies, unlockCookie)].filter(Boolean).join('; ');
  try {
    const upstream = authOrigin();
    const response = await fetch(`${upstream}/api/admin${path}`, {
      method: request.method, body, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(60000),
      headers: { 'Content-Type': 'application/json', Origin: upstream, Cookie: cookie },
    });
    if (!response.headers.get('content-type')?.includes('application/json')) return fail('Admin service is unavailable.', 503);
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
