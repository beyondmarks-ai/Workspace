'use client';

import { useContext, useRef, useState } from 'react';
import { GiphyContext } from './community-giphy';
import styles from './community.module.css';

export const attachmentTypes = 'image/jpeg,image/png,image/gif,image/webp,video/mp4,video/webm';
export const giphySource = (id, still = false) => `https://media.giphy.com/media/${encodeURIComponent(id)}/${still ? '100w_s.gif' : '200w.gif'}`;

export async function publishAttachment(prepared, file) {
  if (prepared.thread) return prepared;
  const response = await fetch('/api/community?media=' + encodeURIComponent(prepared.discussion), {
    method: 'PUT', headers: { 'Content-Type': file.type }, body: file, signal: AbortSignal.timeout(150_000),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result?.thread) throw new Error(result?.error || 'The attachment could not be uploaded. Try posting again.');
  return result;
}

export default function CommunityAttachment({ thread }) {
  const imageDialog = useRef(null);
  const [failed, setFailed] = useState(false);
  const { settings, attachments } = useContext(GiphyContext);
  const attachment = thread.attachment;
  if (!attachment) return null;
  const giphy = attachment.provider === 'giphy';
  const catalog = giphy && attachment.catalog;
  const gif = catalog ? attachments?.byId?.get(attachment.id) : null;
  const src = catalog ? gif?.url : giphy ? giphySource(attachment.id) : '/api/community?media=' + encodeURIComponent(thread.id);
  const description = giphy ? (gif?.title || attachment.title) + ' GIF' : 'Image attached to ' + thread.title;
  if (catalog && !src) return <p className={styles.threadHint}>
    <span role="status">{!settings || (settings.giphyKey && !attachments?.byId) ? 'Loading GIF…' : 'GIF unavailable.'}</span>
    {attachments?.failed?.has(attachment.id) && <> <button type="button" className={styles.replyTargetCancel} onClick={attachments.retry}>Retry GIF</button></>}
  </p>;
  if (failed) return <p className={styles.threadHint}>Attachment unavailable.</p>;
  if (attachment.type.startsWith('video/')) {
    return <div className={styles.attachment}>
      <video src={src} controls playsInline preload="none" aria-label={'Video attached to ' + thread.title} onError={() => setFailed(true)} />
    </div>;
  }
  return <>
    <button type="button" className={giphy ? `${styles.attachment} ${styles.gifAttachment}` : styles.attachment} aria-label="Open attached image" onClick={() => imageDialog.current.showModal()}>
      <img src={src} loading="lazy" alt={description} referrerPolicy="no-referrer" onError={() => setFailed(true)} />
    </button>
    <dialog ref={imageDialog} className={`${styles.dialog} ${styles.imageDialog}`} aria-label="Full-size image"
      onClick={event => { if (event.target === imageDialog.current) imageDialog.current.close(); }}>
      <button type="button" className={styles.secondary} onClick={() => imageDialog.current.close()}>Close image</button>
      <img src={src} loading="lazy" alt={description} referrerPolicy="no-referrer" />
      {giphy && <a className={styles.mediaCredit} href={'https://giphy.com/gifs/' + encodeURIComponent(attachment.id)} target="_blank" rel="noreferrer">View on GIPHY</a>}
    </dialog>
  </>;
}
