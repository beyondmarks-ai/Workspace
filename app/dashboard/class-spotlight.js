'use client';

import { useRef, useState } from 'react';
import styles from './class-spotlight.module.css';

const number = value => String(value).padStart(2, '0');

export default function ClassSpotlight({ courseTitle, sessionTitle, count, lessons, companies, duration, format }) {
  const [featured, ...upcoming] = lessons;
  const [selected, setSelected] = useState(featured);
  const dialog = useRef(null);

  function showOutline(lesson) {
    setSelected(lesson);
    dialog.current.showModal();
  }

  return <section className={styles.section} aria-labelledby="spotlight-title">
    <p className={styles.meta}>{courseTitle}</p>
    <h2 id="spotlight-title" className={styles.title}>Your next class</h2>
    <p className={styles.sub}>{sessionTitle} · {count} classes</p>
    <article className={styles.hero}>
      <p className={styles.meta}>Class {number(featured.number)} · {duration} min</p>
      <h3>{featured.title}</h3>
      <button onClick={() => showOutline(featured)}>View class outline <span aria-hidden="true">→</span></button>
    </article>
    <div className={styles.next}>{upcoming.map(lesson =>
      <button key={lesson.id} onClick={() => showOutline(lesson)}>
        <small>{number(lesson.number)}</small>{lesson.title}<b aria-hidden="true">↗</b>
      </button>
    )}</div>
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="spotlight-outline-title">
      <button className={styles.close} onClick={() => dialog.current.close()} aria-label="Close class outline">×</button>
      <p className={styles.meta}>Class {number(selected.number)} · {duration} min</p>
      <h2 id="spotlight-outline-title">{selected.title}</h2>
      <p>{sessionTitle} · {companies.join(' / ')}</p>
      <h3>Class format</h3>
      <ul>{format.map(step => <li key={step}>{step}</li>)}</ul>
    </dialog>
  </section>;
}
