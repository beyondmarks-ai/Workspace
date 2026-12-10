'use client';
import { useEffect, useState } from 'react';

export const accountChanged = () => window.dispatchEvent(new Event('beyondmarks-account-changed'));

export async function accountRequest(body, method = 'POST') {
  const response = await fetch('/api/auth', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) });
  const data = await response.json();
  if (!response.ok) throw Object.assign(new Error(data.error || 'Could not complete sign-in.'), { code: data.code });
  // Reset completion owns the transition back to sign-in after the session is revoked.
  if (!data.challenge && body?.action !== 'password-reset-finish') accountChanged();
  return data;
}

export function useAccount() {
  const [account, setAccount] = useState(undefined);
  useEffect(() => {
    let alive = true;
    let started = 0, applied = 0;
    async function refresh() {
      const request = ++started;
      try {
        const response = await fetch('/api/auth', { cache: 'no-store' });
        if (!response.ok && response.status !== 401) return;
        const user = response.status === 401 ? null : (await response.json()).user;
        if (alive && request >= applied && user !== undefined) {
          applied = request;
          setAccount(user);
        }
      } catch {
        // A transient account service failure leaves the last confirmed session visible.
      }
    }
    refresh();
    const timer = setInterval(refresh, 60000);
    window.addEventListener('focus', refresh);
    window.addEventListener('beyondmarks-account-changed', refresh);
    return () => { alive = false; clearInterval(timer); window.removeEventListener('focus', refresh); window.removeEventListener('beyondmarks-account-changed', refresh); };
  }, []);
  return account;
}
