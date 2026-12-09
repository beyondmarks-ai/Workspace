'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const empty = { unread: 0, notifications: [] };
const clock = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

async function inboxRequest(notification, signal) {
  const reading = notification === undefined;
  const response = await fetch('/api/community' + (reading ? '?notifications=1' : ''), {
    method: reading ? 'GET' : 'POST',
    ...(!reading && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'read-notification', notification }) }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]), cache: 'no-store',
  });
  if (!response.ok) throw new Error('Could not update community notifications.');
  return response.json();
}

export function useCommunityInbox(enabled) {
  const [data, setData] = useState(empty);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const active = useRef(null);
  const saving = useRef(false);

  const request = useCallback(async (notification) => {
    if (!enabled || saving.current) return false;
    const writing = notification !== undefined;
    if (!writing && active.current) return false;
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    if (writing) { saving.current = true; setBusy(true); }
    try {
      const result = await inboxRequest(notification, controller.signal);
      if (controller.signal.aborted) return false;
      setData(result);
      setError('');
      return true;
    } catch (cause) {
      if (!controller.signal.aborted) setError(cause.message);
      return false;
    } finally {
      if (active.current === controller) active.current = null;
      if (writing) {
        saving.current = false;
        if (!controller.signal.aborted) setBusy(false);
      }
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) { setData(empty); return; }
    function refreshVisible() { if (document.visibilityState === 'visible') void request(); }
    refreshVisible();
    const timer = window.setInterval(refreshVisible, 20_000);
    document.addEventListener('visibilitychange', refreshVisible);
    window.addEventListener('focus', refreshVisible);
    return () => {
      active.current?.abort();
      active.current = null;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshVisible);
      window.removeEventListener('focus', refreshVisible);
    };
  }, [enabled, request]);

  return { ...data, error, busy, request };
}

export default function CommunityInbox({ inbox, open }) {
  return <section className="rail-community-inbox" aria-label="Community replies">
    <div className="rail-inbox-heading">
      <h3>Community replies</h3>
      {inbox.unread > 0 && <button type="button" className="rail-inbox-clear" disabled={inbox.busy} onClick={() => void inbox.request(null)}>Mark all as read</button>}
    </div>
    {inbox.error && <p className="rail-inbox-error" role="alert">{inbox.error}</p>}
    {inbox.notifications.length === 0 && !inbox.error && <p className="rail-inbox-empty">No community replies yet.</p>}
    {inbox.notifications.length > 0 && <ul className="rail-inbox-list">
      {inbox.notifications.map(item => {
        const href = '/dashboard/community?' + new URLSearchParams({ discussion: item.discussion, reply: item.reply });
        return <li key={item.id}>
          <a href={href} data-unread={!item.read || undefined} onClick={async event => {
            if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            if (item.read || await inbox.request(item.id)) open(href);
          }}>
            <strong>{item.author} replied</strong>
            <span>{item.title}</span>
            <time dateTime={new Date(item.createdAt).toISOString()}>{clock.format(item.createdAt)}</time>
          </a>
        </li>;
      })}
    </ul>}
  </section>;
}
