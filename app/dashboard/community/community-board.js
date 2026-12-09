'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { PricingOrnaments } from '../../components/PricingBackdrop';
import CommunityProfileDialog, { avatarUrl, CommunityAvatar } from './community-profile';
import styles from './community.module.css';

const boardUrl = '/dashboard/community';
const categories = { questions: 'Questions', feedback: 'Feedback', collaboration: 'Collaboration', general: 'General' };
const initialFeed = { threads: [], nextCursor: null };
const date = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const threadUrl = id => boardUrl + '?discussion=' + encodeURIComponent(id);
const replyLabel = count => count === 1 ? '1 reply' : count + ' replies';

async function request(query, payload, signal) {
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

function submission(payload, previous) {
  const fingerprint = JSON.stringify(payload);
  if (fingerprint !== previous.current?.fingerprint) {
    previous.current = { fingerprint, requestId: crypto.randomUUID(), submittedAt: Date.now() };
  }
  const { requestId, submittedAt } = previous.current;
  return { ...payload, requestId, submittedAt };
}

function PostMeta({ author, username, hasPhoto, createdAt }) {
  return <div className={styles.meta}>
    <CommunityAvatar name={author} src={avatarUrl(username, hasPhoto)} />
    <span>{author}</span>
    {username && <span className={styles.handle}>@{username}</span>}
    <time dateTime={new Date(createdAt).toISOString()}>{date.format(createdAt)}</time>
  </div>;
}

function Thread({ thread, onChange, onRemove, profile, openProfile }) {
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const pending = useRef(false);
  const draft = useRef(null);
  const heading = useRef(null);

  useEffect(() => {
    heading.current.focus({ preventScroll: true });
    heading.current.scrollIntoView({ block: 'nearest' });
  }, [thread.id]);

  async function sendReply(event) {
    event.preventDefault();
    if (!reply.trim() || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const result = await request(null, submission({ action: 'reply', discussion: thread.id, body: reply.trim() }, draft));
      onChange(result.thread);
      setReply('');
      draft.current = null;
      setStatus('Reply posted.');
    } catch (cause) {
      setError(cause.message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  return <section className={styles.thread} aria-labelledby="discussion-title">
    <Link href={boardUrl} scroll={false} className={styles.back}>Back to discussions</Link>
    <article className={styles.original}>
      <div className={styles.rowTop}><PostMeta {...thread} /><span className={styles.topic}>{categories[thread.category]}</span></div>
      <h2 id="discussion-title" ref={heading} tabIndex={-1}>{thread.title}</h2>
      <p className={styles.postBody}>{thread.body}</p>
      {thread.canRemove && <button className={styles.removeLink} type="button" onClick={() => onRemove({ discussion: thread.id })}>Remove discussion</button>}
    </article>
    {profile ? <form className={styles.replyForm} onSubmit={sendReply}>
      <label htmlFor="community-reply">Your reply</label>
      <textarea id="community-reply" rows={4} maxLength={2000} value={reply} onChange={event => setReply(event.target.value)} required disabled={busy} />
      <div className={styles.replyActions}>
        {error && <p className={styles.error} role="alert">{error}</p>}
        {status && <p className={styles.notice} role="status">{status}</p>}
        <button className={styles.primary} type="submit" disabled={busy || !reply.trim()}>{busy ? 'Posting...' : 'Post reply'}</button>
      </div>
    </form> : <div className={styles.replyForm}>
      <button className={styles.secondary} type="button" onClick={openProfile} disabled={profile === undefined}>Set up profile to reply</button>
    </div>}
    <div className={styles.threadHeading}><h3>{replyLabel(thread.replyCount)}</h3></div>
    {thread.replies.length > 0 ? <ol className={styles.replies}>
      {thread.replies.map(item => <li key={item.id} className={styles.reply}>
        <PostMeta {...item} />
        <p className={styles.postBody}>{item.body}</p>
        {item.canRemove && <button className={styles.removeLink} type="button" onClick={() => onRemove({ discussion: thread.id, reply: item.id })}>Remove reply<span className={styles.srOnly}> by {item.author}</span></button>}
      </li>)}
    </ol> : <p className={styles.threadHint}>Be the first to reply.</p>}
  </section>;
}

export default function CommunityBoard({ initialTheme }) {
  const selected = useSearchParams().get('discussion');
  const router = useRouter();
  const [theme, setTheme] = useState(initialTheme);
  const [profile, setProfile] = useState();
  const [profileOpen, setProfileOpen] = useState(false);
  const [category, setCategory] = useState('');
  const [feed, setFeed] = useState(initialFeed);
  const [feedLoading, setFeedLoading] = useState(true);
  const [moreLoading, setMoreLoading] = useState(false);
  const [feedError, setFeedError] = useState('');
  const [revision, refreshFeed] = useState(0);
  const [discussion, setDiscussion] = useState(null);
  const [threadError, setThreadError] = useState('');
  const [threadRevision, refreshThread] = useState(0);
  const listAbort = useRef(null);
  const createDialog = useRef(null);
  const removeDialog = useRef(null);
  const actionPending = useRef(false);
  const createDraft = useRef(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [removal, setRemoval] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    request({ profile: '1' }, null, controller.signal).then(data => {
      if (controller.signal.aborted) return;
      setProfile(data.profile ?? null);
      if (data.profile === null) setProfileOpen(true);
    }).catch(() => {
      if (!controller.signal.aborted) setProfile(null);
    });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    listAbort.current = controller;
    setFeed(initialFeed);
    setFeedError('');
    setFeedLoading(true);
    setMoreLoading(false);
    request({ category }, null, controller.signal).then(data => {
      if (!controller.signal.aborted) setFeed(data);
    }).catch(error => {
      if (!controller.signal.aborted) setFeedError(error.message);
    }).finally(() => {
      if (!controller.signal.aborted) setFeedLoading(false);
    });
    return () => controller.abort();
  }, [category, revision]);

  useEffect(() => {
    setDiscussion(null);
    setThreadError('');
    if (!selected) return;
    const controller = new AbortController();
    request({ discussion: selected }, null, controller.signal).then(data => {
      if (!controller.signal.aborted) setDiscussion(data.thread);
    }).catch(error => {
      if (!controller.signal.aborted) setThreadError(error.message);
    });
    return () => controller.abort();
  }, [selected, threadRevision]);

  useEffect(() => {
    if (removal && !removeDialog.current.open) removeDialog.current.showModal();
  }, [removal]);

  async function loadMore() {
    const signal = listAbort.current.signal;
    setMoreLoading(true);
    setFeedError('');
    try {
      const data = await request({ category, cursor: feed.nextCursor }, null, signal);
      if (signal.aborted) return;
      setFeed(previous => {
        const known = new Set(previous.threads.map(thread => thread.id));
        return { threads: [...previous.threads, ...data.threads.filter(thread => !known.has(thread.id))], nextCursor: data.nextCursor };
      });
    } catch (error) {
      if (!signal.aborted) setFeedError(error.message);
    } finally {
      if (!signal.aborted) setMoreLoading(false);
    }
  }

  function updateDiscussion(thread) {
    setDiscussion(current => current?.id === thread.id ? thread : current);
    setFeed(current => ({
      ...current, threads: current.threads.map(item => item.id === thread.id ? { ...item, replyCount: thread.replyCount } : item),
    }));
  }

  async function runAction(action) {
    if (actionPending.current) return;
    actionPending.current = true;
    setActionBusy(true);
    setActionError('');
    try { await action(); }
    catch (error) { setActionError(error.message); }
    finally {
      actionPending.current = false;
      setActionBusy(false);
    }
  }

  function publish(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const post = { action: 'create', title: values.get('title').trim(), category: values.get('category'), body: values.get('body').trim() };
    if (!post.title || !post.body) {
      setActionError('Enter a title and a message.');
      return;
    }
    void runAction(async () => {
      const data = await request(null, submission(post, createDraft));
      form.reset();
      createDraft.current = null;
      createDialog.current.close();
      setCategory('');
      refreshFeed(value => value + 1);
      router.push(threadUrl(data.thread.id), { scroll: false });
    });
  }

  function removePost() {
    if (!removal) return;
    void runAction(async () => {
      const data = await request(null, { action: 'remove', ...removal });
      removeDialog.current.close();
      if (data.thread) updateDiscussion(data.thread);
      else {
        setFeed(current => ({ ...current, threads: current.threads.filter(thread => thread.id !== removal.discussion) }));
        router.replace(boardUrl, { scroll: false });
      }
    });
  }

  const preventCloseWhileSending = event => { if (actionPending.current) event.preventDefault(); };
  function toggleTheme() {
    const nextTheme = theme === 'dark' ? 'light' : 'dark';
    document.cookie = `academy-community-theme=${nextTheme}; Path=${boardUrl}; Max-Age=31536000; SameSite=Lax${location.protocol === 'https:' ? '; Secure' : ''}`;
    setTheme(nextTheme);
  }

  return <main className={styles.page} data-theme={theme}>
    <header className={styles.hero}>
      <PricingOrnaments />
      <div className={styles.heroCopy}>
        <p className={styles.membership}>Academy members only</p>
        <h1>Developer Community</h1>
        <p>Get help with a build, swap feedback, or find people to work with.</p>
        {profile && <p className={styles.profileIdentity}>
          <CommunityAvatar name={profile.displayName} src={avatarUrl(profile.username, profile.hasPhoto)} />
          <strong>{profile.displayName}</strong><span className={styles.handle}>@{profile.username}</span>
        </p>}
      </div>
      <div className={styles.heroActions}>
        <button type="button" className={`${styles.secondary} ${styles.themeSwitch}`} role="switch" aria-checked={theme === 'dark'} onClick={toggleTheme}>
          <span className={styles.switchTrack} aria-hidden="true" />
          Dark mode
        </button>
        <button type="button" className={styles.primary} disabled={profile === undefined} onClick={() => {
          if (!profile) return setProfileOpen(true);
          setActionError('');
          createDialog.current.showModal();
        }}>{profile ? 'Start a discussion' : 'Set up profile'}</button>
      </div>
    </header>
    <div className={styles.board}>
      <aside className={styles.filters} aria-label="Discussion categories">
        <h2>Categories</h2>
        {[['', 'All discussions'], ...Object.entries(categories)].map(([value, title]) =>
          <button type="button" key={value} aria-pressed={category === value} onClick={() => {
            setCategory(value);
            if (selected) router.push(boardUrl, { scroll: false });
          }}>{title}</button>
        )}
      </aside>
      {selected ? discussion?.id === selected ? (
        <Thread key={discussion.id} thread={discussion} profile={profile} openProfile={() => setProfileOpen(true)} onChange={updateDiscussion} onRemove={target => {
          setActionError('');
          setRemoval(target);
        }} />
      ) : <section className={styles.empty}>
        <Link href={boardUrl} className={styles.back}>Back to discussions</Link>
        {threadError ? <><p role="alert">{threadError}</p><button className={styles.secondary} onClick={() => refreshThread(value => value + 1)}>Retry</button></> : <p role="status">Loading discussion...</p>}
      </section> : <section className={styles.feed} aria-labelledby="feed-heading">
        <div className={styles.feedHeading}><h2 id="feed-heading">{category ? categories[category] : 'Recent discussions'}</h2></div>
        {feedLoading && <p className={styles.empty} role="status">Loading discussions...</p>}
        {feedError && <div className={styles.empty}>
          <p role="alert">{feedError}</p>
          <button className={styles.secondary} type="button" onClick={() => refreshFeed(value => value + 1)}>Retry</button>
        </div>}
        {!feedLoading && !feedError && feed.threads.length === 0 && <div className={styles.empty}>
          <h3>{feed.nextCursor ? 'No discussions in these results' : 'No discussions yet'}</h3>
          <p>{feed.nextCursor ? 'Load older discussions to see more results.' : 'Start a discussion to ask a question or share what you are building.'}</p>
        </div>}
        {feed.threads.length > 0 && <ul className={styles.threads}>
          {feed.threads.map(thread => <li key={thread.id} className={styles.row}>
            <article>
              <div className={styles.rowTop}><PostMeta {...thread} /><span className={styles.topic}>{categories[thread.category]}</span></div>
              <h3><Link href={threadUrl(thread.id)} scroll={false}>{thread.title}</Link></h3>
              <p className={styles.preview}>{thread.preview}</p>
              <div className={styles.postActions}>
                <Link href={threadUrl(thread.id)} scroll={false} className={styles.replyLink} aria-label={replyLabel(thread.replyCount) + ' on ' + thread.title}>
                  <span className={styles.replyIcon} aria-hidden="true" />{replyLabel(thread.replyCount)}
                </Link>
              </div>
            </article>
          </li>)}
        </ul>}
        {feed.nextCursor && <button type="button" className={styles.secondary} disabled={moreLoading} onClick={loadMore}>{moreLoading ? 'Loading...' : 'Load older discussions'}</button>}
      </section>}
      <aside className={styles.guide} aria-labelledby="community-guide-heading">
        <h2 id="community-guide-heading">Posting tips</h2>
        <ul>
          <li>Give your post a specific title.</li>
          <li>Share what you tried and where you got stuck.</li>
          <li>Say what kind of feedback would help.</li>
        </ul>
      </aside>
    </div>

    {profileOpen && <CommunityProfileDialog onDismiss={() => setProfileOpen(false)} onSave={async values => {
      const data = await request(null, { action: 'create-profile', ...values });
      if (!data.profile) throw new Error('Your profile could not be saved. Try again.');
      setProfile(data.profile);
    }} />}

    <dialog ref={createDialog} className={styles.dialog} aria-labelledby="community-create-title"
      aria-describedby="community-create-privacy" onCancel={preventCloseWhileSending}>
      <h2 id="community-create-title">Start a discussion</h2>
      <p id="community-create-privacy">Only Academy members can read your discussion and replies.</p>
      <form className={styles.createForm} onSubmit={publish}>
        <label htmlFor="community-title">Title</label>
        <input id="community-title" name="title" maxLength={120} required autoFocus disabled={actionBusy} />
        <label htmlFor="community-category">Category</label>
        <select id="community-category" name="category" disabled={actionBusy}>
          {Object.entries(categories).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
        <label htmlFor="community-body">Discussion</label>
        <textarea id="community-body" rows={6} name="body" maxLength={3000} required disabled={actionBusy} />
        {actionError && <p className={styles.error} role="alert">{actionError}</p>}
        <div className={styles.dialogActions}>
          <button type="button" className={styles.secondary} disabled={actionBusy} onClick={() => createDialog.current.close()}>Cancel</button>
          <button type="submit" className={styles.primary} disabled={actionBusy}>{actionBusy ? 'Posting...' : 'Post discussion'}</button>
        </div>
      </form>
    </dialog>

    <dialog ref={removeDialog} className={styles.dialog} aria-labelledby="community-remove-title" onCancel={preventCloseWhileSending} onClose={() => setRemoval(null)}>
      <h2 id="community-remove-title">{removal?.reply ? 'Remove this reply?' : 'Remove this discussion?'}</h2>
      <p>{removal?.reply ? 'Members will no longer see this reply.' : 'Members will no longer see this discussion or its replies.'}</p>
      {actionError && <p className={styles.error} role="alert">{actionError}</p>}
      <div className={styles.dialogActions}>
        <button type="button" className={styles.secondary} disabled={actionBusy} onClick={() => removeDialog.current.close()} autoFocus>Cancel</button>
        <button type="button" className={styles.danger} disabled={actionBusy} onClick={removePost}>{actionBusy ? 'Removing...' : 'Remove'}</button>
      </div>
    </dialog>
  </main>;
}
