import { PricingOrnaments } from '../components/PricingBackdrop';
import ClassSpotlight from './class-spotlight';
import { course, teachingFormat } from './system-design.mjs';
import StudentWelcome from './model-card';
import './model-card.css';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { authCookie, getAccount } from '../../lib/auth-proxy.mjs';

export const metadata = { title: 'Your classroom — Flowcus' };

export default async function Dashboard() {
  const account = await getAccount((await cookies()).get(authCookie)?.value);
  if (!account) redirect('/?signin=1');
  const session = course.sessions[0];
  return <main className="classroom-page" aria-label="Student dashboard">
    <PricingOrnaments />
    <StudentWelcome account={account}/>
    <ClassSpotlight courseTitle={course.title} sessionTitle={session.title} count={session.lessons.length}
      lessons={session.lessons.slice(0, 3)} companies={session.companies}
      duration={course.lessonMinutes.join('–')} format={teachingFormat}/>
  </main>;
}
