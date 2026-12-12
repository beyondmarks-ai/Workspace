'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import ClassCatalog from './class-catalog';
import styles from './class-spotlight.module.css';

const number = value => String(value).padStart(2, '0');

export default function ClassSpotlight({ course, format, recordings = [], demoHref = '/dashboard/player-preview?demo=audio' }) {
  const session = course.sessions[0];
  const [featured, ...upcoming] = session.lessons.slice(0, 3);
  const duration = course.lessonMinutes.join('–');
  const [selected, setSelected] = useState({ lesson: featured, session });
  const dialog = useRef(null);

  function showOutline(lesson, sourceSession = session) {
    setSelected({ lesson, session: sourceSession });
    dialog.current.showModal();
  }

  return <section className={styles.section} aria-labelledby="spotlight-title">
    <p className={styles.meta}>{course.title}</p>
    <h2 id="spotlight-title" className={styles.title}>Your next class</h2>
    <p className={styles.sub}>{session.title} · {session.lessons.length} classes</p>
    <p className={styles.sub}>{!recordings.some(id => id !== 'demo') && 'Recordings are in development. '}
      {recordings.includes('demo')
        ? <Link href="/dashboard/watch/demo">Try the protected video demo</Link>
        : <Link href={demoHref}>Try the video player demo</Link>}.
    </p>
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
    <ClassCatalog course={course} duration={duration} recordings={recordings} showOutline={showOutline}/>
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="spotlight-outline-title">
      <button className={styles.close} onClick={() => dialog.current.close()} aria-label="Close class outline">×</button>
      <p className={styles.meta}>Class {number(selected.lesson.number)} · {duration} min</p>
      <h2 id="spotlight-outline-title">{selected.lesson.title}</h2>
      <p>{selected.session.title} · {selected.session.companies.join(' / ')}</p>
      {recordings.includes(selected.lesson.id)
        ? <p><Link href={'/dashboard/watch/' + selected.lesson.id}>Watch recording</Link></p>
        : <p>Outline available. Recording unavailable in this classroom.</p>}
      <h3>Class format</h3>
      <ul>{format.map(step => <li key={step}>{step}</li>)}</ul>
    </dialog>
  </section>;
}
