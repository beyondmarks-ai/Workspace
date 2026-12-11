'use client';

import { useEffect, useRef, useState } from 'react';
import 'video.js/dist/video-js.css';
import styles from './player.module.css';

function ViewerMark({ watermark }) {
  const [position, setPosition] = useState(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    let hide, next;
    let spot = Math.floor(Math.random() * 3);
    function show() {
      setPosition(spot);
      setVisible(true);
      hide = window.setTimeout(() => setVisible(false), 5000);
      next = window.setTimeout(() => {
        spot = (spot + 1 + Math.floor(Math.random() * 2)) % 3;
        show();
      }, 30000 + Math.floor(Math.random() * 30001));
    }
    show();
    return () => { window.clearTimeout(hide); window.clearTimeout(next); };
  }, []);

  return <div aria-hidden="true" className={styles.watermark}>
    <span className={styles.viewerId}>{watermark.viewerId}</span>
    {visible && <span className={styles.stamp} data-position={position}>
      {[watermark.email, watermark.phone, watermark.viewerId].filter(Boolean).join(' · ')}
    </span>}
  </div>;
}

function Video({ source, title, position, onError }) {
  const host = useRef(null);
  const failed = useRef(onError);
  failed.current = onError;

  useEffect(() => {
    let disposed = false;
    let player;
    import('video.js').then(({ default: videojs }) => {
      if (disposed) return;
      const video = document.createElement('video');
      video.className = 'video-js vjs-big-play-centered';
      video.setAttribute('aria-label', title);
      video.setAttribute('playsinline', '');
      video.setAttribute('disablepictureinpicture', '');
      video.setAttribute('disableremoteplayback', '');
      video.setAttribute('controlslist', 'nodownload noremoteplayback nofullscreen');
      host.current.replaceChildren(video);
      player = videojs(video, {
        controls: true, playsinline: true, preload: 'metadata', fluid: false,
        disablePictureInPicture: true, enableDocumentPictureInPicture: false,
        html5: { nativeControlsForTouch: false },
        sources: [{ src: source, type: 'application/x-mpegURL' }],
        playbackRates: [0.75, 1, 1.25, 1.5, 2],
        userActions: { hotkeys: { fullscreenKey: () => false } },
        controlBar: { children: ['playToggle', 'volumePanel', 'currentTimeDisplay', 'progressControl',
          'durationDisplay', 'audioTrackButton', 'subsCapsButton', 'playbackRateMenuButton'] },
      });
      player.one('loadedmetadata', () => {
        if (position.current > 0 && position.current < player.duration()) player.currentTime(position.current);
      });
      player.on('timeupdate', () => { position.current = player.currentTime(); });
      player.on('error', () => failed.current());
    }).catch(() => { if (!disposed) failed.current(); });
    return () => { disposed = true; player?.dispose(); };
  }, [source, title, position]);

  return <div className={styles.videoHost} ref={host} />;
}

export default function AcademyPlayer({ lesson, title }) {
  const [playback, setPlayback] = useState(null);
  const [problem, setProblem] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const frame = useRef(null);
  const position = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    let validUntil = 0;
    async function authorize() {
      try {
        const response = await fetch('/api/academy/video/' + lesson, {
          method: 'POST', cache: 'no-store', signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok) throw Object.assign(new Error(data.error), { status: response.status });
        if (controller.signal.aborted) return;
        setPlayback(data);
        validUntil = Date.now() + data.expiresInSeconds * 1000;
        timer = window.setTimeout(authorize, data.renewInSeconds * 1000);
      } catch (error) {
        if (controller.signal.aborted) return;
        if ((!error.status || error.status >= 500) && Date.now() + 10000 < validUntil) {
          timer = window.setTimeout(authorize, 10000);
          return;
        }
        setPlayback(null);
        setProblem(error.status ? error.message : 'The recording could not load. Try again.');
      }
    }
    void authorize();
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [lesson, attempt]);

  useEffect(() => {
    const update = () => setExpanded(document.fullscreenElement === frame.current);
    const escape = event => { if (event.key === 'Escape' && !document.fullscreenElement) setExpanded(false); };
    document.addEventListener('fullscreenchange', update);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('fullscreenchange', update);
      document.removeEventListener('keydown', escape);
    };
  }, []);

  async function toggleScreen() {
    if (document.fullscreenElement === frame.current) {
      await document.exitFullscreen();
    } else if (expanded) {
      setExpanded(false);
    } else {
      try {
        if (frame.current.requestFullscreen) await frame.current.requestFullscreen();
        else setExpanded(true);
      } catch {
        setExpanded(true);
      }
    }
  }

  return <section ref={frame} className={styles.frame} data-expanded={expanded || undefined} aria-label="Lesson video player">
    {playback && !problem ? <>
      <Video source={playback.source} title={title} position={position} onError={() => setProblem('Playback was interrupted. Try again to resume.')} />
      <ViewerMark watermark={playback.watermark} />
      <button type="button" className={styles.screenButton} onClick={toggleScreen} aria-pressed={expanded}>
        {expanded ? 'Exit full screen' : 'Full screen'}
      </button>
    </> : <div className={styles.status}>
      <p role={problem ? 'alert' : 'status'}>{problem || 'Preparing your recording…'}</p>
      {problem && <div className={styles.actions}>
        <button type="button" onClick={() => { setPlayback(null); setProblem(''); setAttempt(value => value + 1); }}>Try again</button>
        {expanded && <button type="button" onClick={toggleScreen}>Exit full screen</button>}
      </div>}
    </div>}
  </section>;
}
