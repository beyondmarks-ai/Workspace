import { useRef, useState } from 'react';
import styles from './class-catalog.module.css';

const pageSize = 6;
const colors = ['#4a5c56', '#614d3f', '#4b4d60', '#6d5840', '#425858', '#67524f'];
const pad = value => String(value).padStart(2, '0');

export default function ClassCatalog({ course, duration, recordings, showOutline }) {
  const [sessionIndex, setSessionIndex] = useState(0);
  const [start, setStart] = useState(0);
  const heading = useRef(null);
  const session = course.sessions[sessionIndex];
  const visible = session.lessons.slice(start, start + pageSize);

  function changePage(nextStart) {
    setStart(nextStart);
    heading.current.focus({ preventScroll: true });
    heading.current.scrollIntoView({ block: 'start' });
  }

  return <section className={styles.catalog} aria-labelledby="catalog-title">
    <div className={styles.header}>
      <div><p className={styles.label}>{course.title}</p><h2 ref={heading} id="catalog-title" tabIndex={-1}>All classes</h2></div>
      <select aria-label="Choose a class session" value={sessionIndex} onChange={event => {
        setSessionIndex(Number(event.target.value));
        setStart(0);
      }}>{course.sessions.map((item, index) => <option key={item.id} value={index}>{item.title}</option>)}</select>
    </div>
    <div className={styles.grid}>{visible.map(lesson => {
      const art = (lesson.number - 1) % colors.length;
      return <button key={lesson.id} className={styles.card} onClick={() => showOutline(lesson, session)} aria-label={`View outline for class ${lesson.number}: ${lesson.title}`}>
        <span className={styles.thumb} style={{ backgroundColor: colors[art] }} aria-hidden="true">
          <svg viewBox="0 0 210 64"><use href={`/class-diagrams.svg#diagram-${art}`}/></svg>
        </span>
        <span className={styles.body}><small className={styles.label}>Class {pad(lesson.number)}</small>
          <strong>{lesson.title}</strong><span className={styles.info}><span>{duration} min</span><span>{recordings.includes(lesson.id) ? 'Recording available' : 'Outline only'} ↗</span></span>
        </span>
      </button>;
    })}</div>
    <div className={styles.footer}>
      <span aria-live="polite">Classes {pad(start + 1)}–{pad(start + visible.length)} of {session.lessons.length} in this session</span>
      <div>{start > 0 && <button onClick={() => changePage(start - pageSize)}>← Previous classes</button>}
        {start + pageSize < session.lessons.length && <button onClick={() => changePage(start + pageSize)}>More classes →</button>}</div>
    </div>
  </section>;
}
