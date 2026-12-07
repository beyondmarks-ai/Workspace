import Link from "next/link";
import PlanActions from "./PlanActions";
import PricingBackdrop from "../components/PricingBackdrop";

export const metadata = {
  title: "Pricing — Beyond Marks Online",
};

const plans = [
  {
    name: "Classes",
    price: "2,000",
    period: "1 month",
    description: "Explore the system design classroom for one month.",
    features: [
      {
        label: "120 system design class outlines",
        demo: "Read lesson outlines covering fundamentals, distributed systems and practical examples.",
      },
      "Video player demo available",
      "Lesson recordings and translations in development",
      "1 month classroom plan",
      {
        label: "0 AI/API credits per 30 days",
        daily: "0 credits per day",
        demo: "Class outlines and the video demo use zero credits.",
      },
    ],
  },
  {
    name: "Interactive",
    price: "4,500",
    period: "3 months",
    description: "Explore class topics with Atlas and Alter over three months.",
    features: [
      "Everything in Classes",
      {
        label: "Visual workflows and subtopics in Atlas",
        demo: "Use credits to map a workflow or explore a related concept.",
      },
      {
        label: "AI chat and model tools in Alter",
        demo: "Chat with supported AI models using credits from your balance.",
      },
      {
        label: "15,000 AI/API credits per 30 days",
        daily: "500 credits per day",
        demo: "Credits start at payment confirmation. Includes GPT-5.3-Codex.",
      },
      "Unused credits carry forward until plan expiry",
    ],
    featured: true,
  },
  {
    name: "All Access",
    price: "6,000",
    period: "6 months",
    description: "A higher daily credit allowance for six months.",
    features: [
      "All Interactive learning features",
      "6 months classroom plan",
      {
        label: "45,000 AI/API credits per 30 days",
        daily: "1,500 credits per day",
        demo: "Credits start at payment confirmation.",
      },
      "Unused credits carry forward until plan expiry",
      {
        label: "Current and newly updated AI models",
        demo: "Includes supported ChatGPT models, Sarvam voice, Veo video and more.",
      },
    ],
  },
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
        <h1>{needsPlan ? 'Choose your course' : 'Choose your flow.'}</h1>
        {needsPlan && <div className="pricing-course">
          <h2>AI Engineering &amp; System Design</h2>
          <div>Choose a plan to unlock the classroom after payment.</div>
          <Link href="/course">View syllabus</Link>
        </div>}
      </header>
      <section className="pricing-grid" aria-label={needsPlan ? 'Course plans' : 'Pricing plans'}>
        {plans.map(plan => (
          <article className="plan-card" key={plan.name}>
            <div className="plan-card-content">
              <div className="plan-name">
                <h2>{plan.name}</h2>
                {plan.featured && <span>Most popular</span>}
              </div>
              <p className="plan-price"><sup>₹</sup>{plan.price}<small>/ {plan.period}</small></p>
              <p className="plan-description">{plan.description}</p>
              <ul>
                {plan.features.map(feature => (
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
                        {feature.daily && <span className="plan-daily-credits">{feature.daily}</span>}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
              <PlanActions name={plan.name} resume={resume} needsPlan={needsPlan} />
            </div>
          </article>
        ))}
      </section>
      {needsPlan && <Link className="pricing-later" href="/">Select later</Link>}
    </main>
  );
}
