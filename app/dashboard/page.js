import PhoneProfile from '../components/PhoneProfile';
import { needsPhoneName } from '../components/phone-profile.mjs';
import EmailReminder from '../components/EmailReminder';
import Link from 'next/link';
import { PricingOrnaments } from '../components/PricingBackdrop';
import ClassSpotlight from './class-spotlight';
import { course, teachingFormat } from './system-design.mjs';
import StudentWelcome from './model-card';
import CreditGuide from './credit-guide';
import './model-card.css';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { authCookie, getAccount } from '../../lib/auth-proxy.mjs';

import { availableAcademyRecordings, canWatchAcademyRecording } from '../../lib/academy-video.mjs';

export const metadata = { title: 'Your classroom — Beyond Marks Academy' };

export default async function Dashboard() {
  const account = await getAccount((await cookies()).get(authCookie)?.value);
  if (!account) redirect('/?signin=1');
  if (needsPhoneName(account)) return <PhoneProfile account={account} />;
  return <main className="classroom-page" aria-label="Student dashboard">
    <PricingOrnaments />
    <StudentWelcome account={account}/>
    <CreditGuide accountId={account.id}/>
    {account.verifiedPhone && !account.email && <EmailReminder />}
    {!account.academyAccess && <section className="classroom-preview-notice" aria-label="Course access">
      <p>You’re in the classroom preview. Read the outlines and try the player demo now.</p>
      <Link href="/pricing?access=required">Choose a course plan</Link>
    </section>}
    <ClassSpotlight course={course} format={teachingFormat}
      recordings={canWatchAcademyRecording(account) ? availableAcademyRecordings() : []} />
  </main>;
}
