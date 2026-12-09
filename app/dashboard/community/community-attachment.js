'use client';

import { useRef, useState } from 'react';
import styles from './community.module.css';

export const attachmentTypes = 'image/jpeg,image/png,image/gif,image/webp,video/mp4,video/webm';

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
  const attachment = thread.attachment;
  if (!attachment) return null;
  const src = '/api/community?media=' + encodeURIComponent(thread.id);
  if (failed) return <p className={styles.threadHint}>Attachment unavailable.</p>;
  if (attachment.type.startsWith('video/')) {
    return <div className={styles.attachment}>
      <video src={src} controls playsInline preload="none" aria-label={'Video attached to ' + thread.title} onError={() => setFailed(true)} />
    </div>;
  }
  return <>
    <button type="button" className={styles.attachment} aria-label="Open attached image" onClick={() => imageDialog.current.showModal()}>
      <img src={src} loading="lazy" alt={'Image attached to ' + thread.title} onError={() => setFailed(true)} />
    </button>
    <dialog ref={imageDialog} className={`${styles.dialog} ${styles.imageDialog}`} aria-label="Full-size image"
      onClick={event => { if (event.target === imageDialog.current) imageDialog.current.close(); }}>
      <button type="button" className={styles.secondary} onClick={() => imageDialog.current.close()}>Close image</button>
      <img src={src} loading="lazy" alt={'Image attached to ' + thread.title} />
    </dialog>
  </>;
}
