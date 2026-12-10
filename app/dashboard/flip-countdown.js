'use client';

import { useEffect, useState } from 'react';
import './flip-countdown.css';

export default function FlipCountdown({ expires, serverNow, label, className, showHours = false, onElapsed }) {
  const [now, setNow] = useState(null);
  useEffect(() => {
    const offset = Number.isFinite(serverNow) ? serverNow - Date.now() : 0;
    const tick = () => setNow(Date.now() + offset);
    tick();
    const timer = window.setInterval(tick, 1000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [serverNow]);

  const seconds = now === null ? null : Math.max(0, Math.ceil((expires - now) / 1000));
  useEffect(() => {
    if (seconds === 0 && onElapsed) {
      const timer = window.setTimeout(onElapsed, 500);
      return () => window.clearTimeout(timer);
    }
  }, [seconds, expires, onElapsed]);

  const minutes = Math.floor(seconds / 60);
  const parts = [
    ['Minutes', showHours ? minutes % 60 : minutes],
    ['Seconds', seconds % 60],
  ];
  if (showHours) parts.unshift(['Hours', Math.floor(seconds / 3600)]);
  const time = seconds === null ? '' : parts.map(([unit, value]) => `${value} ${unit.toLowerCase()}`).join(', ');
  return <div className={`flip-countdown ${className}`} role="timer" aria-label={time ? `${label}: ${time}` : label}>
    {parts.map(([unit, value]) => {
      const digits = seconds === null ? '--' : String(value).padStart(2, '0');
      return <div className="flip-countdown-unit" key={unit} aria-hidden="true">
        <strong className="flip-countdown-face" key={digits} data-digits={digits}>{digits}</strong>
        <span>{unit}</span>
      </div>;
    })}
  </div>;
}
