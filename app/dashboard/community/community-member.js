'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { avatarUrl, CommunityAvatar } from './community-profile';
import { request } from './community-request';
import styles from './community.module.css';

const mentionPattern = /(^|[^\p{L}\p{N}_@./-])@([a-z0-9_]{3,24})(?![\p{L}\p{N}_@]|\.[a-z0-9])/giu;
const mentionAtCaret = /(^|[^\p{L}\p{N}_@./-])@([a-z0-9_]{0,24})$/iu;

export function MemberHandle({ username, onOpen, mention = false }) {
  return <button className={styles.memberLink} data-mention={mention || undefined} type="button" onClick={() => onOpen(username)}>@{username}</button>;
}

function renderMentions(text, mentions, render) {
  if (!mentions?.length) return text;
  const nodes = [];
  let last = 0;
  for (const match of text.matchAll(mentionPattern)) {
    const username = match[2].toLowerCase();
    if (!mentions.includes(username)) continue;
    const start = match.index + match[1].length;
    nodes.push(text.slice(last, start), render(username, start, '@' + match[2]));
    last = start + match[2].length + 1;
  }
  return nodes.length ? [...nodes, text.slice(last)] : text;
}

export function MentionText({ text, mentions, onOpen }) {
  return renderMentions(text, mentions, (username, start, label) => onOpen
    ? <MemberHandle key={start} username={username} onOpen={onOpen} mention/>
    : <span key={start} className={styles.suggestionHandle}>{label}</span>);
}

export function MentionInput({ input, as: Field = 'textarea', value, onChange, ...props }) {
  const options = useRef(null);
  const mirror = useRef(null);
  const id = useId();
  const [token, setToken] = useState(null);
  const [results, setResults] = useState(null);
  const [chosen, setChosen] = useState([]);
  const query = token?.query;
  const result = query !== undefined && results?.query === query ? results : null;
  const matches = result?.members ?? [];
  const painted = renderMentions(value, chosen, (_, start, text) => <mark key={start}>{text}</mark>);
  const highlighted = Array.isArray(painted);

  useEffect(() => {
    if (query === undefined) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      request({ mention: query }, null, AbortSignal.any([controller.signal, AbortSignal.timeout(8000)])).then(data => {
        if (!controller.signal.aborted) setResults({ query, members: data.members ?? [] });
      }).catch(() => {
        if (!controller.signal.aborted) setResults({ query, failed: true });
      });
    }, query ? 170 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);

  function syncMirror() {
    const field = input.current;
    if (!mirror.current || !field) return;
    const border = getComputedStyle(field);
    const edge = parseFloat(border.borderLeftWidth) + parseFloat(border.borderRightWidth);
    mirror.current.style.width = field.clientWidth + edge + 'px';
    mirror.current.scrollTop = field.scrollTop;
    mirror.current.scrollLeft = field.scrollLeft;
  }

  useLayoutEffect(() => {
    if (!highlighted) return;
    syncMirror();
    const observer = new ResizeObserver(syncMirror);
    observer.observe(input.current);
    return () => observer.disconnect();
  }, [value, highlighted, input]);

  function update(field) {
    const end = field.selectionStart;
    const match = field.selectionEnd === end && field.value.slice(0, end).match(mentionAtCaret);
    setToken(match ? { query: match[2].toLowerCase(), start: end - match[2].length - 1, end } : null);
  }

  function choose(username) {
    const field = input.current;
    const end = token.end + field.value.slice(token.end).match(/^[a-z0-9_]*/i)[0].length;
    const replacement = '@' + username + ' ';
    if (field.maxLength >= 0 && field.value.length - (end - token.start) + replacement.length > field.maxLength) {
      field.focus();
      return;
    }
    field.focus({ preventScroll: true });
    field.setRangeText(replacement, token.start, end, 'end');
    setChosen(names => names.includes(username) ? names : [...names, username]);
    onChange(field.value);
    setToken(null);
  }

  return <div onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setToken(null);
  }}>
    <div className={styles.mentionField} data-highlighted={highlighted || undefined}>
    <Field {...props} ref={input} value={value}
      aria-controls={matches.length ? id : undefined}
      onChange={event => { onChange(event.target.value); update(event.target); }}
      onClick={event => update(event.target)}
      onScroll={syncMirror}
      onKeyUp={event => {
        if (['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) update(event.target);
      }}
      onKeyDown={event => {
        if (!token || event.nativeEvent.isComposing) return;
        if (event.key === 'ArrowDown' && matches.length) {
          event.preventDefault();
          options.current.querySelector('button')?.focus();
        } else if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          setToken(null);
        }
      }} />
    {highlighted && <span className={styles.mentionMirror} data-multiline={Field === 'textarea' || undefined} ref={mirror} aria-hidden="true">
      {painted}{value.endsWith('\n') ? '\u200b' : ''}
    </span>}
    </div>
    {token && !matches.length && <p className={styles.mentionStatus} role="status">
      {!result ? 'Finding members…' : result.failed ? 'Member suggestions are unavailable.' : 'No matching members.'}
    </p>}
    {matches.length > 0 && <><span className={styles.srOnly} role="status">{matches.length} mention suggestions. Press Down Arrow to choose.</span><ul id={id} ref={options} className={styles.mentionOptions} aria-label="Mention suggestions" onKeyDown={event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        input.current.focus();
        setToken(null);
      }
    }}>
      {matches.map(member => <li key={member.username}>
        <button type="button" onClick={() => choose(member.username)}>
          <CommunityAvatar name={member.displayName} src={avatarUrl(member.username, member.hasPhoto)}/>
          <strong>{member.displayName}</strong><span className={styles.suggestionHandle}>@{member.username}</span>
        </button>
      </li>)}
    </ul></>}
  </div>;
}

export function MemberDialog({ username, onClose }) {
  const dialog = useRef(null);
  const [profile, setProfile] = useState(null);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    request({ member: username }, null, AbortSignal.any([controller.signal, AbortSignal.timeout(18000)])).then(data => {
      if (!controller.signal.aborted) setProfile(data.member);
    }).catch(cause => {
      if (!controller.signal.aborted) setError(cause.message);
    });
    return () => controller.abort();
  }, [username, retry]);

  async function toggleFollow() {
    setBusy(true);
    setError('');
    try {
      const stats = await request(null, { action: 'set-follow', username, follow: !profile.following });
      setProfile(current => ({ ...current, ...stats }));
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  }

  return <dialog ref={dialog} className={styles.dialog} aria-labelledby="member-dialog-title" onClose={onClose}>
    <div className={styles.pickerHeading}>
      <h2 id="member-dialog-title">Community profile</h2>
      <button type="button" className={styles.secondary} autoFocus onClick={() => dialog.current.close()}>Close</button>
    </div>
    {profile && <>
      <div className={styles.memberSummary}>
        <CommunityAvatar name={profile.displayName} src={avatarUrl(profile.username, profile.hasPhoto)} large/>
        <div><h3>{profile.displayName}</h3><p className={styles.handle}>@{profile.username}</p></div>
      </div>
      <dl className={styles.memberStats} aria-live="polite">
        <div><dt>Followers</dt><dd>{profile.followers}</dd></div>
        <div><dt>Posts</dt><dd>{profile.posts}</dd></div>
      </dl>
      {profile.canFollow && <button className={profile.following ? styles.secondary : styles.primary}
        type="button" disabled={busy} onClick={() => void toggleFollow()}>{profile.following ? 'Unfollow' : 'Follow'}</button>}
    </>}
    {!profile && !error && <p role="status">Loading profile...</p>}
    {error && <>
      <p className={styles.error} role="alert">{error}</p>
      {!profile && <button type="button" className={styles.secondary} onClick={() => { setError(''); setRetry(value => value + 1); }}>Retry</button>}
    </>}
  </dialog>;
}
