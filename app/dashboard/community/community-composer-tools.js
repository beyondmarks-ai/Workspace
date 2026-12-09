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
      const names = new Map(emojis);
      const all = new Map(favoriteEmojis.map(emoji => [emoji.character, emoji]));
      for (const entry of entries) {
        if (typeof entry.character !== 'string' || typeof entry.unicodeName !== 'string') continue;
        const name = names.get(entry.character) || entry.unicodeName;
        const terms = [name, entry.unicodeName, ...(entry.keywords || [])].join(' ').toLowerCase();
        all.set(entry.character, { character: entry.character, name, terms });
        for (const variant of entry.variants || []) {
          const tone = variant.slug.slice(entry.slug.length + 1).replaceAll('-', ' ');
          all.set(variant.character, { character: variant.character, name: `${name}, ${tone}`, terms: `${terms} ${name.toLowerCase()} ${tone}` });
        }
      }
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
  const [emojiLimit, setEmojiLimit] = useState(emojiPageSize);
  const query = search.trim();
  const localQuery = query.toLowerCase();

  useEffect(() => {
    if (picker && !dialog.current.open) {
      dialog.current.showModal();
      searchInput.current?.focus();
    }
  }, [picker]);

  useEffect(() => {
    if (picker !== 'gif' || !key) return;
    const controller = new AbortController();
    setLoading(true);
    const timer = window.setTimeout(async () => {
      try {
        const params = { limit: 18, offset, rating: 'pg', ...(query && { q: query }) };
        const { data, pagination } = await requestGiphy(query ? '/search' : '/trending', key, params, controller.signal);
        if (!Array.isArray(data)) throw new Error('GIPHY is unavailable. Try again.');
        if (controller.signal.aborted) return;
        const next = offset + data.length;
        setPage(previous => {
          const gifs = data.map(giphyResult);
          const earlier = offset && previous?.query === query ? previous.gifs : [];
          return { query, gifs: [...earlier, ...gifs], next: data.length && next < pagination?.total_count && next <= 4999 ? next : 0 };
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
    loadEmojis().then(items => {
      if (!active) return;
      setEmojiLoading(false);
      setCatalog(items);
    });
    return () => { active = false; };
  }, [picker, catalog]);

  function open(kind) {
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
    dialog.current.close();
    requestAnimationFrame(() => {
      field.focus();
      field.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  }

  const shelf = settings?.gifs?.filter(gif => (gif.title + ' ' + gif.keywords).toLowerCase().includes(localQuery)) || [];
  const current = page?.query === query ? page : null;
  const matchingGifs = key ? current?.gifs || (error ? shelf : []) : shelf;
  const gifLoading = !settings || (!!key && (loading || (!current && !error)));
  const matchingEmoji = (catalog || favoriteEmojis).filter(item => item.terms.includes(localQuery) || item.character === query);

  return <div className={styles.composerTools}>
    <button type="button" className={styles.secondary} disabled={disabled} onClick={() => open('gif')}>GIF</button>
    <button type="button" className={styles.secondary} disabled={disabled} onClick={() => open('emoji')}>Emoji</button>
    <dialog ref={dialog} className={`${styles.dialog} ${styles.pickerDialog}`} aria-labelledby={id}
      onClose={() => setPicker('')}
      onKeyDown={event => { if (event.key === 'Enter' && event.target === searchInput.current) event.preventDefault(); }}>
      {picker && <>
        <div className={styles.pickerHeading}>
          <h2 id={id}>{picker === 'gif' ? 'Choose a GIF' : 'Choose an emoji'}</h2>
          <button type="button" className={styles.secondary} onClick={() => dialog.current.close()}>Close</button>
        </div>
        <label className={styles.srOnly} htmlFor={id + '-search'}>{picker === 'gif' ? 'Search GIFs' : 'Search emojis'}</label>
        <input type="search" id={id + '-search'} ref={searchInput} value={search} maxLength={50}
          onChange={event => { setSearch(event.target.value); setOffset(0); setError(''); setEmojiLimit(emojiPageSize); }}
          placeholder={picker === 'gif' ? 'Search GIPHY' : 'Search emojis'} />
        {error && <p className={styles.error} role="alert">{error}</p>}
        {picker === 'gif' ? <div className={styles.gifPicker}>
          <a className={styles.giphyCredit} href="https://giphy.com/" target="_blank" rel="noreferrer">
            <img src="/powered-by-giphy-light.png" alt="Powered by GIPHY" width="130" />
            <img src="/powered-by-giphy-dark.png" alt="Powered by GIPHY" width="130" />
          </a>
          {error && <button type="button" className={styles.secondary} onClick={() => { setError(''); setRetry(value => value + 1); }}>Retry</button>}
          {settings?.failed && <p role="status">The GIF gallery could not load. Refresh the page to try again.</p>}
          {gifLoading && <p role="status">Loading GIFs...</p>}
          {!gifLoading && !error && !settings?.failed && matchingGifs.length === 0 && <p role="status">No matching GIFs.</p>}
          {matchingGifs.length > 0 && <div className={styles.gifGrid}>
            {matchingGifs.map((gif, index) => <button type="button" key={`${gif.id}-${index}`} onClick={() => { onGif(gif); dialog.current.close(); }}>
              <img src={gif.still || gif.preview || giphySource(gif.id, true)} alt="" referrerPolicy="no-referrer" loading="lazy" />
              <span>{gif.title}</span>
            </button>)}
          </div>}
          {!!current?.next && !error && <div className={styles.pickerFooter}>
            <button type="button" className={styles.secondary} disabled={gifLoading} onClick={() => setOffset(current.next)}>More GIFs</button>
          </div>}
        </div> : <>
          {matchingEmoji.length === 0 && <p role="status">{emojiLoading ? 'Loading emojis...' : 'No matching emojis.'}</p>}
          <div className={styles.emojiGrid}>
            {matchingEmoji.slice(0, emojiLimit).map(({ character, name }) => <button type="button" aria-label={name} title={name} key={character} onClick={() => insert(character)}>{character}</button>)}
          </div>
          <div className={styles.pickerFooter}>
            <a className={styles.mediaCredit} href="https://emoji-api.com/" target="_blank" rel="noreferrer">Open Emoji API</a>
            {matchingEmoji.length > emojiLimit && <button type="button" className={styles.secondary} onClick={() => setEmojiLimit(limit => limit + emojiPageSize)}>More emojis</button>}
          </div>
        </>}
      </>}
    </dialog>
  </div>;
}
