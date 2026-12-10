export async function request(query, payload, signal) {
  const response = await fetch('/api/community' + (query ? '?' + new URLSearchParams(query) : ''), {
    method: payload ? 'POST' : 'GET',
    headers: payload ? { 'Content-Type': 'application/json' } : undefined,
    body: payload ? JSON.stringify(payload) : undefined,
    signal: signal || AbortSignal.timeout(18000),
    cache: 'no-store',
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error || 'Community is temporarily unavailable. Please try again.');
  return data;
}
