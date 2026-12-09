import { forwardAuth } from '../../../lib/auth-proxy.mjs';

export const dynamic = 'force-dynamic';

export function GET(request) {
  const source = new URL(request.url).searchParams;
  const query = new URLSearchParams();
  for (const key of ['discussion', 'category', 'cursor', 'profile', 'avatar']) {
    const value = source.get(key);
    if (value !== null) query.set(key, value);
  }
  return forwardAuth(request, '/community?' + query.toString(), { allowAvatar: query.has('avatar') });
}

export function POST(request) {
  return forwardAuth(request, '/community');
}
