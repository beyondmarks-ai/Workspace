'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import paths from './particle-paths';

export default function LabsEntrance() {
  const canvas = useRef(null);
  const skip = useRef(false);
  const skipButton = useRef(null);
  const moveFocus = useRef(false);
  const enter = useRef(null);
  const [finished, setFinished] = useState(false);
  useEffect(() => {
    const ctx = canvas.current.getContext('2d', {alpha:false});
    if (!ctx) { setFinished(true); return; }
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const coords = new Uint16Array(Uint8Array.from(atob(paths), ch => ch.charCodeAt(0)).buffer);
    const count = coords.length / 4;
    const start = performance.now();
    let frame, last = -Infinity, revealed = false;
    function draw(now) {
      if (!motion.matches) frame = requestAnimationFrame(draw);
      if (!motion.matches && now-last < 30) return;
      last = now;
      if (motion.matches) skip.current = true;
      const t = skip.current ? 1 : Math.min(1, Math.max(0,(now-start-360)/2050));
      const blend = t*t*(3-2*t);
      const curl = Math.sin(blend*Math.PI);
      const phase = motion.matches ? 0 : (now-start)/1000;
      ctx.fillStyle = '#000';
      ctx.fillRect(0,0,960,540);
      for (let tone=0;tone<8;tone++) {
        const light = 0.24 + tone*0.103;
        ctx.fillStyle = `rgb(${(106+143*blend)*light} ${(177+67*blend)*light} ${(231+9*blend)*light})`;
        const size = 0.96+tone*0.14;
        for (let i=Math.floor(count*tone/8);i<Math.floor(count*(tone+1)/8);i++) {
          const j=i*4, x=coords[j], y=coords[j+1];
          const drift = Math.sin(i*2.4+phase*1.5);
          const px = x+(coords[j+2]-x)*blend + curl*((y-270)*0.52+16*drift) + drift*1.35;
          const py = y+(coords[j+3]-y)*blend - curl*(x-480)*0.28 + Math.cos(i+phase)*1.35;
          ctx.fillRect(px,py,size,size);
        }
      }
      if (t===1 && !revealed) {
        revealed = true;
        moveFocus.current = document.activeElement === skipButton.current;
        setFinished(true);
      }
    }
    function restart() { cancelAnimationFrame(frame); last=-Infinity; draw(performance.now()); }
    restart();
    motion.addEventListener('change', restart);
    return () => {
      cancelAnimationFrame(frame);
      motion.removeEventListener('change', restart);
    };
  }, []);
  useEffect(() => {
    if (finished && moveFocus.current) enter.current?.focus({preventScroll:true});
  }, [finished]);
  return <main className="labs-entrance" data-ready={finished} aria-label="Beyond Marks Presents Labs">
    <div className="labs-entrance-stage">
      <canvas ref={canvas} width="960" height="540" role="img" aria-label="Particle spiral forming the Labs emblem"/>
    </div>
    {finished ? <div className="labs-entrance-actions">
      <p>Beyond Marks Presents</p>
      <h1>Labs</h1>
      <Link ref={enter} replace href="/dashboard/labs">Enter <span aria-hidden="true">→</span></Link>
    </div> : <button ref={skipButton} className="labs-intro-skip" onClick={() => { skip.current = true; }}>Skip animation</button>}
    <noscript><a href="/dashboard/labs">Enter Labs</a></noscript>
  </main>;
}
