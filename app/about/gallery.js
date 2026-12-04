'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import styles from './about.module.css';

export default function Gallery({ name, slides }) {
  const rail = useRef(null);
  const [active, setActive] = useState(0);
  const id = name.toLowerCase() + '-slides';

  function move(index) {
    const track = rail.current;
    const target = track.children[Math.max(0, Math.min(index, slides.length - 1))];
    track.scrollTo({ left: target.offsetLeft - track.firstElementChild.offsetLeft });
  }

  function sync() {
    const track = rail.current;
    const origin = track.firstElementChild.offsetLeft + track.scrollLeft;
    const positions = Array.from(track.children, slide => Math.abs(slide.offsetLeft - origin));
    setActive(positions.indexOf(Math.min(...positions)));
  }

  function navigate(event) {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      move(active + (event.key === 'ArrowRight' ? 1 : -1));
    }
  }

  return <div className={styles.gallery} role="region" aria-label={name + ' screenshots'} aria-roledescription="carousel">
    <div id={id} ref={rail} className={styles.rail} tabIndex={0} aria-label={name + ' slides'} onKeyDown={navigate} onScroll={sync}>
      {slides.map(([file, caption, alt]) => <figure key={file}>
        <Image src={'/about/' + file + '.webp'} alt={alt} width={1280} height={760} sizes="(max-width: 660px) 90vw, (max-width: 1400px) 66vw, 900px"/>
        <figcaption>{caption}</figcaption>
      </figure>)}
    </div>
    <div className={styles.controls}>
      <span aria-live="polite">{active + 1} / {slides.length}</span>
      <button type="button" aria-controls={id} aria-label={'Previous ' + name + ' screenshot'} disabled={active === 0} onClick={() => move(active - 1)}>←</button>
      <button type="button" aria-controls={id} aria-label={'Next ' + name + ' screenshot'} disabled={active === slides.length - 1} onClick={() => move(active + 1)}>→</button>
    </div>
  </div>;
}
