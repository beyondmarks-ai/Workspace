'use client';

import Link from 'next/link';
import regions from './regions.json';
import { RegionPicker } from './region-picker';
import { useRef, useState } from 'react';
import { useAccount } from '../../components/use-account';

const plans = [
  { name: 'Basic', cpu: 2, ram: 4, rate: 6 },
  { name: 'Standard', cpu: 2, ram: 8, rate: 14 },
  { name: 'Performance', cpu: 4, ram: 16, rate: 30 }
];
const format = number => number.toLocaleString('en-IN');

export default function LabConfigurator() {
  const account = useAccount();
  const [plan, setPlan] = useState(plans[0]);
  const [minutes, setMinutes] = useState(30);
  const [storage, setStorage] = useState(64);
  const [region, setRegion] = useState('centralindia');
  function choosePlan(choice) {
    setPlan(choice);
    if (!regions[region].plans.includes(choice.name)) setRegion('centralindia');
  }
  const dialog = useRef(null);
  const total = plan.rate * minutes;
  const balance = account && Number(account.credits ?? 0);

  return <main className="labs-shell">
    <header className="labs-hero">
      <div className="labs-wallet">{account ? <><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v13c0 4 16 4 16 0V5M4 11c0 4 16 4 16 0"/></svg>{format(balance)} credits</> : account === null ? <Link href="/?signin=1">Sign in</Link> : null}</div>
      <div><h1>Labs</h1><p>Rent a cloud computer.</p></div>
      <picture className="labs-sculpture">
        <source media="(prefers-reduced-motion: no-preference)" srcSet="/labs/emblem-relief.webp" />
        <img className="labs-emblem" src="/labs/emblem.webp" alt="" fetchPriority="high" width="320" height="364"/>
      </picture>
    </header>
    <section className="labs-options" aria-label="Configure a rental">
      <fieldset className="labs-plans"><legend>Choose a computer</legend>
        <div className="labs-grid">{plans.map(choice => <label className="labs-card" key={choice.name}>
          <input type="radio" name="computer" checked={plan === choice} onChange={() => choosePlan(choice)} />
          <span className="labs-plan-art"><img src={`/labs/computer-${choice.name.toLowerCase()}.webp`} alt="" width="440" height="240"/></span>
          <span className="labs-plan-name">{choice.name}</span>
          <span className="labs-spec">{choice.cpu} vCPUs <span aria-hidden="true">/</span> {choice.ram} GB RAM</span>
          <span className="labs-rate"><strong>{choice.rate}</strong> credits/min</span>
        </label>)}</div>
      </fieldset>
      <fieldset className="labs-plans labs-storage"><legend>Choose storage</legend>
        <div className="labs-grid">{[64, 128, 256].map(size => <label className="labs-card labs-disk" key={size}>
          <input type="radio" name="storage" checked={storage === size} onChange={() => setStorage(size)} />
          <span className="labs-drive" aria-hidden="true"><i/><i/><i/></span>
          <span className="labs-plan-name">{size} GB</span><span className="labs-spec">Standard SSD</span>
        </label>)}</div>
        <small>64 GB included. Upgrade pricing for larger disks is pending.</small>
      </fieldset>
      <RegionPicker plan={plan.name} region={region} onChange={setRegion}/>
      <div className="labs-checkout"><fieldset className="labs-time"><legend>Rental time</legend>
        <div>{[15,30,60].map(n => <label key={n}><input type="radio" name="minutes" checked={minutes === n} onChange={() => setMinutes(n)} />{n} min</label>)}</div>
      </fieldset>
      <div className="labs-action"><button onClick={() => dialog.current.showModal()}>Review {plan.name} · up to {format(total)} credits</button>
        <small>Billing starts when your computer is ready.</small></div></div>
    </section>
    <dialog ref={dialog} className="labs-review" aria-labelledby="labs-review-title">
      <h2 id="labs-review-title">{plan.name} rental</h2>
      <p>{plan.cpu} vCPUs · {plan.ram} GB RAM</p>
      <dl><div><dt>Region</dt><dd>{regions[region].name}</dd></div><div><dt>Storage</dt><dd>{storage} GB SSD</dd></div>
      <div><dt>Rental time</dt><dd>{minutes} minutes</dd></div><div><dt>Price per minute</dt><dd>{plan.rate} credits</dd></div>
      <div><dt>{storage === 64 ? 'Maximum charge' : 'Compute estimate'}</dt><dd>{format(total)} credits</dd></div>
      {account && <div><dt>Your balance</dt><dd>{format(balance)} credits</dd></div>}</dl>
      {storage > 64 && <p>Storage upgrade pricing is pending and excluded from this estimate.</p>}
      <p>Cloud rentals are not open yet. Reviewing this estimate uses no credits.</p>
      <form method="dialog"><button autoFocus>Back to plans</button></form>
    </dialog>
  </main>;
}
