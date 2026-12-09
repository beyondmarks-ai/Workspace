'use client';

import { useContext, useEffect, useId, useRef, useState } from 'react';
import { giphySource } from './community-attachment';
import { GiphyContext, giphyResult, requestGiphy } from './community-giphy';
import styles from './community.module.css';

const emojis = [
  ['😀', 'Grinning face'], ['😊', 'Smiling face'], ['😂', 'Laughing tears'], ['🤣', 'Rolling laughing'],
  ['🙂', 'Slight smile'], ['😅', 'Nervous laugh'], ['😎', 'Cool sunglasses'], ['🤔', 'Thinking'],
  ['🤩', 'Star struck'], ['😮', 'Surprised'], ['😬', 'Grimacing'], ['😭', 'Crying'],
  ['🥳', 'Party face'], ['🤯', 'Mind blown'], ['🙌', 'Raised hands'], ['👏', 'Clapping'],
  ['👍', 'Thumbs up'], ['👋', 'Wave hello'], ['🙏', 'Thanks'], ['🤝', 'Handshake'],
  ['💪', 'Strong'], ['👌', 'OK'], ['❤️', 'Red heart'], ['💙', 'Blue heart'],
  ['🔥', 'Fire'], ['✨', 'Sparkles'], ['🎉', 'Celebration'], ['🚀', 'Rocket launch'],
  ['💡', 'Idea'], ['✅', 'Check mark'], ['🎯', 'Target'], ['👀', 'Eyes looking'],
  ['🧠', 'Brain'], ['💻', 'Laptop code'], ['🛠️', 'Tools'], ['🐛', 'Bug'],
  ['📚', 'Books learning'], ['🧪', 'Test lab'], ['🔍', 'Search'], ['📝', 'Notes'],
];

const favoriteEmojis = emojis.map(([character, name]) => ({ character, name, terms: name.toLowerCase() }));
const emojiPageSize = 72;

let emojiRequest;
function loadEmojis() {
  if (!emojiRequest) emojiRequest = fetch('https://emoji-api.com/emojis', { signal: AbortSignal.timeout(12_000) })
    .then(async response => {
      if (!response.ok) throw new Error();
      const entries = await response.json();
      if (!Array.isArray(entries)) throw new Error();
      const names = new Map(emojis);
      const all = new Map(favoriteEmojis.map(emoji => [emoji.character, emoji]));
      let loaded = false;
      for (const entry of entries) {
        if (typeof entry?.character !== 'string' || !entry.character || typeof entry.unicodeName !== 'string') continue;
        loaded = true;
        const name = names.get(entry.character) || entry.unicodeName;
        const keywords = Array.isArray(entry.keywords) ? entry.keywords.filter(value => typeof value === 'string') : [];
        const terms = [name, entry.unicodeName, ...keywords].join(' ').toLowerCase();
        all.set(entry.character, { character: entry.character, name, terms });
        const variants = Array.isArray(entry.variants) ? entry.variants : [];
        for (const variant of variants) {
          if (typeof variant?.character !== 'string' || typeof variant.slug !== 'string' || typeof entry.slug !== 'string') continue;
          const tone = variant.slug.slice(entry.slug.length + 1).replaceAll('-', ' ');
          all.set(variant.character, { character: variant.character, name: `${name}, ${tone}`, terms: `${terms} ${name.toLowerCase()} ${tone}` });
        }
      }
      if (!loaded) throw new Error();
      return [...all.values()];
    }).catch(() => { emojiRequest = null; return null; });
  return emojiRequest;
}

export function SelectedGif({ gif, remove, disabled }) {
  if (!gif) return null;
  return <div className={styles.selectedGif}>
    <img src={gif.url || giphySource(gif.id)} alt={gif.title + ' GIF'} referrerPolicy="no-referrer" />
    <div><strong>{gif.title}</strong><span>GIF by GIPHY</span></div>
    <button type="button" className={styles.replyTargetCancel} onClick={remove} disabled={disabled}>Remove GIF</button>
  </div>;
}

export default function ComposerTools({ input, onText, onGif, disabled }) {
  const dialog = useRef(null);
  const searchInput = useRef(null);
  const results = useRef(null);
  const id = useId();
  const [picker, setPicker] = useState('');
  const [search, setSearch] = useState('');
  const { settings } = useContext(GiphyContext);
  const key = settings?.giphyKey;
  const [page, setPage] = useState(null);
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [catalog, setCatalog] = useState(null);
  const [emojiLoading, setEmojiLoading] = useState(false);
  const [emojiUnavailable, setEmojiUnavailable] = useState(false);
  const [emojiLimit, setEmojiLimit] = useState(emojiPageSize);
  const [emojiCount, setEmojiCount] = useState(0);
  const query = search.trim();
  const localQuery = query.toLowerCase();

  useEffect(() => {
    if (picker && !dialog.current.open) {
      dialog.current.showModal();
      if (window.matchMedia('(pointer: fine)').matches) searchInput.current?.focus();
    }
  }, [picker]);

  useEffect(() => {
    if (picker !== 'gif' || !key) return;
    const controller = new AbortController();
    setLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const params = { limit: 18, offset, rating: 'pg', ...(query && { q: query }) };
        const { data, pagination } = (await requestGiphy(query ? '/search' : '/trending', key, params, controller.signal)) || {};
        if (!Array.isArray(data)) throw new Error('GIPHY is unavailable. Try again.');
        const gifs = data.map(giphyResult).filter(Boolean);
        if (data.length && !gifs.length) throw new Error('GIPHY is unavailable. Try again.');
        if (controller.signal.aborted) return;
        const next = offset + data.length;
        setPage(previous => {
          const earlier = offset && previous?.query === query ? previous.gifs : [];
          const unique = new Map([...earlier, ...gifs].map(gif => [gif.id, gif]));
          return { query, gifs: [...unique.values()], next: data.length && next < pagination?.total_count && next <= 4999 ? next : 0 };
        });
      } catch (cause) {
        if (!controller.signal.aborted) setError(cause.message.startsWith('GIPHY') ? cause.message : 'GIPHY is unavailable. Try again.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, query && offset === 0 ? 350 : 0);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [picker, key, query, offset, retry]);

  useEffect(() => {
    if (picker !== 'emoji' || catalog) return;
    let active = true;
    setEmojiLoading(true);
    setEmojiUnavailable(false);
    loadEmojis().then(items => {
      if (!active) return;
      setEmojiLoading(false);
      setEmojiUnavailable(!items);
      setCatalog(items);
    });
    return () => { active = false; };
  }, [picker, catalog, retry]);

  function open(kind) {
    setEmojiCount(0);
    setError('');
    setSearch('');
    setOffset(0);
    setPage(null);
    setEmojiLimit(emojiPageSize);
    setPicker(kind);
  }

  function insert(emoji) {
    const field = input.current;
    const start = field.selectionStart;
    const end = field.selectionEnd;
    if (field.maxLength >= 0 && field.value.length - (end - start) + emoji.length > field.maxLength) {
      setError('The text field is full. Remove a character before inserting an emoji.');
      return;
    }
    field.setRangeText(emoji, start, end, 'end');
    onText?.(field.value);
    setEmojiCount(count => count + 1);
    setError('');
  }

  const shelf = settings?.gifs?.filter(gif => (gif.title + ' ' + gif.keywords).toLowerCase().includes(localQuery)) || [];
  const current = page?.query === query ? page : null;
  const matchingGifs = key ? current?.gifs || (error ? shelf : []) : shelf;
  const gifLoading = !settings || (!!key && (loading || (!current && !error)));
  const matchingEmoji = (catalog || favoriteEmojis).filter(item => item.terms.includes(localQuery) || item.character === query);

  return <div className={styles.composerTools}>
    <button type="button" aria-haspopup="dialog" aria-controls={`${id}-picker`} aria-label="GIF" title="Add a GIF" disabled={disabled} onClick={() => open('gif')}>
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
        <rect x="2.5" y="4.5" width="19" height="15" rx="3.5" />
        <text x="12" y="15" textAnchor="middle" stroke="none" fill="currentColor" fontSize="8" fontWeight="800">GIF</text>
      </svg>
    </button>
    <button type="button" aria-haspopup="dialog" aria-controls={`${id}-picker`} aria-label="Emoji" title="Insert emojis" disabled={disabled} onClick={() => open('emoji')}>
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
        <circle cx="12" cy="12" r="9" /><path d="M8 14.4a4.8 4.8 0 0 0 8 0M9 9.5v.5m6-.5v.5" />
      </svg>
    </button>
    <dialog ref={dialog} className={`${styles.dialog} ${styles.pickerDialog}`} id={`${id}-picker`} aria-labelledby={id}
      onClose={() => {
        setPicker('');
        if (emojiCount) input.current?.focus({ preventScroll: true });
      }}
      onKeyDown={event => { if (event.key === 'Enter' && event.target === searchInput.current) event.preventDefault(); }}>
      {picker && <>
        <div className={styles.pickerHeading}>
          <div>
            <h2 id={id}>{picker === 'gif' ? 'Choose a GIF' : 'Choose an emoji'}</h2>
            {picker === 'emoji' && <output className={styles.emojiCount}>{emojiCount ? `${emojiCount} added` : ''}</output>}
          </div>
          <button type="button" className={styles.secondary} onClick={() => dialog.current.close()}>{picker === 'gif' ? 'Close' : 'Done'}</button>
        </div>
        <label className={styles.srOnly} htmlFor={id + '-search'}>{picker === 'gif' ? 'Search GIFs' : 'Search emojis'}</label>
        <input type="search" id={id + '-search'} ref={searchInput} value={search} maxLength={50}
          onChange={event => { setSearch(event.target.value); setOffset(0); setError(''); setEmojiLimit(emojiPageSize); results.current.scrollTop = 0; }}
          placeholder={picker === 'gif' ? 'Search GIPHY' : 'Search emojis'} />
        {error && <p className={styles.error} role="alert">{error}</p>}
        <div ref={results} className={styles.pickerResults}>
          {picker === 'gif' ? <>
            {error && <button type="button" className={styles.secondary} onClick={() => { setError(''); setRetry(value => value + 1); }}>Retry</button>}
            {settings?.failed && <p role="status">The GIF gallery could not load. Refresh the page to try again.</p>}
            {gifLoading && <p role="status">Loading GIFs...</p>}
            {!gifLoading && !error && !settings?.failed && matchingGifs.length === 0 && <p role="status">No matching GIFs.</p>}
            {matchingGifs.length > 0 && <div className={styles.gifGrid}>
              {matchingGifs.map((gif, index) => <button type="button" title={gif.title} key={`${gif.id}-${index}`} onClick={() => { onGif(gif); dialog.current.close(); }}>
                <picture>
                  <source media="(prefers-reduced-motion: reduce)" srcSet={gif.still || giphySource(gif.id, true)} />
                  <img src={gif.preview || gif.url || giphySource(gif.id)} alt="" referrerPolicy="no-referrer" loading="lazy" />
                </picture>
                <span>{gif.title}</span>
              </button>)}
            </div>}
          </> : <>
            {emojiUnavailable && <div className={styles.pickerFooter}>
              <p className={styles.error} role="alert">The emoji catalogue is unavailable. Built-in emojis are still available.</p>
              <button type="button" className={styles.secondary} onClick={() => setRetry(value => value + 1)}>Retry</button>
            </div>}
            {!emojiUnavailable && matchingEmoji.length === 0 && <p role="status">{emojiLoading ? 'Loading emojis...' : 'No matching emojis.'}</p>}
            <div className={styles.emojiGrid}>
              {matchingEmoji.slice(0, emojiLimit).map(({ character, name }) => <button type="button" aria-label={name} title={name} key={character} onClick={() => insert(character)}>{character}</button>)}
            </div>
          </>}
        </div>
        <div className={styles.pickerFooter}>
          {picker === 'gif' ? <>
            <a className={styles.giphyCredit} href="https://giphy.com/" target="_blank" rel="noreferrer">
              <img src="/powered-by-giphy-light.png" alt="Powered by GIPHY" width="130" />
              <img src="/powered-by-giphy-dark.png" alt="Powered by GIPHY" width="130" />
            </a>
            {!!current?.next && !error && <button type="button" className={styles.secondary} disabled={gifLoading} onClick={() => setOffset(current.next)}>More GIFs</button>}
          </> : <>
            <a className={styles.mediaCredit} href="https://emoji-api.com/" target="_blank" rel="noreferrer">Open Emoji API</a>
            {matchingEmoji.length > emojiLimit && <button type="button" className={styles.secondary} onClick={() => setEmojiLimit(limit => limit + emojiPageSize)}>More emojis</button>}
          </>}
        </div>
      </>}
    </dialog>
  </div>;
}
