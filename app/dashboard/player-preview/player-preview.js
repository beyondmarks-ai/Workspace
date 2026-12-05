'use client';

import { useEffect, useRef, useState } from 'react';
import 'video.js/dist/video-js.css';
import styles from './player.module.css';

const trialUrl = 'https://astra617db5store.blob.core.windows.net/workspace-player-preview/final-trial.mp4';

function IslandPlayer({ source }) {
  const host = useRef(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let disposed = false;
    let player;
    const localUrl = source.file && URL.createObjectURL(source.file);
    const mount = host.current;
    setError('');
    import('video.js').then(({ default: videojs }) => {
      if (disposed) return;
      const element = document.createElement('video-js');
      element.classList.add('video-js');
      element.setAttribute('aria-label', source.title);
      mount.replaceChildren(element);
      player = videojs(element, {
        controls: true, playsinline: true, preload: 'auto', autoplay: false,
        sources: [{ src: localUrl || source.url, type: source.file?.type || 'video/mp4' }],
        playbackRates: [0.5, 0.75, 1, 1.25, 1.5, 2],
        userActions: { hotkeys: true },
        bigPlayButton: false,
        controlBar: {
          children: ['playToggle', 'currentTimeDisplay', 'timeDivider', 'durationDisplay',
            'progressControl', 'volumePanel', 'subsCapsButton', 'playbackRateMenuButton', 'fullscreenToggle'],
          volumePanel: { inline: false }
        }
      });
      player.on('error', () => setError(localUrl
        ? 'This file could not be played. Choose an MP4 supported by your browser.'
        : 'The trial link may have expired. Choose final trial.mp4 from your device to continue.'));
    }).catch(() => {
      if (!disposed) setError('The player could not load. Refresh the page to try again.');
    });
    return () => {
      disposed = true;
      player?.dispose();
      if (localUrl) URL.revokeObjectURL(localUrl);
    };
  }, [source]);

  return <>
    <div className={styles.screen} ref={host} />
    {error && <p role="alert" className={styles.error}>{error}</p>}
  </>;
}

export default function PlayerPreview() {
  const [source, setSource] = useState(null);
  const input = useRef(null);
  useEffect(() => {
    // Review links carry a read-only Azure signature in the fragment, outside page requests.
    const signature = new URLSearchParams(window.location.hash.slice(1));
    if (signature.has('sig')) setSource({ url: trialUrl + '?' + signature, title: 'Final trial' });
  }, []);

  return <section>
    <div className={styles.heading}>
      <div><p>Classroom player preview</p><h1>{source?.title || 'Video player'}</h1></div>
      <input type="file" accept="video/*,.mp4" ref={input} hidden aria-label="Choose a video" onChange={event => {
        const file = event.target.files?.[0];
        if (file) setSource({ file, title: file.name.replace(/\.[^.]+$/, '') || file.name });
        event.target.value = '';
      }} />
      {source && <button className={styles.change} onClick={() => input.current.click()}>Change video</button>}
    </div>
    {source ? <IslandPlayer source={source} /> : <div className={styles.empty}>
      <button onClick={() => input.current.click()}>Choose video <span aria-hidden="true">→</span></button>
      <p>Play a video from your device.</p>
    </div>}
  </section>;
}
