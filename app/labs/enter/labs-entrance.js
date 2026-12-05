'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

export default function LabsEntrance() {
  const video = useRef(null);
  const enter = useRef(null);
  const [finished, setFinished] = useState(false);
  useEffect(() => {
    if (finished) {
      if (document.activeElement === document.body) enter.current?.focus({preventScroll:true});
      return;
    }
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let active = true;
    const finish = () => { if (active) setFinished(true); };
    if (motion.matches) { finish(); return; }
    const player = video.current;
    player.src = '/labs/entrance.mp4';
    player.playbackRate = 0.8;
    player.play().catch(finish);
    const timer = setTimeout(finish, 10000);
    motion.addEventListener('change', finish);
    return () => {
      active = false;
      clearTimeout(timer);
      motion.removeEventListener('change', finish);
      player.pause();
    };
  }, [finished]);
  return <main className="labs-entrance" data-ready={finished} aria-label="Beyond Marks Presents Labs">
    <div className="labs-entrance-stage">
      {finished
        ? <img src="/labs/entrance-finish.webp" width="960" height="540" alt="Labs emblem"/>
        : <video ref={video} poster="/labs/entrance-start.webp" muted playsInline aria-hidden="true" onEnded={() => setFinished(true)} onError={() => setFinished(true)}/>}
    </div>
    {finished ? <div className="labs-entrance-actions">
      <h1><small>Beyond Marks Presents</small>Labs</h1>
      <Link ref={enter} replace href="/dashboard/labs">Enter <span aria-hidden="true">→</span></Link>
    </div> : <button className="labs-intro-skip" onClick={() => setFinished(true)}>Skip animation</button>}
    <noscript><a href="/dashboard/labs">Enter Labs</a></noscript>
  </main>;
}
