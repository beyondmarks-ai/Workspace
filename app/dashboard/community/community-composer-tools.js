'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { giphySource } from './community-attachment';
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

export function SelectedGif({ gif, remove, disabled }) {
  if (!gif) return null;
  return <div className={styles.selectedGif}>
    <img src={giphySource(gif.id)} alt={gif.title + ' GIF'} referrerPolicy="no-referrer" />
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
  const [gifs, setGifs] = useState(null);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (picker && !dialog.current.open) {
      dialog.current.showModal();
      searchInput.current?.focus();
    }
  }, [picker]);

  useEffect(() => {
    if (picker !== 'gif' || gifs) return;
    const controller = new AbortController();
    fetch('/api/community?gifs=1', { signal: controller.signal, cache: 'no-store' }).then(async response => {
      if (!response.ok) throw new Error('The GIF gallery could not load.');
      const data = await response.json();
      if (!Array.isArray(data.gifs)) throw new Error('The GIF gallery could not load.');
      if (!controller.signal.aborted) setGifs(data.gifs);
    }).catch(() => {
      if (!controller.signal.aborted) setError('The GIF gallery could not load.');
    });
    return () => controller.abort();
  }, [picker, gifs, retry]);

  function open(kind) {
    setError('');
    setSearch('');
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

  const query = search.trim().toLowerCase();
  const matchingGifs = gifs?.filter(gif => (gif.title + ' ' + gif.keywords).toLowerCase().includes(query));
  const matchingEmoji = emojis.filter(([emoji, name]) => name.toLowerCase().includes(query) || emoji === query);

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
        <input type="search" id={id + '-search'} ref={searchInput} value={search}
          onChange={event => setSearch(event.target.value)} placeholder={picker === 'gif' ? 'Search reactions' : 'Search emojis'} />
        {error && <p className={styles.error} role="alert">{error}</p>}
        {picker === 'gif' ? <div className={styles.gifPicker}>
          {error && <button type="button" className={styles.secondary} onClick={() => { setError(''); setRetry(value => value + 1); }}>Retry</button>}
          {!gifs && !error && <p role="status">Loading GIFs...</p>}
          {matchingGifs?.length === 0 && <p role="status">No matching GIFs.</p>}
          {matchingGifs?.length > 0 && <div className={styles.gifGrid}>
            {matchingGifs.map(gif => <button type="button" key={gif.id} onClick={() => { onGif(gif); dialog.current.close(); }}>
              <img src={giphySource(gif.id, true)} alt="" referrerPolicy="no-referrer" />
              <span>{gif.title}</span>
            </button>)}
          </div>}
          <a className={styles.mediaCredit} href="https://giphy.com/" target="_blank" rel="noreferrer">Powered by GIPHY</a>
        </div> : <>
          {matchingEmoji.length === 0 && <p role="status">No matching emojis.</p>}
          <div className={styles.emojiGrid}>
            {matchingEmoji.map(([emoji, name]) => <button type="button" aria-label={name} title={name} key={emoji} onClick={() => insert(emoji)}>{emoji}</button>)}
          </div>
        </>}
      </>}
    </dialog>
  </div>;
}
