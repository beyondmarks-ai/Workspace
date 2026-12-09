import { forwardAuth } from '../../../lib/auth-proxy.mjs';

export const dynamic = 'force-dynamic';

export function GET(request) {
  const source = new URL(request.url).searchParams;
  const query = new URLSearchParams();
  for (const key of ['discussion', 'category', 'cursor']) {
    const value = source.get(key);
    if (value !== null) query.set(key, value);
  }
  return forwardAuth(request, '/community?' + query.toString());
}

export function POST(request) {
  return forwardAuth(request, '/community');
}
