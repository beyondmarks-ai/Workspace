'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './community.module.css';

const jpegPrefix = 'data:image/jpeg;base64,';

export function avatarUrl(username, hasPhoto) {
  return hasPhoto ? '/api/community?avatar=' + encodeURIComponent(username) : undefined;
}

export function CommunityAvatar({ name, src, large = false }) {
  return <span className={large ? `${styles.avatar} ${styles.largeAvatar}` : styles.avatar} aria-hidden="true">
    {Array.from(name.trim())[0]?.toUpperCase() || 'A'}
    {src && <img key={src} src={src} alt="" onError={event => { event.currentTarget.hidden = true; }} />}
  </span>;
}

async function preparePhoto(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) {
    throw new Error('Choose a JPG, PNG or WebP image up to 8 MB.');
  }
  let bitmap;
  try { bitmap = await createImageBitmap(file); }
  catch { throw new Error('This image could not be opened. Choose another one.'); }
  const size = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 112;
  try {
    const context = canvas.getContext('2d', { alpha: false });
    context.fillStyle = '#fff';
    context.fillRect(0, 0, 112, 112);
    context.drawImage(bitmap, (bitmap.width - size) / 2, (bitmap.height - size) / 2, size, size, 0, 0, 112, 112);
    for (const quality of [.85, .65, .45, .3]) {
      const preview = canvas.toDataURL('image/jpeg', quality);
      if (preview.startsWith(jpegPrefix) && preview.length - jpegPrefix.length <= 13_656) return preview;
    }
    throw new Error('This picture could not be resized. Choose another one.');
  } finally { bitmap.close(); }
}

export default function CommunityProfileDialog({ onSave, onDismiss }) {
  const dialog = useRef(null);
  const username = useRef(null);
  const picker = useRef(null);
  const saving = useRef(false);
  const [displayName, setDisplayName] = useState('');
  const [preview, setPreview] = useState('');
  const [preparing, setPreparing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
    username.current.focus({ preventScroll: true });
  }, []);

  async function selectPhoto(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    setPreparing(true);
    setError('');
    try { setPreview(await preparePhoto(file)); }
    catch (cause) { setError(cause.message); }
    finally { setPreparing(false); }
  }

  async function submit(event) {
    event.preventDefault();
    if (saving.current || preparing) return;
    const values = new FormData(event.currentTarget);
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      await onSave({
        username: values.get('username').trim(),
        displayName: displayName.trim(),
        photo: preview ? preview.slice(jpegPrefix.length) : null,
      });
      dialog.current.close();
    } catch (cause) {
      setError(cause.message);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return <dialog ref={dialog} className={styles.dialog} aria-labelledby="community-profile-title"
    aria-describedby="community-profile-description" onClose={onDismiss}
    onCancel={event => { if (saving.current) event.preventDefault(); }}>
    <h2 id="community-profile-title">Set up your community profile</h2>
    <p id="community-profile-description" className={styles.profileIntro}>
      Choose the name and picture other Academy members will see on your discussions and replies.
    </p>
    <form className={styles.profileForm} onSubmit={submit}>
      <div className={styles.photoField}>
        <CommunityAvatar name={displayName} src={preview} large />
        <div>
          <label htmlFor="community-photo">Profile picture <span className={styles.fieldHint}>(optional)</span></label>
          <input ref={picker} id="community-photo" type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={selectPhoto} />
          <div className={styles.photoActions}>
            <button type="button" className={styles.secondary} disabled={busy || preparing} onClick={() => picker.current.click()}>
              {preparing ? 'Preparing photo...' : preview ? 'Change photo' : 'Upload photo'}
            </button>
            {preview && <button type="button" className={styles.secondary} disabled={busy || preparing}
              onClick={() => { setPreview(''); setError(''); }}>Remove</button>}
          </div>
          <p className={styles.fieldHint}>JPG, PNG or WebP up to 8 MB</p>
        </div>
      </div>
      <div className={styles.profileField}>
        <label htmlFor="community-username">Username</label>
        <input ref={username} id="community-username" name="username" required minLength={3} maxLength={24}
          autoComplete="off" autoCapitalize="none" spellCheck={false} pattern="[A-Za-z0-9_]{3,24}"
          placeholder="maya_dev" aria-describedby="community-username-hint" disabled={busy} onChange={() => setError('')} />
        <p className={styles.fieldHint} id="community-username-hint">3–24 letters, numbers or underscores. Your username is permanent.</p>
      </div>
      <div className={styles.profileField}>
        <label htmlFor="community-display-name">Display name</label>
        <input id="community-display-name" name="displayName" required maxLength={50} autoComplete="nickname"
          value={displayName} onChange={event => { setDisplayName(event.target.value); setError(''); }} placeholder="Maya" disabled={busy} />
      </div>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.dialogActions}>
        <button type="button" className={styles.secondary} disabled={busy} onClick={() => dialog.current.close()}>Not now</button>
        <button type="submit" className={styles.primary} disabled={busy || preparing}>{busy ? 'Saving...' : 'Save profile'}</button>
      </div>
    </form>
  </dialog>;
}
