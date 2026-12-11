'use client';

import { useEffect, useRef, useState } from 'react';
import { classroomControlBar, classroomPlaybackRates, installClassroomControls } from '../../classroom-video';
import classroomStyles from '../../classroom-video.module.css';
import { watermarkPosition } from '../../../../lib/academy-video-timing.mjs';
import styles from './player.module.css';

function ViewerMark({ watermark, position }) {
  return <div aria-hidden="true" className={styles.watermark}>
    <span className={styles.viewerId}>{watermark.viewerId}</span>
    {position !== null && <div key={position} className={styles.stamp} data-position={position}>
      <span>Email {watermark.email ?? 'unavailable'}</span>
      <span>Phone {watermark.phone ?? 'unavailable'}</span>
      <span>{watermark.viewerId}</span>
    </div>}
  </div>;
}

function Video({ source, title, position, setMark, onError, expanded, onFullscreen }) {
  const host = useRef(null);
  const failed = useRef(onError);
  failed.current = onError;
  const screen = useRef(null);
  const fullscreen = useRef(onFullscreen);
  fullscreen.current = onFullscreen;
  const fullscreenState = useRef(expanded);
  fullscreenState.current = expanded;

  useEffect(() => { screen.current?.setExpanded(expanded); }, [expanded]);

  useEffect(() => {
    let disposed = false;
    let player;
    import('video.js').then(({ default: videojs }) => {
      if (disposed) return;
      const video = document.createElement('video');
      video.className = 'video-js';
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
        playbackRates: classroomPlaybackRates,
        userActions: { hotkeys: { fullscreenKey: () => false } },
        bigPlayButton: false, inactivityTimeout: 0,
        controlBar: classroomControlBar(videojs, () => { void fullscreen.current(); }),
      });
      installClassroomControls(player);
      screen.current = player.getChild('controlBar').getChild('classroomFullscreenButton');
      screen.current.setExpanded(fullscreenState.current);
      player.one('loadedmetadata', () => {
        if (position.current > 0 && position.current < player.duration()) player.currentTime(position.current);
      });
      player.on(['timeupdate', 'seeked'], () => {
        position.current = player.currentTime();
        setMark(watermarkPosition(position.current));
      });
      player.on('error', () => failed.current());
    }).catch(() => { if (!disposed) failed.current(); });
    return () => { disposed = true; screen.current = null; player?.dispose(); };
  }, [source, title, position, setMark]);

  return <div className={styles.videoHost + ' ' + classroomStyles.surface} ref={host} />;
}

export default function AcademyPlayer({ lesson, title }) {
  const [playback, setPlayback] = useState(null);
  const [problem, setProblem] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [mark, setMark] = useState(0);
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
      <Video source={playback.source} title={title} position={position} setMark={setMark}
        onError={() => setProblem('Playback was interrupted. Try again to resume.')}
        expanded={expanded} onFullscreen={toggleScreen} />
      <ViewerMark watermark={playback.watermark} position={mark} />
    </> : <div className={styles.status}>
      <p role={problem ? 'alert' : 'status'}>{problem || 'Preparing your recording…'}</p>
      {problem && <div className={styles.actions}>
        <button type="button" onClick={() => { setPlayback(null); setProblem(''); setAttempt(value => value + 1); }}>Try again</button>
        {expanded && <button type="button" onClick={toggleScreen}>Exit full screen</button>}
      </div>}
    </div>}
  </section>;
}
