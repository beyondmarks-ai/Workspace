import Link from "next/link";
import PlanActions from "./PlanActions";
import PlanInfo from "./PlanInfo";
import PricingBackdrop from "../components/PricingBackdrop";
import { academyPlans, dailyCreditLabel, planPeriod, planPrice } from "../../lib/academy-plans.mjs";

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
  ['Three-day credit rollover', 'Unused daily plan credits carry within each three-day cycle and expire when the next cycle starts.'],
];

export default async function Pricing({ searchParams }) {
  const params = await searchParams;
  const needsPlan = params?.access === 'required';
  const resume = params?.resume === '1';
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
      {needsPlan && <Link className="pricing-later" href="/dashboard">Select later · Open classroom preview</Link>}
    </main>
  );
}
