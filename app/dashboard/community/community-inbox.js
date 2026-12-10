'use client';

import Link from 'next/link';
import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { giphySource } from './community-attachment';
import { GiphyContext, useGiphyAttachments } from './community-giphy';
import { MentionText } from './community-member';
import { avatarUrl, CommunityAvatar } from './community-profile';
import styles from './community.module.css';

const empty = { unread: 0, notifications: [], nextCursor: null };
const unreadEvent = 'community:unread';
const clock = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
const noticeIdPattern = /^[0-9]{13}-[a-f0-9]{32}(?:-[a-f0-9]{32})?$/;
const actionLabels = {
  reply: 'replied',
  mention: 'mentioned you',
  like: 'liked your post',
  unlike: 'removed their like',
  repost: 'reposted your post',
  unrepost: 'undid their repost',
  follow: 'followed you',
  unfollow: 'unfollowed you',
};

async function inboxRequest(task, signal, countOnly) {
  const query = new URLSearchParams({ notifications: countOnly ? 'count' : '1' });
  if (task.cursor) query.set('notificationCursor', task.cursor);
  const response = await fetch('/api/community' + (task.action ? '' : '?' + query), {
    method: task.action ? 'POST' : 'GET',
    ...(task.action && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(task) }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(12_000)]),
    cache: 'no-store',
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !Number.isSafeInteger(data?.unread) || (!countOnly && !Array.isArray(data.notifications))) {
    throw new Error('Could not update community notifications.');
  }
  return data;
}

function mergeActivity(previous, result, task) {
  if (!previous.expanded && !task.cursor || task.reset || task.action && task.notification === null) return result;
  const older = previous.notifications.filter(item => !(task.action === 'dismiss-notification' && item.id === task.notification) &&
    !result.notifications.some(fresh => fresh.id === item.id))
    .map(item => task.action === 'read-notification' && item.id === task.notification ? { ...item, read: true } : item);
  return {
    ...result,
    notifications: task.cursor ? [...older, ...result.notifications] : [...result.notifications, ...older],
    nextCursor: task.cursor ? result.nextCursor : previous.nextCursor,
    expanded: true,
  };
}

export function useCommunityInbox(enabled, countOnly = false) {
  const [data, setData] = useState(empty);
  const [loaded, setLoaded] = useState(false);
  const [failedTask, setFailure] = useState(null);
  const [busy, setBusy] = useState(false);
  const active = useRef(null);
  const failure = useRef(null);
  const channel = useRef(null);

  const request = useCallback(async (task = {}) => {
    const interactive = Boolean(task.action || task.cursor || task.manual);
    if (!enabled || active.current?.interactive || (!interactive && active.current)) return false;
    if (!interactive && failure.current && !countOnly) return false;
    active.current?.controller.abort();
    const controller = new AbortController();
    active.current = { controller, interactive };
    if (interactive) setBusy(true);
    try {
      const result = await inboxRequest(task, controller.signal, countOnly);
      if (controller.signal.aborted) return false;
      setData(previous => countOnly ? result : mergeActivity(previous, result, task));
      setLoaded(true);
      failure.current = null;
      setFailure(null);
      if (!countOnly) window.dispatchEvent(new CustomEvent(unreadEvent, { detail: result.unread }));
      if (task.action) channel.current?.postMessage('refresh');
      return true;
    } catch {
      if (!controller.signal.aborted) {
        failure.current = task;
        setFailure(task);
      }
      return false;
    } finally {
      if (active.current?.controller === controller) {
        active.current = null;
        if (interactive) setBusy(false);
      }
    }
  }, [enabled, countOnly]);

  useEffect(() => {
    if (!enabled) {
      setData(empty);
      setLoaded(false);
      failure.current = null;
      setFailure(null);
      setBusy(false);
      return;
    }
    function refreshVisible() { if (document.visibilityState === 'visible') void request(); }
    function syncUnread(event) {
      active.current?.controller.abort();
      active.current = null;
      failure.current = null;
      setFailure(null);
      setData({ unread: event.detail });
    }
    if (typeof BroadcastChannel !== 'undefined') {
      channel.current = new BroadcastChannel('academy-community-activity');
      channel.current.onmessage = () => void request({ reset: true });
    }
    refreshVisible();
    const timer = window.setInterval(refreshVisible, countOnly ? 20_000 : 5000);
    document.addEventListener('visibilitychange', refreshVisible);
    window.addEventListener('focus', refreshVisible);
    if (countOnly) window.addEventListener(unreadEvent, syncUnread);
    return () => {
      active.current?.controller.abort();
      active.current = null;
      channel.current?.close();
      channel.current = null;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refreshVisible);
      window.removeEventListener('focus', refreshVisible);
      if (countOnly) window.removeEventListener(unreadEvent, syncUnread);
    };
  }, [enabled, request, countOnly]);

  return { ...data, loaded, failure: failedTask, busy, request };
}

export default function CommunityActivity({ openOnNavigate, noticeId }) {
  const dialog = useRef(null);
  const [opened, setOpened] = useState(false);
  const destinationNotice = noticeIdPattern.test(noticeId ?? '') ? noticeId : null;
  const inbox = useCommunityInbox(opened || Boolean(destinationNotice));
  const { request } = inbox;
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

  const perform = useCallback(async task => {
    const done = await request(task);
    if (done && destinationNotice && task.notification === destinationNotice) {
      const url = new URL(window.location.href);
      if (url.searchParams.get('notification') === destinationNotice) {
        url.searchParams.delete('notification');
        window.history.replaceState(null, '', url);
      }
    }
  }, [request, destinationNotice]);

  useEffect(() => {
    if (destinationNotice) void perform({ action: 'read-notification', notification: destinationNotice });
  }, [destinationNotice, perform]);

  const error = inbox.failure && <div className={styles.activityError}>
    <p role="alert">Could not update community notifications.</p>
    <button type="button" className={styles.secondary} disabled={inbox.busy}
      onClick={() => void perform({ ...inbox.failure, manual: true })}>Retry</button>
  </div>;

  return <>
    <button type="button" className={styles.secondary} onClick={show}>Activity</button>
    {!opened && destinationNotice && error}
    <dialog ref={dialog} className={`${styles.dialog} ${styles.activityDialog}`} aria-labelledby="community-activity-title" onClose={() => setOpened(false)}>
      <header className={styles.activityHeader}>
        <div>
          <h2 id="community-activity-title">Community activity</h2>
          <p>Replies, mentions, post reactions, and changes to your followers.</p>
        </div>
        <button type="button" className={styles.secondary} onClick={() => dialog.current.close()}>Close</button>
      </header>
      <div className={styles.activityToolbar}>
        <span className={styles.activityCount} aria-live="polite">{inbox.loaded ? inbox.unread + ' unread' : 'Activity inbox'}</span>
        <div className={styles.activityControls}>
          <button type="button" className={styles.secondary} disabled={inbox.busy} onClick={() => void request({ manual: true })}>Refresh</button>
          {inbox.unread > 0 && <button type="button" className={styles.secondary} disabled={inbox.busy}
            onClick={() => void perform({ action: 'read-notification', notification: null })}>Mark all as read</button>}
        </div>
      </div>
      <div className={styles.activityBody}>
        {error}
        {!inbox.loaded && !inbox.failure && <p className={styles.activityEmpty} role="status">Loading activity...</p>}
        {inbox.loaded && inbox.notifications.length === 0 && !inbox.failure && <p className={styles.activityEmpty}>No community activity yet.</p>}
        {gifs.failed?.size > 0 && <div className={styles.activityError}>
          <p>Some GIF previews are unavailable.</p>
          <button type="button" className={styles.secondary} onClick={gifs.retry}>Retry GIF previews</button>
        </div>}
        {inbox.notifications.length > 0 && <ul className={styles.activityList}>
          {inbox.notifications.map(item => {
            const topic = item.title ?? '@' + item.username;
            const href = '/dashboard/community?' + new URLSearchParams({
              ...(item.discussion ? { discussion: item.discussion } : { member: item.username }),
              ...(item.reply && { reply: item.reply }), ...(!item.read && { notification: item.id }) });
            const gif = item.attachment?.provider === 'giphy' ? item.attachment : null;
            const resolved = gif?.catalog ? gifs.byId?.get(gif.id) : null;
            const thumbnail = gif && (gif.catalog ? resolved?.still : giphySource(gif.id, true));
            const content = <>
              <CommunityAvatar name={item.author} src={avatarUrl(item.username, item.hasPhoto)}/>
              <div className={styles.activityText}>
                <span className={styles.activityAuthor}>
                  <strong>{item.author} {actionLabels[item.kind] || 'interacted with you'}</strong>
                  {!item.read && <span className={styles.srOnly}>Unread</span>}
                  {!item.read && <span className={styles.unreadDot} aria-hidden="true"/>}
                </span>
                <span className={styles.activityTopic}>{topic}</span>
                {(item.preview || item.unavailable || item.attachment) && <span className={styles.activityPreview}>{item.unavailable
                  ? (item.reply ? 'Reply unavailable.' : 'Discussion unavailable.')
                  : item.preview ? <MentionText text={item.preview} mentions={item.mentions}/> : (gif ? 'GIF reaction' : 'Attachment')}</span>}
                {thumbnail && <img className={styles.activityGif} src={thumbnail}
                  alt={(resolved?.title || gif.title) + ' GIF'} loading="lazy" referrerPolicy="no-referrer" />}
                <time dateTime={new Date(item.createdAt).toISOString()}>{clock.format(item.createdAt)}</time>
              </div>
            </>;
            return <li key={item.id} className={styles.activityItem} data-unread={!item.read || undefined}>
              {item.unavailable ? <div className={styles.activityEntry}>{content}</div>
                : <Link href={href} scroll={false} className={styles.activityEntry} onClick={event => {
                  if (!(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) dialog.current.close();
                }}>{content}</Link>}
              {(item.unavailable || !item.read) && <button type="button" className={styles.activityRowAction}
                disabled={inbox.busy} aria-label={`${item.unavailable ? 'Dismiss' : 'Mark as read'} — ${topic}`}
                onClick={() => void perform({ action: item.unavailable ? 'dismiss-notification' : 'read-notification', notification: item.id })}>
                {item.unavailable ? 'Dismiss' : 'Mark read'}
              </button>}
            </li>;
          })}
        </ul>}
        {inbox.nextCursor && <button type="button" className={`${styles.secondary} ${styles.activityMore}`}
          disabled={inbox.busy} onClick={() => void request({ cursor: inbox.nextCursor })}>Load older activity</button>}
      </div>
    </dialog>
  </>;
}
