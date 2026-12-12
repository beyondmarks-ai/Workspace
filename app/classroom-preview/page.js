import Link from 'next/link';
import { PricingOrnaments } from '../components/PricingBackdrop';
import ClassSpotlight from '../dashboard/class-spotlight';
import { course, teachingFormat } from '../dashboard/system-design.mjs';
import '../dashboard/model-card.css';

export const metadata = { title: 'Classroom preview · Beyond Marks Academy' };

export default function ClassroomPreview() {
  return <main className="classroom-page" aria-label="Classroom preview">
    <PricingOrnaments />
    <section className="classroom-preview-notice" aria-labelledby="preview-heading">
      <h1 id="preview-heading">Classroom preview</h1>
      <p>Read all 120 outlines and try the sample player without spending credits. Academy recordings are published as they become available.</p>
      <Link href="/pricing?access=required">Compare course plans</Link>
    </section>
    <ClassSpotlight course={course} format={teachingFormat} demoHref="/classroom-preview/player" />
  </main>;
}
