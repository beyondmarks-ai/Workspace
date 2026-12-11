import Link from 'next/link';
import { cookies } from 'next/headers';
import { notFound, redirect } from 'next/navigation';
import { authCookie, getAccount } from '../../../../lib/auth-proxy.mjs';
import { availableAcademyRecordings, canWatchAcademyRecording } from '../../../../lib/academy-video.mjs';
import { course } from '../../system-design.mjs';
import AcademyPlayer from './player';
import styles from './player.module.css';

export const metadata = { title: 'Academy lesson · Beyond Marks', robots: { index: false, follow: false } };

export default async function WatchLesson({ params }) {
  const { lesson: id } = await params;
  if (!availableAcademyRecordings().includes(id)) notFound();
  const lesson = id === 'demo' ? { id, title: 'Academy video demo' }
    : course.sessions.flatMap(session => session.lessons).find(item => item.id === id);
  if (!lesson) notFound();
  const account = await getAccount((await cookies()).get(authCookie)?.value);
  if (!account) redirect('/?signin=1');
  if (!canWatchAcademyRecording(account)) redirect('/pricing?access=required');
  return <main className={styles.page}>
    <div className={styles.content}>
      <nav aria-label="Lesson navigation"><Link href="/dashboard">← Back to classroom</Link></nav>
      <header className={styles.heading}>
        <p>{lesson.number ? 'Class ' + String(lesson.number).padStart(2, '0') : 'Protected preview'} · {course.title}</p>
        <h1>{lesson.title}</h1>
      </header>
      <AcademyPlayer lesson={lesson.id} title={lesson.title} />
      <p className={styles.caption}>This recording is watermarked with a masked account identifier.</p>
    </div>
  </main>;
}
