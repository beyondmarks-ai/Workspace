'use client';

import { useEffect, useRef, useState } from 'react';
import 'video.js/dist/video-js.css';
import styles from './player.module.css';

const trialNotes = '/player/final-trial-notes.pdf';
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
      if (!videojs.getComponent('ClassroomAudioButton')) {
        const AudioTrackButton = videojs.getComponent('AudioTrackButton');
        const MenuItem = videojs.getComponent('MenuItem');
        class ClassroomAudioButton extends AudioTrackButton {
          createItems() {
            const items = super.createItems();
            this.hideThreshold_ = 0;
            return items.length ? items : [new MenuItem(this.player(), {
              label: 'Original audio', selectable: true, selected: true
            })];
          }
        }
        videojs.registerComponent('ClassroomAudioButton', ClassroomAudioButton);
      }
      const element = document.createElement('video-js');
      element.classList.add('video-js');
      element.setAttribute('aria-label', source.title);
      mount.replaceChildren(element);
      player = videojs(element, {
        controls: true, playsinline: true, preload: 'auto', autoplay: false,
        sources: [{ src: localUrl || source.url, type: source.type || source.file?.type || 'video/mp4' }],
        playbackRates: [0.5, 0.75, 1, 1.25, 1.5, 2],
        userActions: { hotkeys: true },
        bigPlayButton: false, inactivityTimeout: 0,
        controlBar: {
          children: ['playToggle', 'currentTimeDisplay', 'timeDivider', 'durationDisplay',
            'progressControl', 'volumePanel', 'classroomAudioButton', 'subsCapsButton', 'playbackRateMenuButton', 'fullscreenToggle'],
          volumePanel: { inline: false }
        }
      });
      const bar = player.getChild('controlBar').el();
      const reveal = document.createElement('button');
      reveal.type = 'button';
      reveal.className = styles.reveal;
      reveal.setAttribute('aria-label', 'Show playback controls');
      bar.append(reveal);
      let idleTimer;
      function wakeControls() {
        delete bar.dataset.resting;
        player.clearTimeout(idleTimer);
        if (!player.paused()) {
          idleTimer = player.setTimeout(() => { bar.dataset.resting = 'true'; }, 2500);
        }
      }
      reveal.onclick = () => {
        wakeControls();
        player.userActive(true);
        player.controlBar.playToggle.focus();
      };
      player.on(['play', 'pause', 'ended', 'pointermove', 'pointerdown', 'pointerup', 'keydown', 'focusin'], wakeControls);
      player.on('error', () => setError(localUrl
        ? 'This file could not be played. Choose an MP4 supported by your browser.'
        : source.title === 'Audio track demo' ? 'The audio demo could not load. Refresh the page or choose a video.'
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
    if (new URLSearchParams(location.search).get('demo') === 'audio') {
      setSource({ url: '/player/audio-demo.m3u8', type: 'application/x-mpegURL', title: 'Audio track demo' });
    } else if (signature.has('sig') && new URLSearchParams(location.search).get('trial') === 'languages') {
      setSource({
        url: new URL('trial-audio/v1/master.m3u8', trialUrl).href + '?' + signature,
        type: 'application/x-mpegURL', title: 'Final trial', notes: trialNotes
      });
    } else if (signature.has('sig')) setSource({ url: trialUrl + '?' + signature, title: 'Final trial', notes: trialNotes });
  }, []);

  const changeVideo = source && <button className={styles.change} onClick={() => input.current.click()}>Change video</button>;
  return <section>
    <div className={styles.heading}>
      <div className={styles.lessonHeading}>
        <p>Classroom player preview</p>
        <h1>{source?.title || 'Video player'}</h1>
      </div>
      <input type="file" accept="video/*,.mp4" ref={input} hidden aria-label="Choose a video" onChange={event => {
        const file = event.target.files?.[0];
        if (file) setSource({ file, title: file.name.replace(/\.[^.]+$/, '') || file.name });
        event.target.value = '';
      }} />
      {source?.notes ? <a className={styles.download} href={source.notes} download>
      <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3v11m-4-4 4 4 4-4M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
      </svg>
      Download notes
    </a> : changeVideo}
    </div>
    {source ? <IslandPlayer source={source} /> : <div className={styles.empty}>
      <button onClick={() => input.current.click()}>Choose video <span aria-hidden="true">→</span></button>
      <p>Play a video from your device.</p>
    </div>}
    {source?.notes && <div className={styles.playerFooter}>{changeVideo}</div>}
    {!source?.type && <p><a className={styles.demo} href="?demo=audio">Try a video with multiple audio tracks</a></p>}
  </section>;
}
