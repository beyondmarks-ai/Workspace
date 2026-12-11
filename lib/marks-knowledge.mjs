import { courseParts, azureServices } from '../app/course/curriculum.js';
import { marksHelpTopics } from './marks-help.mjs';

const support = ['Contact Academy support', '/contact'];
const syllabus = ['View syllabus', '/course'];
const workshop = ['Open Workshop', 'https://dashboard.beyondmarks.ai/dashboard'];
const about = ['Read the Academy guide', '/about'];

export const marksKnowledge = [
  ...Object.entries(marksHelpTopics).map(([id, card]) => ({
    id, title: card.title, text: [card.text, ...(card.items ?? [])].join('\n'), link: card.link,
  })),
  {
    id: 'workflow', title: 'How the Beyond Marks products fit together',
    text: 'Workspace is the classroom for outlines, projects and the sample player. Atlas teaches with visual lessons and workflows. Alter is for researching, comparing models and creating images. Workshop manages the shared Beyond Marks account, credits, Marketplace, Codex, API access and cloud resources. Use Codex or your own editor to implement and test projects. Select an available lab when a project needs cloud practice. One Beyond Marks account connects the Academy surfaces. Public outlines and an example Atlas catalogue are starting points.',
    link: about,
  },
  {
    id: 'plan-eligibility', title: 'Which plan to choose and when credits arrive',
    text: 'Choose Classes for classroom study, Interactive for moderate regular use of eligible AI tools, and All Access for a longer term and a higher daily credit allowance. Plan prices cover the full term. Plans do not bundle all model unlocks or unlimited model requests. The first plan grant arrives after payment confirmation, and later allowances follow the plan schedule. Plan and recharge credits are separate; a recharge requires an active Interactive or All Access plan.',
    link: ['Compare plans', '/pricing'],
  },
  {
    id: 'refund-exceptions', title: 'Refund exceptions, lost access and charges',
    text: 'Academy support can review duplicate charges, missing access or credits, outages and pending or failed payments regardless of the seven-day trial window. A full refund ends access and future allowances from that purchase and removes its unspent plan credits. Purchased recharge credits stay in your wallet. A proportionate outage refund keeps the plan active through the original end date. Approved refunds return to the original payment method.',
    link: ['Read the refund policy', '/about#refunds'],
  },
  {
    id: 'resource-examples', title: 'Examples of credit-priced cloud practice',
    text: 'Workshop lists available Azure labs with a cost and time limit. Examples include search over lesson notes, a queue and worker for notes processing, event delivery, App Service scaling and a Kubernetes exercise. Cloud rentals are separate offers with availability, usage and term limits. Workshop lists storage rentals from 1 to 1,000 GB, priced at 1 credit per GB per month. Check the current price before starting.',
    link: workshop,
  },
  {
    id: 'marks', title: 'What Marks can help with',
    text: 'Marks answers questions about Beyond Marks Academy from approved product documentation and the syllabus. It does not spend student credits, access accounts, enroll students, or handle payments. Marks can point you to the relevant page or support. Account-specific questions go to Academy support. Keep passwords, OTPs and payment details out of chat.',
    link: support,
  },
  ...courseParts.flatMap(part => part.modules.map((module, index) => ({
    id: 'syllabus-' + part.id + '-' + (index + 1),
    title: part.title + ' · ' + module.title,
    text: 'Planned course exercise. Topics include ' + module.concepts.join(', ') + '. Project: ' + module.project.join('. ') +
      ' Demonstration: ' + module.demo + ' Related Azure services: ' +
      module.services.map(service => azureServices[service]?.[0]).filter(Boolean).join(', ') + '. Availability depends on the teaching deployment.',
    link: syllabus,
  }))),
];
