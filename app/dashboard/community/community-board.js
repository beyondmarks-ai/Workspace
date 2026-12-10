'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PricingOrnaments } from '../../components/PricingBackdrop';
import CommunityProfileDialog, { avatarUrl, CommunityAvatar } from './community-profile';
import CommunityAttachment, { attachmentTypes, publishAttachment } from './community-attachment';
import CommunityActivity from './community-inbox';
import ComposerTools, { SelectedGif } from './community-composer-tools';
import { GiphyContext, useGiphyAttachments } from './community-giphy';
import { MemberBadge, MemberProfile, MemberHandle, MentionInput, MentionText } from './community-member';
import { request } from './community-request';
import styles from './community.module.css';

const boardUrl = '/dashboard/community';
const initialFeed = { threads: [], nextCursor: null };
const feedResetAt = Date.parse('2026-12-10T16:18:20Z');
const date = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const previewSegments = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter() : null;
const threadUrl = id => boardUrl + '?discussion=' + encodeURIComponent(id);
const replyLabel = count => count === 1 ? '1 reply' : count + ' replies';

function isVisiblePost(thread) {
  if (thread.badge !== 'admin' && !(thread.createdAt >= feedResetAt)) return false;
  // Workshop prefixes repost IDs with an inverted publication timestamp.
  return !thread.feedId || 9_999_999_999_999 - Number(thread.feedId.slice(0, 13)) >= feedResetAt;
}

async function loadFeedPage(signal, cursor) {
  do {
    const page = await request(cursor ? { cursor } : {}, null, signal);
    const threads = page.threads.filter(isVisiblePost);
    if (threads.length || !page.nextCursor) return { threads, nextCursor: page.nextCursor };
    cursor = page.nextCursor;
  } while (true);
}

function submission(payload, previous) {
  const fingerprint = JSON.stringify(payload);
  if (fingerprint !== previous.current?.fingerprint) {
    previous.current = { fingerprint, requestId: crypto.randomUUID(), submittedAt: Date.now() };
  }
  const { requestId, submittedAt } = previous.current;
  return { ...payload, requestId, submittedAt };
}

function PostMeta({ author, username, hasPhoto, badge, createdAt, openMember }) {
  return <div className={styles.meta}>
    <CommunityAvatar name={author} src={avatarUrl(username, hasPhoto)} />
    <span>{author}</span>
    {username && <MemberHandle username={username} onOpen={openMember}/>}
    <MemberBadge badge={badge}/>
    <time dateTime={new Date(createdAt).toISOString()}>{date.format(createdAt)}</time>
  </div>;
}

function DiscussionExcerpt({ thread, openMember }) {
  const measure = useRef(null);
  const [fitted, setFitted] = useState(null);
  const [expanded, setExpanded] = useState(false);
  const [body, setBody] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const hasMore = thread.hasMore ?? thread.preview.length >= 180;
  const clipped = hasMore || fitted !== null;
  const id = 'community-preview-' + (thread.feedId || thread.id);

  useLayoutEffect(() => {
    const probe = measure.current;
    if (!probe || expanded) return;
    const [text, action] = probe.children;
    const characters = previewSegments
      ? Array.from(previewSegments.segment(thread.preview), part => part.segment)
      : Array.from(thread.preview);
    let active = true;
    function fitPreview() {
      if (!active) return;
      const height = 2 * parseFloat(getComputedStyle(probe).lineHeight) + 1;
      function fits(count, more) {
        text.textContent = characters.slice(0, count).join('').trimEnd() + (more ? '… ' : '');
        action.hidden = !more;
        return probe.offsetHeight <= height;
      }
      if (fits(characters.length, hasMore)) { setFitted(null); return; }
      let start = 0;
      let end = characters.length;
      while (start < end) {
        const middle = Math.ceil((start + end) / 2);
        if (fits(middle, true)) start = middle;
        else end = middle - 1;
      }
      const prefix = characters.slice(0, start).join('');
      const partial = characters[start]?.trim() && prefix.match(/\s+\S+$/u);
      setFitted(partial ? prefix.slice(0, partial.index) : prefix.trimEnd());
    }
    const observer = new ResizeObserver(fitPreview);
    observer.observe(probe.parentElement);
    document.fonts?.ready.then(fitPreview);
    fitPreview();
    return () => { active = false; observer.disconnect(); };
  }, [thread.preview, expanded, hasMore]);

  async function toggle() {
    if (expanded) { setExpanded(false); return; }
    if (body !== null) { setExpanded(true); return; }
    setError('');
    setBusy(true);
    try {
      const data = await request({ discussion: thread.id });
      setBody(data.thread.body);
      setExpanded(true);
    } catch (cause) { setError(cause.message); }
    finally { setBusy(false); }
  }

  if (!thread.preview) return null;
  return <div className={styles.excerpt}>
    <p className={expanded ? styles.postBody : styles.preview}>
      <span id={id}><MentionText text={expanded ? body : (fitted ?? thread.preview)} mentions={thread.mentions} onOpen={openMember}/>{!expanded && clipped ? '…' : ''}</span>
      {(expanded || clipped) && <>{' '}<button type="button" className={styles.readToggle} aria-expanded={expanded}
        aria-controls={id} disabled={busy} onClick={() => void toggle()}>{busy ? 'Loading...' : expanded ? 'Read less' : 'Read more'}</button></>}
    </p>
    {!expanded && <p ref={measure} aria-hidden="true" className={`${styles.preview} ${styles.previewMeasure}`}><span /><span className={styles.readToggle}>Read more</span></p>}
    {error && <p className={styles.error} role="alert">{error}</p>}
  </div>;
}

function FollowAuthor({ thread, profile, followState, onFollow }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const following = followState?.following ?? thread.following;
  if (!profile || !thread.username || profile.username === thread.username) return null;

  async function toggle() {
    setPending(true);
    setError('');
    try { await onFollow(thread.username, !following); }
    catch (cause) { setError(cause.message); }
    finally { setPending(false); }
  }

  return <>
    <button type="button" className={`${styles.feedAction} ${styles.feedFollow}`} disabled={pending}
      aria-label={`${following ? 'Unfollow' : 'Follow'} @${thread.username}`}
      onClick={() => void toggle()}>{following ? 'Unfollow' : 'Follow'}</button>
    {error && <p role="alert" className={styles.feedError}>{error}</p>}
  </>;
}

function PostActions({ thread, profile, onReaction, showReply }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function perform(action) {
    setPending(true);
    setError('');
    try { await action(); }
    catch (cause) { setError(cause.message); }
    finally { setPending(false); }
  }

  return <div className={styles.postActions}>
    <button type="button" className={styles.feedAction} disabled={!profile || pending} aria-pressed={Boolean(thread.liked)}
      onClick={() => void perform(() => onReaction(thread, 'set-like', !thread.liked))}>
      <span aria-hidden="true">{thread.liked ? '♥' : '♡'}</span> Like <span>{thread.likeCount ?? 0}</span>
    </button>
    <button type="button" className={styles.feedAction} disabled={!profile || pending} aria-pressed={Boolean(thread.reposted)}
      title={thread.reposted ? 'Undo repost' : 'Repost to the feed'}
      onClick={() => void perform(() => onReaction(thread, 'set-repost', !thread.reposted))}>
      <span aria-hidden="true">↻</span> Repost <span>{thread.repostCount ?? 0}</span>
    </button>
    {showReply && <Link href={threadUrl(thread.id)} scroll={false} className={styles.replyLink} aria-label={replyLabel(thread.replyCount) + ' on ' + thread.title}>
      <span className={styles.replyIcon} aria-hidden="true" />{replyLabel(thread.replyCount)}
    </Link>}
    {error && <p role="alert" className={styles.feedError}>{error}</p>}
  </div>;
}

function Thread({ thread, onChange, onRemove, profile, openProfile, openMember, focusReply, followState, onFollow, onReaction }) {
  const [reply, setReply] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [gif, setGif] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const pending = useRef(false);
  const draft = useRef(null);
  const heading = useRef(null);
  const replyInput = useRef(null);
  const target = thread.replies.find(item => item.id === replyTo);

  useEffect(() => {
    const anchor = focusReply && document.getElementById('community-reply-' + focusReply);
    const element = anchor || heading.current;
    element.focus({ preventScroll: true });
    element.scrollIntoView({ block: anchor ? 'center' : 'nearest' });
  }, [thread.id, focusReply]);

  function answer(item) {
    if (!profile) { openProfile(); return; }
    setReplyTo(item.id);
    replyInput.current.focus({ preventScroll: true });
    replyInput.current.scrollIntoView({ block: 'center' });
  }

  async function sendReply(event) {
    event.preventDefault();
    if ((!reply.trim() && !gif) || pending.current) return;
    pending.current = true;
    setBusy(true);
    setError('');
    setStatus('');
    try {
      const result = await request(null, submission({
        action: 'reply', discussion: thread.id, body: reply.trim(), ...(target && { replyTo: target.id }), ...(gif && { gifId: gif.id }),
      }, draft));
      onChange(result.thread);
      setReply('');
      setGif(null);
      setReplyTo(null);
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
    <Link href={boardUrl} scroll={false} className={styles.back}>Back to feed</Link>
    <article className={styles.original} data-admin-post={thread.badge === 'admin' || undefined}>
      <div className={styles.rowTop}>
        <PostMeta {...thread} openMember={openMember}/>
        <FollowAuthor thread={thread} profile={profile} followState={followState} onFollow={onFollow}/>
      </div>
      <h2 id="discussion-title" ref={heading} tabIndex={-1}><MentionText text={thread.title} mentions={thread.mentions} onOpen={openMember}/></h2>
      {thread.body && <p className={styles.postBody}><MentionText text={thread.body} mentions={thread.mentions} onOpen={openMember}/></p>}
      <CommunityAttachment thread={thread} />
      <PostActions thread={thread} profile={profile} onReaction={onReaction}/>
      {thread.canRemove && <button className={styles.removeLink} type="button" onClick={() => onRemove({ discussion: thread.id })}>Remove discussion</button>}
    </article>
    {profile ? <form className={styles.replyForm} onSubmit={sendReply}>
      <div className={styles.replyLabel}>
        <label htmlFor="community-reply">{target ? 'Reply to ' + target.author : 'Your reply'}</label>
        {target && <button type="button" className={styles.replyTargetCancel} onClick={() => setReplyTo(null)}>Cancel</button>}
      </div>
      <div className={styles.editor}>
        <MentionInput input={replyInput} id="community-reply" rows={2} maxLength={2000} value={reply} onChange={setReply} required={!gif} disabled={busy} />
        <SelectedGif gif={gif} remove={() => setGif(null)} disabled={busy} />
        <div className={styles.editorFooter}>
          <ComposerTools input={replyInput} onText={setReply} onGif={setGif} disabled={busy} />
          <button className={styles.primary} type="submit" disabled={busy || (!reply.trim() && !gif)}>{busy ? 'Posting...' : 'Post reply'}</button>
        </div>
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      {status && <p className={styles.notice} role="status">{status}</p>}
    </form> : <div className={styles.replyForm}>
      <button className={styles.secondary} type="button" onClick={openProfile} disabled={profile === undefined}>Set up profile to reply</button>
    </div>}
    <div className={styles.threadHeading}><h3>{replyLabel(thread.replyCount)}</h3></div>
    {thread.replies.length > 0 ? <ol className={styles.replies}>
      {thread.replies.map(item => <li key={item.id} id={'community-reply-' + item.id} tabIndex={-1} className={styles.reply}>
        <PostMeta {...item} openMember={openMember}/>
        {item.replyTo && <p className={styles.replyContext}>Reply to {thread.replies.find(parent => parent.id === item.replyTo)?.author || 'an earlier comment'}</p>}
        {item.body && <p className={styles.postBody}><MentionText text={item.body} mentions={item.mentions} onOpen={openMember}/></p>}
        <CommunityAttachment thread={item} />
        <div className={styles.commentActions}>
          <button type="button" className={styles.replyTargetCancel} aria-label={'Reply to ' + item.author} disabled={busy || profile === undefined} onClick={() => answer(item)}>Reply</button>
          {item.canRemove && <button className={styles.removeLink} type="button" onClick={() => onRemove({ discussion: thread.id, reply: item.id })}>Remove reply<span className={styles.srOnly}> by {item.author}</span></button>}
        </div>
      </li>)}
    </ol> : <p className={styles.threadHint}>Be the first to reply.</p>}
  </section>;
}

export default function CommunityBoard({ initialTheme }) {
  const query = useSearchParams();
  const selected = query.get('discussion');
  const focusReply = query.get('reply');
  const router = useRouter();
  const [theme, setTheme] = useState(initialTheme);
  const [profile, setProfile] = useState();
  const [profileOpen, setProfileOpen] = useState(false);
  const [memberName, setMemberName] = useState(null);
  const profileSection = useRef(null);
  const profileOpener = useRef(null);
  const [followStates, setFollowStates] = useState({});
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
  const attachmentInput = useRef(null);
  const discussionInput = useRef(null);
  const titleInput = useRef(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const removeDialog = useRef(null);
  const actionPending = useRef(false);
  const createDraft = useRef(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [attachment, setAttachment] = useState(null);
  const [gif, setGif] = useState(null);
  const [removal, setRemoval] = useState(null);
  const [giphy, setGiphy] = useState(null);
  const shownUsername = memberName || profile?.username;
  const showingOtherMember = Boolean(memberName && memberName !== profile?.username);
  const giphyPosts = selected ? [discussion, ...(discussion?.replies || [])] : feed.threads;
  const giphyAttachments = useGiphyAttachments(giphy?.giphyKey, giphyPosts.map(item => item?.attachment));

  useEffect(() => {
    const controller = new AbortController();
    request({ gifs: '1' }, null, AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)])).then(data => {
      if (!controller.signal.aborted) setGiphy(data);
    }).catch(() => {
      if (!controller.signal.aborted) setGiphy({ gifs: [], failed: true });
    });
    return () => controller.abort();
  }, []);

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
    loadFeedPage(controller.signal).then(data => {
      if (!controller.signal.aborted) setFeed(data);
    }).catch(error => {
      if (!controller.signal.aborted) setFeedError(error.message);
    }).finally(() => {
      if (!controller.signal.aborted) setFeedLoading(false);
    });
    return () => controller.abort();
  }, [revision]);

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
  }, [selected, focusReply, threadRevision]);

  useEffect(() => {
    if (removal && !removeDialog.current.open) removeDialog.current.showModal();
  }, [removal]);

  async function loadMore() {
    const signal = listAbort.current.signal;
    setMoreLoading(true);
    setFeedError('');
    try {
      const data = await loadFeedPage(signal, feed.nextCursor);
      if (signal.aborted) return;
      setFeed(previous => {
        const known = new Set(previous.threads.map(thread => thread.feedId || thread.id));
        return { threads: [...previous.threads, ...data.threads.filter(thread => !known.has(thread.feedId || thread.id))], nextCursor: data.nextCursor };
      });
    } catch (error) {
      if (!signal.aborted) setFeedError(error.message);
    } finally {
      if (!signal.aborted) setMoreLoading(false);
    }
  }

  function updateDiscussion(thread) {
    setDiscussion(current => current?.id === thread.id ? { ...current, ...thread } : current);
    setFeed(current => ({
      ...current, threads: current.threads.map(item => item.id === thread.id ? { ...item, replyCount: thread.replyCount } : item),
    }));
  }

  async function changeFollow(username, follow) {
    const stats = await request(null, { action: 'set-follow', username, follow });
    setFollowStates(current => ({ ...current, [username]: stats }));
    return stats;
  }

  async function reactToPost(thread, action, active) {
    const { thread: updated } = await request(null, { discussion: thread.id, action, active });
    const fields = action === 'set-like'
      ? { liked: updated.liked, likeCount: updated.likeCount }
      : { reposted: updated.reposted, repostCount: updated.repostCount, repostEntryId: updated.repostEntryId };
    setDiscussion(current => current?.id === thread.id ? { ...current, ...fields } : current);
    setFeed(current => {
      const threads = current.threads.filter(item => action !== 'set-repost' || active || !item.feedId ||
        item.feedId !== thread.repostEntryId).map(item => item.id === thread.id ? { ...item, ...fields } : item);
      if (action === 'set-repost' && active && updated.repostEntryId && !threads.some(item => item.feedId === updated.repostEntryId)) {
        const entry = { ...thread, ...fields, feedId: updated.repostEntryId, repostedBy: profile.displayName };
        if (isVisiblePost(entry)) return { ...current, threads: [entry, ...threads] };
      }
      return { ...current, threads };
    });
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
    const post = {
      action: attachment ? 'prepare-attachment' : 'create', title: values.get('title').trim(),
      category: 'general', body: values.get('body').trim(), ...(gif && { gifId: gif.id }),
    };
    if (!post.title || (!post.body && !attachment && !gif)) {
      setActionError('Enter a title and write a discussion or attach a file.');
      return;
    }
    void runAction(async () => {
      const payload = attachment ? { ...post, type: attachment.type, size: attachment.size } : post;
      const prepared = await request(null, submission(payload, createDraft));
      const data = attachment ? await publishAttachment(prepared, attachment) : prepared;
      form.reset();
      setDraftTitle('');
      setDraftBody('');
      setAttachment(null);
      setGif(null);
      createDraft.current = null;
      createDialog.current.close();
      refreshFeed(value => value + 1);
      router.push(threadUrl(data.thread.id), { scroll: false });
    });
  }

  function chooseAttachment(event) {
    const input = event.currentTarget;
    const file = input.files[0];
    createDraft.current = null;
    setActionError('');
    const limit = file?.type.startsWith('image/') ? 10 : 50;
    if (file && (!attachmentTypes.split(',').includes(file.type) || !file.size || file.size > limit * 1024 * 1024)) {
      setActionError('Choose a JPG, PNG, GIF or WebP image up to 10 MB, or an MP4 or WebM video up to 50 MB.');
      input.value = '';
      setAttachment(null);
      return;
    }
    if (file) setGif(null);
    setAttachment(file || null);
  }

  function clearAttachment() {
    attachmentInput.current.value = '';
    setAttachment(null);
    createDraft.current = null;
    setActionError('');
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

  function revealMember() {
    profileSection.current?.focus({ preventScroll: true });
    profileSection.current?.scrollIntoView({ block: 'nearest' });
  }

  const profileDestination = query.get('member');
  useEffect(() => {
    if (!/^[a-z0-9_]{3,24}$/.test(profileDestination ?? '')) return;
    setMemberName(profileDestination);
    const url = new URL(window.location.href);
    url.searchParams.delete('member');
    window.history.replaceState(null, '', url);
  }, [profileDestination]);

  useLayoutEffect(() => {
    if (memberName) revealMember();
  }, [memberName]);

  function openMember(username, trigger) {
    profileOpener.current = trigger;
    if (memberName === username) revealMember();
    else setMemberName(username);
  }

  function resetMember() {
    setMemberName(null);
    if (profile?.username) revealMember();
    else profileOpener.current?.focus();
  }

  return <GiphyContext.Provider value={{ settings: giphy, attachments: giphyAttachments }}><main className={styles.page} data-theme={theme}>
    <header className={styles.hero}>
      <PricingOrnaments />
      <div className={styles.heroCopy}>
        <p className={styles.membership}>Academy members only</p>
        <h1>Developer Community</h1>
        <p>Get help with a build, swap feedback, or find people to work with.</p>
      </div>
      <div className={styles.heroActions}>
        <CommunityActivity openOnNavigate={query.get('activity') === '1'} noticeId={query.get('notification')} />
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
      {shownUsername && <section ref={profileSection} className={styles.heroProfile} aria-label="Community profile" tabIndex={-1}>
        <MemberProfile key={shownUsername} username={shownUsername} initialProfile={showingOtherMember ? null : profile}
          followState={followStates[shownUsername]} onFollow={changeFollow}
          returnLabel={showingOtherMember ? (profile ? 'My profile' : 'Close profile') : null} onReturn={resetMember}/>
      </section>}
    </header>
    <div className={styles.board}>
      {selected ? discussion?.id === selected ? (
        <Thread key={discussion.id} thread={discussion} focusReply={focusReply} profile={profile}
          followState={followStates[discussion.username]} onFollow={changeFollow} onReaction={reactToPost}
          openProfile={() => setProfileOpen(true)} openMember={openMember} onChange={updateDiscussion} onRemove={target => {
          setActionError('');
          setRemoval(target);
        }} />
      ) : <section className={styles.empty}>
        <Link href={boardUrl} className={styles.back}>Back to feed</Link>
        {threadError ? <><p role="alert">{threadError}</p><button className={styles.secondary} onClick={() => refreshThread(value => value + 1)}>Retry</button></> : <p role="status">Loading discussion...</p>}
      </section> : <section className={styles.feed} aria-labelledby="feed-heading">
        <div className={styles.feedHeading}><h2 id="feed-heading">Feed</h2></div>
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
          {feed.threads.map(thread => <li key={thread.feedId || thread.id} className={styles.row}
            data-admin-post={thread.badge === 'admin' && !thread.feedId || undefined}>
            <article>
              {thread.repostedBy && <p className={styles.repostLabel}>{thread.repostedBy} reposted</p>}
              <div className={styles.rowTop}>
                <PostMeta {...thread} openMember={openMember}/>
                <FollowAuthor thread={thread} profile={profile} followState={followStates[thread.username]} onFollow={changeFollow}/>
              </div>
              <h3><Link href={threadUrl(thread.id)} scroll={false}><MentionText text={thread.title} mentions={thread.mentions}/></Link></h3>
              <DiscussionExcerpt thread={thread} openMember={openMember}/>
              <CommunityAttachment thread={thread} />
              <PostActions thread={thread} profile={profile} onReaction={reactToPost} showReply />
            </article>
          </li>)}
        </ul>}
        {feed.nextCursor && <button type="button" className={styles.secondary} disabled={moreLoading} onClick={loadMore}>{moreLoading ? 'Loading...' : 'Load older discussions'}</button>}
      </section>}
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
        <MentionInput as="input" input={titleInput} id="community-title" name="title" maxLength={120} value={draftTitle} onChange={setDraftTitle} required autoFocus disabled={actionBusy} />
        <label htmlFor="community-body">Discussion</label>
        <div className={styles.editor}>
          <MentionInput input={discussionInput} id="community-body" rows={4} name="body" maxLength={3000} value={draftBody} onChange={setDraftBody} required={!attachment && !gif} disabled={actionBusy} />
          <SelectedGif gif={gif} remove={() => setGif(null)} disabled={actionBusy} />
          <div className={styles.editorFooter}>
            <ComposerTools input={discussionInput} onText={setDraftBody} disabled={actionBusy} onGif={item => { clearAttachment(); setGif(item); }} />
          </div>
        </div>
        <div className={styles.uploadField}>
          <div className={styles.uploadLabel}>
            <label htmlFor="community-attachment">Add image or video</label>
            {attachment && <button type="button" className={styles.replyTargetCancel} onClick={clearAttachment} disabled={actionBusy}>Remove attachment</button>}
          </div>
          <input ref={attachmentInput} id="community-attachment" type="file" accept={attachmentTypes} aria-describedby="community-upload-hint"
            onChange={chooseAttachment} disabled={actionBusy} />
          <p id="community-upload-hint">JPG, PNG, GIF or WebP up to 10 MB. MP4 or WebM up to 50 MB.</p>
        </div>
        {actionError && <p className={styles.error} role="alert">{actionError}</p>}
        <div className={styles.dialogActions}>
          <button type="button" className={styles.secondary} disabled={actionBusy} onClick={() => createDialog.current.close()}>Cancel</button>
          <button type="submit" className={styles.primary} disabled={actionBusy}>{actionBusy ? (attachment ? 'Uploading...' : 'Posting...') : 'Post discussion'}</button>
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
  </main></GiphyContext.Provider>;
}
