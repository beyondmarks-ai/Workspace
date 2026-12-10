'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { avatarUrl, CommunityAvatar } from './community-profile';
import { request } from './community-request';
import styles from './community.module.css';

const mentionPattern = /(^|[^\p{L}\p{N}_@./-])@([a-z0-9_]{3,24})(?![\p{L}\p{N}_@]|\.[a-z0-9])/giu;
const mentionAtCaret = /(^|[^\p{L}\p{N}_@./-])@([\p{L}\p{N}_]{0,24})$/iu;

export function MemberBadge({ badge }) {
  if (badge !== 'premium' && badge !== 'admin') return null;
  return <span className={styles.memberBadge} data-badge={badge}>
    <span aria-hidden="true">{badge === 'admin' ? '◆' : '✦'}</span>
    {badge === 'admin' ? 'Admin' : 'Premium'}
  </span>;
}

export function MemberHandle({ username, onOpen, mention = false }) {
  return <button className={styles.memberLink} data-mention={mention || undefined} type="button"
    onClick={event => onOpen(username, event.currentTarget)}>@{username}</button>;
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
    : <span key={start} className={styles.suggestionHandle} data-mention>{label}</span>);
}

export function MentionInput({ input, as: Field = 'textarea', value, onChange, ...props }) {
  const options = useRef(null);
  const mirror = useRef(null);
  const id = useId();
  const [token, setToken] = useState(null);
  const [results, setResults] = useState(null);
  const [chosen, setChosen] = useState([]);
  const [retry, setRetry] = useState(0);
  const checked = useRef(new Set());
  const query = token?.query;
  const result = query !== undefined && results?.query === query ? results : null;
  const matches = result?.members ?? [];
  const painted = renderMentions(value, chosen, (_, start, text) => <mark key={start}>{text}</mark>);
  const highlighted = Array.isArray(painted);

  useEffect(() => {
    if (!value) setToken(null);
  }, [value]);

  useEffect(() => {
    if (query === undefined) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      request({ mention: query }, null, AbortSignal.any([controller.signal, AbortSignal.timeout(8000)])).then(data => {
        if (controller.signal.aborted) return;
        const members = data.members ?? [];
        setResults({ query, members });
        if (members.some(member => member.username === query)) {
          checked.current.add(query);
          setChosen(names => names.includes(query) ? names : [...names, query]);
        }
      }).catch(() => {
        if (!controller.signal.aborted) setResults({ query, failed: true });
      });
    }, query ? 170 : 0);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, retry]);

  useEffect(() => {
    if (query !== undefined) return;
    const names = [...new Set(Array.from(value.matchAll(mentionPattern), match => match[2].toLowerCase()))]
      .slice(0, 12).filter(username => !checked.current.has(username));
    if (!names.length) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(8000)]);
    const timer = setTimeout(() => {
      Promise.all(names.map(async username => {
        try {
          const data = await request({ mention: username }, null, signal);
          return [username, data.members?.some(member => member.username === username)];
        } catch { return null; }
      })).then(resolved => {
        if (signal.aborted) return;
        const known = [];
        for (const [username, found] of resolved.filter(Boolean)) {
          checked.current.add(username);
          if (found) known.push(username);
        }
        if (known.length) setChosen(previous => [...new Set([...previous, ...known])]);
      });
    }, 170);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query, value]);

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

  function insertion(username) {
    const end = token.end + value.slice(token.end).match(/^[\p{L}\p{N}_]*/u)[0].length;
    const next = value.slice(end);
    const replacement = '@' + username + (/^[\s.,!?;:)\]}…]/u.test(next) ? '' : ' ');
    const limit = props.maxLength;
    const fits = limit === undefined || value.length - (end - token.start) + replacement.length <= limit;
    return { end, replacement, fits };
  }

  function choose(username) {
    const field = input.current;
    const { end, replacement, fits } = insertion(username);
    if (!fits) return;
    field.focus({ preventScroll: true });
    field.setSelectionRange(token.start, end);
    // Native insertion keeps this single edit in the text control's undo history.
    if (!document.execCommand('insertText', false, replacement)) field.setRangeText(replacement, token.start, end, 'end');
    checked.current.add(username);
    setChosen(names => names.includes(username) ? names : [...names, username]);
    onChange(field.value);
    setToken(null);
  }

  const choices = matches.map(member => ({ ...member, fits: insertion(member.username).fits }));

  return <div onBlur={event => {
    // Leave the picker in place until the submit click has landed.
    if (event.relatedTarget?.type === 'submit') return;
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
        if (event.key === 'Enter') {
          event.preventDefault();
          event.stopPropagation();
          const first = choices.find(member => member.fits);
          if (first) choose(first.username);
        } else if (event.key === 'ArrowDown' && matches.length) {
          event.preventDefault();
          options.current.querySelector('button:not(:disabled)')?.focus();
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
    {token && !matches.length && <div className={styles.mentionStatus}>
      <p role="status">{!result ? 'Finding members…' : result.failed ? 'Member suggestions are unavailable.' : 'No matching members.'}</p>
      {result?.failed && <button type="button" className={styles.secondary} onClick={() => {
        input.current.focus();
        setResults(null);
        setRetry(attempt => attempt + 1);
      }}>Retry</button>}
    </div>}
    {choices.some(member => !member.fits) && <p className={styles.mentionStatus} role="status">Some usernames exceed the remaining character limit.</p>}
    {matches.length > 0 && <><span className={styles.srOnly} role="status">{matches.length} mention suggestions. Press Down Arrow to choose.</span><ul id={id} ref={options} className={styles.mentionOptions} aria-label="Mention suggestions" onKeyDown={event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        input.current.focus();
        setToken(null);
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const buttons = [...event.currentTarget.querySelectorAll('button:not(:disabled)')];
        const index = buttons.indexOf(document.activeElement);
        const next = index + (event.key === 'ArrowDown' ? 1 : -1);
        if (next >= 0 && next < buttons.length) buttons[next].focus();
        else if (next < 0) input.current.focus();
      }
    }}>
      {choices.map(member => <li key={member.username}>
        <button type="button" disabled={!member.fits} onMouseDown={event => event.preventDefault()} onClick={() => choose(member.username)}>
          <CommunityAvatar name={member.displayName} src={avatarUrl(member.username, member.hasPhoto)}/>
          <strong>{member.displayName}</strong><span className={styles.suggestionHandle}>@{member.username}</span>
        </button>
      </li>)}
    </ul></>}
  </div>;
}

export function MemberProfile({ username, initialProfile, followState, onFollow, returnLabel, onReturn }) {
  const [profile, setProfile] = useState(null);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const following = followState?.following ?? profile?.following;
  const followers = followState?.followers ?? profile?.followers;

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
      await onFollow(username, !following);
    } catch (cause) {
      setError(cause.message);
    } finally {
      setBusy(false);
    }
  }

  const identity = profile || initialProfile;
  return <>
    <div className={styles.memberSummary}>
      <CommunityAvatar name={identity?.displayName || username} src={avatarUrl(username, identity?.hasPhoto)} large/>
      <div>
        <h2>{identity?.displayName || '@' + username}</h2>
        {identity && <div className={styles.memberHandleLine}><p>@{identity.username}</p><MemberBadge badge={identity.badge}/></div>}
      </div>
    </div>
    {profile ? (
      <dl className={styles.memberStats} aria-live="polite">
        <div><dt>{followers === 1 ? 'Follower' : 'Followers'}</dt><dd>{followers}</dd></div>
        <div><dt>{profile.posts === 1 ? 'Post' : 'Posts'}</dt><dd>{profile.posts}</dd></div>
      </dl>
    ) : !error && <p className={styles.memberFeedback} role="status">Loading profile…</p>}
    {(returnLabel || profile?.canFollow || error && !profile) && <div className={styles.memberActions}>
      {returnLabel && <button className={styles.secondary} type="button" onClick={onReturn}>{returnLabel}</button>}
      {profile?.canFollow && <button className={following ? styles.secondary : styles.primary}
        type="button" disabled={busy} onClick={() => void toggleFollow()}>{following ? 'Unfollow' : 'Follow'}</button>}
      {error && !profile && <button type="button" className={styles.secondary}
        onClick={() => { setError(''); setRetry(value => value + 1); }}>Retry</button>}
    </div>}
    {error && <p className={styles.memberFeedback} role="alert">{error}</p>}
  </>;
}
