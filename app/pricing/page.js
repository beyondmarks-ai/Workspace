import Link from "next/link";
import PlanActions from "./PlanActions";
import PricingBackdrop from "../components/PricingBackdrop";
import { academyPlans, dailyCreditLabel, planPeriod, planPrice } from "../../lib/academy-plans.mjs";

export const metadata = {
  title: "Pricing — Beyond Marks Online",
};

const featuresByPlan = {
  classes: {
    description: "Explore the system design classroom for one month.",
    features: [
      {
        label: "120 system design class outlines",
        demo: "Read lesson outlines covering fundamentals, distributed systems and practical examples.",
      },
      "Video player demo available",
      "Lesson recordings and translations in development",
      "No daily plan credits",
    ],
  },
  interactive: {
    description: "Explore class topics with Atlas and Alter over three months.",
    features: [
      "Classroom access for three months",
      {
        label: "Visual workflows and subtopics in Atlas",
        demo: "Use credits to map a workflow or explore a related concept.",
      },
      {
        label: "AI chat and model tools in Alter",
        demo: "Unlock models in Marketplace, then use credits for each request.",
      },
      "Unused plan credits expire at the end of each three-day cycle",
    ],
  },
  "all-access": {
    description: "A higher daily credit allowance for six months.",
    features: [
      "Six months of classroom access, Atlas and Alter",
      "Unused plan credits expire at the end of each three-day cycle",
      {
        label: "Unlock Marketplace models with credits",
        demo: "Each model has a one-time unlock cost and a per-request credit cost.",
      },
    ],
  },
};

export default async function Pricing({ searchParams }) {
  const params = await searchParams;
  const needsPlan = params?.access === 'required';
  const resume = params?.resume === '1';
  return (
    <main className="pricing-page">
      <PricingBackdrop />
      <header className="pricing-heading">
        <p>Beyond Marks Online</p>
        <h1>{needsPlan ? 'Choose your course plan' : 'Academy pricing'}</h1>
        {needsPlan && <div className="pricing-course">
          <h2>AI Engineering &amp; System Design</h2>
          <div>Choose a paid plan or continue to the classroom preview.</div>
          <Link href="/course">View syllabus</Link>
        </div>}
        <div className="pricing-disclosure">
          <p>Prices cover the full term. You can move to a higher tier during the first month of your current plan by paying the difference.</p>
          <p>The classroom preview includes lesson outlines and a player demo. Recordings and translations are in development. AI models unlock separately in Marketplace.</p>
        </div>
      </header>
      <section className="pricing-grid" aria-label={needsPlan ? 'Course plans' : 'Pricing plans'}>
        {Object.entries(academyPlans).map(([id, plan]) => {
          const { description, features } = featuresByPlan[id];
          return <article className="plan-card" id={id} key={id}>
            <div className="plan-card-content">
              <div className="plan-name">
                <h2>{plan.name}</h2>
              </div>
              <PlanActions planId={id} name={plan.name} price={planPrice(plan)} period={planPeriod(plan)} resume={resume} needsPlan={needsPlan}>
                <p className="plan-description">{description}</p>
                <ul>
                  {plan.dailyCredits > 0 && <li><span className="plan-daily-credits">{dailyCreditLabel(plan)}</span> from payment confirmation</li>}
                  {features.map(feature => (
                    <li key={typeof feature === "string" ? feature : feature.label}>
                      {typeof feature === "string" ? feature : (
                        <span>
                          <span
                            className="feature-demo"
                            data-demo={feature.demo}
                            aria-label={`${feature.label}. ${feature.demo}`}
                            tabIndex="0"
                          >
                            {feature.label}
                          </span>
                        </span>
                      )}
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
