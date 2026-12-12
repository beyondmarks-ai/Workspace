import Link from "next/link";
import PlanActions from "./PlanActions";
import PlanInfo from "./PlanInfo";
import PricingBackdrop from "../components/PricingBackdrop";
import { academyPlans, dailyCreditLabel, planPeriod, planPrice, planCreditReset, planCreditExample } from "../../lib/academy-plans.mjs";
import { availableAcademyRecordings } from "../../lib/academy-video.mjs";

export const metadata = {
  title: "Pricing — Beyond Marks Online",
};

const descriptions = {
  classes: 'Explore the system design classroom.',
  interactive: 'Explore class topics with Atlas and Alter.',
  'all-access': 'Get a higher allowance for AI and API use.',
};

const classroom = ['120 system design outlines', 'Explore web fundamentals, distributed systems and practical examples.'];
const learningTools = [
  ['Atlas workflows and Alter chat', 'Map concepts in Atlas or use unlocked models in Alter. Each model unlocks separately in Marketplace, and requests use credits.'],
  ['7-day credit rollover', planCreditReset],
];

export default async function Pricing({ searchParams }) {
  const params = await searchParams;
  const needsPlan = params?.access === 'required';
  const resume = params?.resume === '1';
  const recordingCount = availableAcademyRecordings().filter(id => id !== 'demo').length;
  return (
    <main className="pricing-page">
      <PricingBackdrop />
      <header className="pricing-heading">
        <p>Beyond Marks Online</p>
        <h1>{needsPlan ? 'Choose your course plan' : 'Choose your flow.'}</h1>
        {needsPlan && <div className="pricing-course">
          <h2>AI Engineering &amp; System Design</h2>
          <div>Choose a paid plan or continue to the classroom preview.</div>
          <Link href="/course">View syllabus</Link>
        </div>}
        <div className="pricing-disclosure">
          <PlanInfo label="Plan and upgrade details" text="Plan details">
            Prices cover the full term. You can upgrade during the first month of your current plan by paying the difference. The classroom preview has lesson outlines and a player demo. AI models unlock separately in Marketplace.
          </PlanInfo>
        </div>
        <Link className="pricing-later" href="/classroom-preview">Open classroom preview</Link>
      </header>
      <section className="pricing-grid" aria-label={needsPlan ? 'Course plans' : 'Pricing plans'}>
        {Object.entries(academyPlans).map(([id, plan]) => {
          const features = plan.dailyCredits ? [
            [dailyCreditLabel(plan), 'Your first credit grant arrives after payment confirmation. Future grants follow your daily plan schedule.'],
            classroom, ...learningTools,
          ] : [
            ['No daily plan credits', 'You can open class outlines and try the player demo without spending credits.'],
            classroom,
            ['Video player demo', 'Try the player with a sample clip in the classroom preview.'],
            ['Recordings in development', 'Lesson recordings and translations are in development.'],
          ];
          return <article className="plan-card" id={id} key={id}>
            <div className="plan-card-content">
              <div className="plan-name">
                <h2>{plan.name}</h2>
              </div>
              <PlanActions planId={id} name={plan.name} price={planPrice(plan)} period={planPeriod(plan)} resume={resume} needsPlan={needsPlan}>
                <p className="plan-description">{descriptions[id]}</p>
                <ul className="plan-benefits">
                  {features.map(([label, detail]) => (
                    <li key={label}>
                      <span className="plan-benefit-label">{label}</span>
                      <PlanInfo label={`${plan.name}: ${label}`}>{detail}</PlanInfo>
                    </li>
                  ))}
                </ul>
              </PlanActions>
            </div>
          </article>;
        })}
      </section>
      <section className="pricing-buying-guide" aria-labelledby="buying-guide-heading">
        <h2 id="buying-guide-heading">Before you choose a plan</h2>
        <dl>
          <dt>Classroom access</dt>
          <dd>All plans include the same classroom recording access. The catalogue has 120 outlines and {recordingCount === 1 ? '1 published lesson recording' : recordingCount + ' published lesson recordings'}. The sample player is separate and requires sign-in.</dd>
          <dt>Credits and recharges</dt>
          <dd>{planCreditReset} Active Interactive and All Access students can buy 100 credits for ₹50.</dd>
          <dd>{planCreditExample}</dd>
          <dt>What an activity costs</dt>
          <dd>Reading outlines and trying the sample player use no credits. A new Atlas workflow costs 15, a subtopic 5, and chat or prompt enhancement 1. A 15-minute Basic Labs rental with the standard SSD reserves 90 credits and bills for time ready. <a href="https://dashboard.beyondmarks.ai/dashboard?marketplace=models">Workshop Marketplace</a> shows model unlock and request prices. Premium limits and regional availability still apply.</dd>
          <dt>Payments, upgrades and refunds</dt>
          <dd>If your bank shows a debit and access is still pending, check the original payment on this page before paying again. Confirmed upgrades end the old plan and remove unused plan credits. <Link href="/about#refunds">Read the refund policy</Link> or <Link href="/contact">contact Academy billing support</Link> with your payment reference.</dd>
        </dl>
      </section>
    </main>
  );
}
