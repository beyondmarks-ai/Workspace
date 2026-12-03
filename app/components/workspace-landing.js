'use client';

import { useState } from 'react';
import Link from 'next/link';
import { course } from '../dashboard/system-design.mjs';
import { previewDashboardUrl } from './preview-session.mjs';
import styles from './workspace-landing.module.css';

const lessons = course.sessions.reduce((count, session) => count + session.lessons.length, 0);

function Brand() {
  return <Link className={styles.brand} href="/" aria-label="Workspace home"><span className={styles.brandMark} aria-hidden="true"><i/><i/><i/></span>Workspace</Link>;
}

export default function WorkspaceLanding({ account, onSignIn, onSignOut, accountError }) {
  const [all, setAll] = useState(false);
  const dashboard = previewDashboardUrl(account?.plan);
  return <div className={styles.page}>
    <a className={styles.skip} href="#curriculum">Skip to curriculum</a>
    <header className={styles.header}>
      <Brand/>
      <nav aria-label="Main navigation"><a href="#curriculum">Curriculum</a><a href="#tools">Study tools</a><Link href="/pricing">Pricing</Link></nav>
      {account ? <Link className={styles.login} href={dashboard}>My classroom <span aria-hidden="true">↗</span></Link> : <button className={styles.login} onClick={onSignIn} disabled={account === undefined}>Sign in <span aria-hidden="true">↗</span></button>}
    </header>
    <main>
      <section className={styles.hero} aria-labelledby="home-title">
        <div className={styles.intro}>
          <p className={styles.byline}>Beyond Marks Academy</p>
          <h1 id="home-title">How does the <em>internet</em> work?</h1>
          <p className={styles.lede}>Follow a request from your browser to a database. Study the systems behind the apps you use, then design one of your own.</p>
          <div className={styles.actions}><a className={styles.primary} href="#curriculum">Explore the curriculum <span aria-hidden="true">↓</span></a>{account && <Link href={dashboard}>Continue learning ↗</Link>}</div>
        </div>
        <div className={styles.bookShelf}>
          <div className={styles.book}>
            <div className={styles.cover}><span>Beyond Marks Academy</span><strong>System<br/><em>Design</em></strong><span>Masterclass</span></div>
            <div className={styles.photo} role="img" aria-label="Library shelves filled with books"/>
            <div className={styles.bookFoot}><span>{course.sessions.length} sessions</span><span>{lessons} lessons</span></div>
          </div>
        </div>
      </section>
      <section id="curriculum" className={styles.curriculum} aria-labelledby="course-title">
        <div className={styles.sectionTitle}><h2 id="course-title">Inside the curriculum</h2><span>{lessons} lessons</span></div>
        <div className={styles.sessions}>{(all ? course.sessions : course.sessions.slice(0,4)).map(session =>
          <details key={session.id} className={styles.session}><summary><span className={styles.number}>{String(session.number).padStart(2,'0')}</span><span><strong>{session.title}</strong><small>{session.companies.join(' · ')}</small></span><i aria-hidden="true">+</i></summary>
            <ol start={session.lessons[0].number}>{session.lessons.map(lesson=><li key={lesson.id}>{lesson.title}</li>)}</ol>
          </details>)}</div>
        <button className={styles.more} aria-expanded={all} onClick={()=>setAll(!all)}>{all ? 'Show fewer sessions' : `Show all ${course.sessions.length} sessions`}</button>
      </section>
      <section className={styles.tools} id="tools" aria-labelledby="tools-title"><h2 id="tools-title">On your study desk</h2>
        <div><Link href="/dashboard/projects"><strong>Project studio <span aria-hidden="true">↗</span></strong><p>Choose a project brief and work through a design of your own.</p></Link>
        <Link href="/dashboard/notes"><strong>PDF notes <span aria-hidden="true">↗</span></strong><p>Ask questions about your reading and return to the page behind each answer.</p></Link></div>
      </section>
    </main>
    <footer className={styles.footer}><Brand/><nav aria-label="Footer navigation"><Link href="/pricing">Learning plans</Link><Link href="/privacy-policy">Privacy</Link>{account && <button onClick={onSignOut}>Sign out</button>}</nav>{accountError && <p role="alert">{accountError}</p>}</footer>
  </div>;
}
