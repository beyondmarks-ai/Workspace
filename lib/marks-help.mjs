import { academyPlans, dailyCreditLabel, planPeriod, planPrice } from './academy-plans.mjs';

const pricingLink = ['Compare plans', '/pricing'];
const courseLink = ['View syllabus', '/course'];
const classroomLink = ['Open classroom', '/dashboard'];
const supportLink = ['Contact Academy support', '/contact'];
const walletLink = ['Open Workshop', 'https://dashboard.beyondmarks.ai/dashboard'];
const rechargeLink = ['Open Recharge', '/dashboard/recharge'];
const paidPlans = Object.keys(academyPlans);

function pricing(keys = paidPlans) {
  return {
    title: keys.length === 1 ? academyPlans[keys[0]].name + ' plan' : 'Academy pricing',
    text: keys.length === 1 ? 'The price covers the full term.' : 'Prices cover the full term. Choose Classes for classroom study, Interactive for regular AI practice, or All Access for a longer term and a larger daily allowance.',
    items: keys.map(key => {
      const plan = academyPlans[key];
      return `${plan.name} — ₹${planPrice(plan)} for ${planPeriod(plan)} · ${plan.dailyCredits ? dailyCreditLabel(plan) : 'no daily credits'}`;
    }),
    link: pricingLink,
  };
}

function includesFor(keys) {
  if (keys.length !== 1) return topics.included;
  const plan = academyPlans[keys[0]];
  return {
    title: 'What ' + plan.name + ' includes',
    text: plan.dailyCredits
      ? `Classroom outlines, the player demo, and ${dailyCreditLabel(plan)} for eligible Academy tools. Atlas and Alter requests spend credits, and model unlocks are priced separately in Marketplace.`
      : 'Classroom outlines and the sample player. Classes has no daily credit allowance. Lesson recordings and translations are in development.',
    link: pricingLink,
  };
}

const topics = {
  pricing: pricing(),
  included: { title: 'What you get', text: 'Academy combines the system design classroom with practical AI and cloud tools. The preview lists 120 outlines and a sample player. Interactive and All Access add daily credits for eligible features. Lesson recordings and translations are in development.', link: courseLink },
  credits: { title: 'How Academy credits work', text: 'Credits pay for eligible Atlas actions, model unlocks and requests, and available labs or rentals. Your first plan grant arrives after payment confirmation. Unused daily credits roll over within each three-day cycle and expire at the next reset. Purchased recharge credits stay in the wallet when daily credits expire.', link: walletLink },
  recharge: { title: 'Recharge credits', text: 'Students on active Interactive or All Access plans can buy credits at ₹0.50 each, in blocks of 100. The minimum is ₹50 for 100 credits. Credits arrive after Razorpay confirms payment. Use Check payment status if checkout closed before confirmation.', link: rechargeLink },
  payments: { title: 'Payment or access issue', text: 'Use Check payment status or Resume payment on the page where you started checkout. If you were charged and access or credits are still missing, contact support with your payment reference. Marks cannot see your payment history.', link: supportLink },
  refund: { title: 'Refund policy', text: 'You can ask for a plan refund review within seven calendar days of payment if you used at most 10 credits from that purchase and watched only introductions or free previews, or watched nothing. Duplicate charges, missing access, and service outages are reviewed separately.', link: ['Read the refund policy', '/about#refunds'] },
  upgrade: { title: 'Upgrade your plan', text: 'During the first month of your current plan, you can upgrade by paying the difference. Unused credits from the old plan end when the upgrade is confirmed. Purchased recharge credits stay in your wallet.', link: pricingLink },
  coupons: { title: 'Apply a coupon', text: 'Open Pricing, choose a plan, and use Have a coupon? before you pay. Eligibility depends on the coupon. Coupons apply to Academy plans and cannot be used to recharge credits.', link: pricingLink },
  preview: { title: 'Try the classroom preview', text: 'Sign in to read the lesson outlines and try the sample video player without spending credits. The protected video demo for eligible Academy accounts has Hindi, Bengali, and Kannada audio.', link: classroomLink },
  course: { title: 'AI Engineering & System Design', text: 'The syllabus outlines 24 modules, 144 concepts, and 24 planned projects. You build an AI Study Workspace and practice model APIs, retrieval, agents, system design, Azure deployment, observability, and recovery.', link: courseLink },
  atlas: { title: 'Atlas', text: 'Atlas turns AI and systems concepts into visual workflows. A new concept costs 15 credits, a subtopic costs 5, and a chat question or prompt enhancement costs 1.', link: ['Open Atlas', 'https://atlas.beyondmarks.ai/'] },
  alter: { title: 'Alter', text: 'Alter is the Academy’s AI chat and creation workspace. You can choose from available models, use supported files and web sources, or generate images. Model availability, unlock prices, and request charges are shown in Workshop Marketplace.', link: ['Open Alter', 'https://alter.beyondmarks.ai/'] },
  codex: { title: 'Academy Codex and API access', text: 'A one-time 5-credit unlock covers Academy Codex and API key access. Model unlocks and requests are charged separately. The Academy Codex installer is listed for Windows x64 in Workshop.', link: ['Read the Codex guide', '/about#notes'] },
  models: { title: 'Models and usage limits', text: 'Workshop Marketplace shows available models, unlock costs, and the price of a request. Premium model requests are subject to a separate daily quota, and service availability can vary. A wallet recharge adds credits and does not reset the premium counter.', link: walletLink },
  labs: { title: 'Cloud labs and rentals', text: 'The Academy offers selected Azure exercises and credit-priced resources such as Linux VMs and storage. Each available lab or rental shows its cost, time limit, and related availability before you start.', link: walletLink },
  community: { title: 'Developer Community', text: 'Eligible Academy members can ask for help, share a build, and find collaborators. Choose a username and display name when you first visit.', link: ['Open Developer Community', '/dashboard/community'] },
  certificate: { title: 'Course certificates', text: 'Use the verification page to check the status of a certificate that has been issued. If you want to check whether or when you qualify, ask Academy support.', link: ['Verify a certificate', '/certificates'] },
  account: { title: 'Account and billing support', text: 'Open Workshop for your balance, credit history and account settings. For problems with access or a specific payment, use Academy support. Keep passwords, OTPs, and card details out of chat.', link: supportLink },
  language: { title: 'Video languages', text: 'The protected demo offers Hindi, Bengali and Kannada audio in Audio Track. Check the course page for current lesson availability. Recordings and translations for the wider classroom are in development.', link: ['View Academy demo', '/dashboard/watch/demo'] },
  privacy: { title: 'Privacy and account information', text: 'This help chat answers using the Academy’s published information. It does not need your email, phone number, password, OTP, or payment details. For account-specific privacy questions, contact Academy support.', link: supportLink },
  support: { title: 'Talk to Academy support', text: 'Use the Contact page to reach Academy support by email or WhatsApp. It is also the best place to ask about your account, a payment, or a question Marks could not answer.', link: supportLink },
};

const rules = [
  ['privacy', /\b(privacy|personal data|delete my data|password in chat)\b/],
  ['refund', /\b(refunds?|money back|cancel (?:my )?(?:plan|purchase|subscription))\b/],
  ['upgrade', /\b(upgrad\w*|switch (?:my )?plan|change (?:my )?plan)\b/],
  ['coupons', /\b(coupons?|discounts?|promo(?: code)?|offers?)\b/],
  ['payments', /\b(razorpay|checkout|charged|debited|paid but|missing (?:access|credits)|payments?|upi)\b/],
  ['recharge', /\b(recharg\w*|top ?up|buy(?:ing)? (?:more )?credits|add (?:more )?credits)\b/],
  ['language', /\b(languages?|hindi|bengali|kannada|audio tracks?|translations?)\b/],
  ['preview', /\b(try (?:it )?free|free (?:trial|demo|preview)|preview|demo|recordings?|free classes)\b/],
  ['atlas', /\batlas\b/],
  ['alter', /\balter\b/],
  ['codex', /\b(codex|api keys?|windows installer|cli)\b/],
  ['models', /\b(premium|marketplace|model unlocks?|model availability|usage limits?|daily quota)\b/],
  ['labs', /\b(labs?|rentals?|vms?|virtual machines?|storage|postgres(?:ql)?|cloud resources?)\b/],
  ['community', /\b(community|collaborat\w*|discussion|forum)\b/],
  ['certificate', /\b(certificates?|certification|credentials? of completion)\b/],
  ['account', /\b(sign ?in|log ?in|sign ?up|otp|password|my (?:wallet|balance|account|credits)|support ticket)\b/],
  ['support', /\b(whatsapp|contact|support|human|report (?:a )?bug)\b/],
  ['course', /\b(syllabus|curriculum|modules?|system design|course (?:content|topics)|project briefs?)\b/],
  ['included', /\b(what (?:do|will|can) (?:i|we|you) get|what (?:i|we|you) (?:will|can) get|includes?|included|benefits?|what comes with|what (?:do|can) (?:i|we) learn)\b/],
  ['credits', /\b(credits?|balance|roll ?over|allowances?|credit history)\b/],
  ['pricing', /\b(pric\w*|costs?|how much|fees?|plans?|subscriptions?|cheapest|afford\w*)\b/],
];

function clean(question) {
  return question.toLowerCase().normalize('NFKC').replace(/['’]/g, '').replace(/[-–—]+/g, ' ').replace(/\s+/g, ' ').trim();
}

export function answerMarks(question, previous = null) {
  const query = clean(typeof question === 'string' ? question.slice(0, 500) : '');
  const keys = [
    [/\bclasses(?: plan| tier)?\b/, 'classes'],
    [/\binteractive\b/, 'interactive'],
    [/\ball ?access\b/, 'all-access'],
  ].filter(([pattern]) => pattern.test(query)).map(([, key]) => key);
  let matches = rules.filter(([, pattern]) => pattern.test(query)).map(([id]) => id);
  if (matches.includes('credits') && matches.some(id => ['recharge', 'atlas', 'payments', 'account', 'models', 'codex'].includes(id)) &&
      !/\b(roll ?over|expir\w*|what (?:are|is) credits)\b/.test(query)) matches = matches.filter(id => id !== 'credits');
  if (matches.includes('pricing') && matches.some(id => ['atlas', 'alter', 'recharge', 'codex', 'upgrade', 'coupons', 'labs'].includes(id)) &&
      !keys.length && !/\b(plans?|academy pric\w*)\b/.test(query)) matches = matches.filter(id => id !== 'pricing');
  if (keys.length && !matches.length) matches = [previous === 'included' ? 'included' : 'pricing'];
  if (keys.length && matches.length === 1 && matches[0] === 'credits' && !/\b(roll ?over|expir\w*)\b/.test(query)) matches = ['pricing'];
  const followUp = previous && Object.hasOwn(topics, previous) && /^(and\b|how much\b|when\b|how long\b|what about\b|tell me more\b|do (?:they|those|these) expire\b)/.test(query);
  if (!keys.length && followUp && (!matches.length || (matches.length === 1 && matches[0] === 'pricing'))) matches = [previous];
  if (matches.length) return {
    topic: matches[0],
    cards: matches.slice(0, 3).map(id => id === 'pricing' ? pricing(keys.length ? keys : paidPlans) : id === 'included' ? includesFor(keys) : topics[id]),
  };
  if (/^(hi|hey|hello|thanks|thank you)[!. ]*$/.test(query)) return {
    topic: previous,
    cards: [{ text: 'Ask me about Academy plans, credits, the classroom, or one of the learning tools.' }],
  };
  return {
    topic: previous,
    cards: [{ text: 'I can help with Academy pricing, credits, course access, refunds, and learning tools. Try naming the plan or feature you’re asking about. For anything else, Academy support can help.', link: supportLink }],
  };
}

export { topics as marksHelpTopics };
