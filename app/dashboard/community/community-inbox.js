'use client';

import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { giphySource } from './community-attachment';
import { GiphyContext, useGiphyAttachments } from './community-giphy';
import { MentionText } from './community-member';
import styles from './community.module.css';

const empty = { unread: 0, notifications: [] };
const unreadEvent = 'community:unread';
const clock = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

async function inboxRequest(notification, signal, countOnly) {
  const reading = notification === undefined;
  const response = await fetch('/api/community' + (reading ? (countOnly ? '?notifications=count' : '?notifications=1') : ''), {
    method: reading ? 'GET' : 'POST',
    ...(!reading && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'read-notification', notification }) }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]), cache: 'no-store',
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !Number.isSafeInteger(data?.unread) || (!countOnly && !Array.isArray(data.notifications))) {
    throw new Error('Could not update community notifications.');
  }
  return data;
}

export function useCommunityInbox(enabled, countOnly = false) {
  const [data, setData] = useState(empty);
  const [loaded, setLoaded] = useState(false);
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
      const result = await inboxRequest(notification, controller.signal, countOnly);
      if (controller.signal.aborted) return false;
      setData(result);
      setLoaded(true);
      setError('');
      if (writing) window.dispatchEvent(new CustomEvent(unreadEvent, { detail: result.unread }));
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
  }, [enabled, countOnly]);

  useEffect(() => {
    if (!enabled) { setData(empty); setLoaded(false); setError(''); setBusy(false); return; }
    function refreshVisible() { if (document.visibilityState === 'visible') void request(); }
    function syncUnread(event) {
      active.current?.abort();
      active.current = null;
      setData({ unread: event.detail });
    }
    refreshVisible();
    const timer = window.setInterval(refreshVisible, 20_000);
    document.addEventListener('visibilitychange', refreshVisible);
    window.addEventListener('focus', refreshVisible);
    if (countOnly) window.addEventListener(unreadEvent, syncUnread);
    return () => {
      active.current?.abort();
      active.current = null;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshVisible);
      window.removeEventListener('focus', refreshVisible);
      if (countOnly) window.removeEventListener(unreadEvent, syncUnread);
    };
  }, [enabled, request, countOnly]);

  return { ...data, loaded, error, busy, request };
}

export default function CommunityActivity({ openOnNavigate }) {
  const dialog = useRef(null);
  const [opened, setOpened] = useState(false);
  const router = useRouter();
  const inbox = useCommunityInbox(opened);
  const { settings } = useContext(GiphyContext);
  const gifs = useGiphyAttachments(settings?.giphyKey, opened ? inbox.notifications.map(item => item.attachment) : []);
  const show = useCallback(() => {
    if (!dialog.current.open) dialog.current.showModal();
    setOpened(true);
  }, []);

  useEffect(() => {
    if (!openOnNavigate) return;
    show();
    const url = new URL(window.location.href);
    url.searchParams.delete('activity');
    window.history.replaceState(null, '', url);
  }, [openOnNavigate, show]);

  return <>
    <button type="button" className={styles.secondary} onClick={show}>Activity</button>
    <dialog ref={dialog} className={`${styles.dialog} ${styles.activityDialog}`} aria-labelledby="community-activity-title" onClose={() => setOpened(false)}>
      <div className={styles.pickerHeading}>
        <h2 id="community-activity-title">Community activity</h2>
        <button type="button" className={styles.secondary} onClick={() => dialog.current.close()}>Close</button>
      </div>
      <div className={styles.activityHeading}>
        <p>Replies to your discussions and comments, and mentions of your username</p>
        {inbox.unread > 0 && <button type="button" className={styles.secondary} disabled={inbox.busy} onClick={() => void inbox.request(null)}>Mark all as read</button>}
      </div>
      {inbox.error && <div className={styles.activityHeading}>
        <p className={styles.error} role="alert">{inbox.error}</p>
        <button type="button" className={styles.secondary} onClick={() => void inbox.request()}>Retry</button>
      </div>}
      {!inbox.loaded && !inbox.error && <p role="status">Loading activity...</p>}
      {inbox.loaded && inbox.notifications.length === 0 && !inbox.error && <p>No community activity yet.</p>}
      {gifs.failed?.size > 0 && <div className={styles.activityHeading}>
        <p>Some GIF previews are unavailable.</p>
        <button type="button" className={styles.secondary} onClick={gifs.retry}>Retry GIF previews</button>
      </div>}
      {inbox.notifications.length > 0 && <ul className={styles.activityList}>
        {inbox.notifications.map(item => {
          const href = '/dashboard/community?' + new URLSearchParams({ discussion: item.discussion, ...(item.reply && { reply: item.reply }) });
          const gif = item.attachment?.provider === 'giphy' ? item.attachment : null;
          const resolved = gif?.catalog ? gifs.byId?.get(gif.id) : null;
          const thumbnail = gif && (gif.catalog ? resolved?.still : giphySource(gif.id, true));
          const content = <>
            <span className={styles.activityAuthor}>
              <strong>{item.author} {item.kind === 'mention' ? 'mentioned you' : 'replied'}</strong>
              {item.username && <span>@{item.username}</span>}
              {!item.read && <span className={styles.unreadDot} aria-label="Unread" />}
            </span>
            <span className={styles.activityTopic}>{item.title}</span>
            {(item.preview || item.unavailable) && <span className={styles.activityPreview}>{item.unavailable
              ? (item.reply ? 'Reply unavailable.' : 'Discussion unavailable.')
              : <MentionText text={item.preview} mentions={item.mentions}/>}</span>}
            {thumbnail && <img className={styles.activityGif} src={thumbnail}
              alt={(resolved?.title || gif.title) + ' GIF'} loading="lazy" referrerPolicy="no-referrer" />}
            <time dateTime={new Date(item.createdAt).toISOString()}>{clock.format(item.createdAt)}</time>
          </>;
          return <li key={item.id}>
            {item.unavailable ? <div className={styles.activityItem} data-unread={!item.read || undefined}>{content}</div>
              : <a href={href} className={styles.activityItem} data-unread={!item.read || undefined} onClick={async event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                if (item.read || await inbox.request(item.id)) {
                  dialog.current.close();
                  router.push(href, { scroll: false });
                }
              }}>{content}</a>}
          </li>;
        })}
      </ul>}
    </dialog>
  </>;
}
