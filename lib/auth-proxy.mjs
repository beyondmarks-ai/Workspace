import { approveRegistration } from './signup-approval.mjs';
export const authCookie = 'beyondmarks_session';

export function authOrigin() {
  const value = process.env.AUTH_API_ORIGIN || 'https://dashboard.beyondmarks.ai';
  const url = new URL(value);
  if (url.origin !== value || (url.protocol !== 'https:' && !['127.0.0.1', 'localhost'].includes(url.hostname))) throw new Error('Invalid authentication origin.');
  return value;
}

export function sessionHeader(raw = '', name = authCookie) {
  const token = raw.split(';').map(part => part.trim()).find(part => part.startsWith(`${name}=`));
  return token && token.length <= 1200 ? token : '';
}

export async function limitedBody(request) {
  const reader = request.body?.getReader();
  if (!reader) return '{}';
  const parts = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 16000) { await reader.cancel(); throw new Error('Body too large.'); }
    parts.push(value);
  }
  return Buffer.concat(parts).toString('utf8');
}

export async function forwardAuth(request, suffix = '', { allowAvatar = false } = {}) {
  const fail = (error, status) => Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });
  let retrySignup;
  try {
    const host = request.headers.get('host') || new URL(request.url).host;
    const local = ['127.0.0.1', 'localhost'].includes(new URL(`http://${host}`).hostname);
    const mutation = request.method !== 'GET';
    if (mutation) {
      const origin = new URL(request.headers.get('origin') || 'https://invalid.example');
      if (origin.host !== host || (!local && origin.protocol !== 'https:') || request.headers.get('content-type')?.split(';')[0] !== 'application/json') return fail('Invalid authentication request.', 403);
    }
    let body;
    try { body = mutation ? await limitedBody(request) : undefined; }
    catch { return fail('Authentication request is too large.', 413); }
    if (!suffix && request.method === 'POST') {
      let data;
      try { data = JSON.parse(body); } catch { return fail('Invalid authentication request.',400); }
      if (data?.action === 'signup-email' || data?.action === 'signup') {
        const {sendSignupEmail, acceptCode, releaseCode} = await import('./signup-otp.mjs');
        try {
          if (data.action === 'signup-email') {
            const ip = request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim();
            return Response.json(await sendSignupEmail(data, ip), {headers:{'Cache-Control':'no-store'}});
          }
          body = JSON.stringify(approveRegistration(acceptCode(data)));
          retrySignup = () => releaseCode(data.challengeId);
        } catch (error) { return fail(error.signupStatus ? error.message : 'Signup verification is temporarily unavailable. Please try again.',error.signupStatus || 503); }
      }
    }
    const origin = authOrigin();
    const rawCookies = request.headers.get('cookie') || '';
    const cookies = [sessionHeader(rawCookies)];
    if (!suffix && mutation) cookies.push(sessionHeader(rawCookies, 'beyondmarks_mfa'));
    const response = await fetch(`${origin}/api/auth${suffix}`, {
      method: request.method, headers: { 'Content-Type': 'application/json', Origin: origin, Cookie: cookies.filter(Boolean).join('; ') },
      body, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(20000),
    });
    if (allowAvatar && response.ok && response.headers.get('content-type') === 'image/jpeg') {
      return new Response(response.body, { headers: {
        'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
      } });
    }
    if (response.status >= 500 || response.status === 429) retrySignup?.();
    const headers = new Headers({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
    for (let cookie of response.headers.getSetCookie()) {
      if (!cookie.startsWith(`${authCookie}=`) && (suffix || !mutation || !cookie.startsWith('beyondmarks_mfa='))) continue;
      if (local) cookie = cookie.replace(/;\s*Domain=[^;]+/ig, '').replace(/;\s*Secure\b/ig, '');
      headers.append('Set-Cookie', cookie);
    }
    return new Response(await response.text(), { status: response.status, headers });
  } catch { retrySignup?.(); return fail('Account service is unavailable. Please try again shortly.', 503); }
}

export async function getAccount(token) {
  if (!token) return null;
  const response = await fetch(`${authOrigin()}/api/auth`, { headers: { Cookie: `${authCookie}=${token}` }, cache: 'no-store', signal: AbortSignal.timeout(10000) });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error('Account service unavailable.');
  return (await response.json()).user;
}
