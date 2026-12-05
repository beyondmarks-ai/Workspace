'use client';

import Link from 'next/link';
import regions from '../../../labs-service/regions.json';
import { RegionPicker } from './region-picker';
import { useEffect, useRef, useState } from 'react';
import { accountChanged, useAccount } from '../../components/use-account';
import catalog from '../../../labs-service/prices.json';

const plans = Object.entries(catalog).map(([name,details])=>({name,...details}));
const disks = [
  { gb: 64, rate: 0 },
  { gb: 128, rate: 1 },
  { gb: 256, rate: 3 }
];
const diskPrice = rate => rate ? `+${rate} credit${rate === 1 ? '' : 's'}/min` : 'Included';
const format = number => number.toLocaleString('en-IN');

export default function LabConfigurator() {
  const account = useAccount();
  const [rental,setRental]=useState(null);
  const [key,setKey]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [loaded,setLoaded]=useState(false);
  const operation=useRef(0);
  const requestId=useRef(null);
  const active=rental && rental.state!=='closed';
  useEffect(()=>{
    if(!account?.id){setLoaded(false);setRental(null);return;}
    let alive=true;
    let timer;
    async function refresh(){
      const version=operation.current;
      try{
        const res=await fetch('/api/labs/rental',{cache:'no-store'});
        const data=await res.json();
        if(!res.ok)throw Error(data.error||'Could not load your rental.');
        if(alive && version===operation.current){setRental(data.rental);setLoaded(true);}
      }catch(e){if(alive)setError(e.message);}
      if(alive)timer=setTimeout(refresh,active?7000:30000);
    }
    refresh();
    return ()=>{alive=false;clearTimeout(timer);};
  },[account?.id,Boolean(active)]);
  async function act(action){
    if(busy)return;
    operation.current++;setBusy(true);setError('');
    const payload=action==='start'?{action,plan:plan.name,region,gb:disk.gb,minutes,key,previous:rental?.id||null,requestId:requestId.current??=crypto.randomUUID()}:{action,id:rental.id};
    try{
      const res=await fetch('/api/labs/rental',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      const data=await res.json();
      if(!res.ok)throw Error(data.error||'Could not update your rental.');
      operation.current++;setRental(data.rental);requestId.current=null;accountChanged();dialog.current.close();
    }catch(e){setError(e.message);}finally{setBusy(false);}
  }
  const [plan, setPlan] = useState(plans[0]);
  const [minutes, setMinutes] = useState(30);
  const [disk, setDisk] = useState(disks[0]);
  const [region, setRegion] = useState('centralindia');
  function choosePlan(choice) {
    setPlan(choice);
    if (!regions[region].plans.includes(choice.name)) setRegion('centralindia');
  }
  const dialog = useRef(null);
  const rate = plan.rate + disk.rate;
  const total = rate * minutes;
  const balance = account && Number(account.credits ?? 0);

  return <main className="labs-shell">
    <header className="labs-hero">
      <div className="labs-wallet">{account ? <><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v13c0 4 16 4 16 0V5M4 11c0 4 16 4 16 0"/></svg>{format(balance)} credits</> : account === null ? <Link href="/?signin=1">Sign in</Link> : null}</div>
      <div><h1><small>Beyond Marks Presents</small> Labs</h1><p>Rent a cloud computer.</p></div>
      <picture className="labs-sculpture">
        <source media="(prefers-reduced-motion: no-preference)" srcSet="/labs/emblem-relief.webp" />
        <img className="labs-emblem" src="/labs/emblem.webp" alt="" fetchPriority="high" width="320" height="364"/>
      </picture>
    </header>
    <section className="labs-options" aria-label="Configure a rental">
      {error && <p role="alert">{error}</p>}
      {rental && <section className="labs-session" aria-label="Your rental">
        <h2>{rental.plan} · {({queued:'Preparing your computer',ready:'Ready to connect',pausing:'Pausing',paused:'Paused',resuming:'Resuming',ending:'Releasing resources',closed:'Rental ended'})[rental.state]}</h2>
        <p>{regions[rental.region]?.name} · {rental.gb} GB SSD · {rental.rate} credits/min</p>
        {rental.expires && active && <p>Files available until {new Date(rental.expires).toLocaleTimeString()}.</p>}
        {rental.state==='ready' && <code>ssh student@{rental.ip}</code>}
        {rental.reason && <p>{rental.reason}</p>}
        {rental.state==='closed' && <p>{rental.charged} credits charged.</p>}
        {active && <div>{rental.state==='ready' && <button disabled={busy} onClick={()=>act('pause')}>Pause computer</button>}
        {rental.state==='paused' && <button disabled={busy} onClick={()=>act('resume')}>Resume computer</button>}
        {rental.state!=='ending' && <button disabled={busy} onClick={()=>{if(window.confirm('End this rental and permanently delete its files?'))act('end');}}>End rental</button>}</div>}
      </section>}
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
        <div className="labs-grid">{disks.map(choice => <label className="labs-card labs-disk" key={choice.gb}>
          <input type="radio" name="storage" checked={disk === choice} onChange={() => setDisk(choice)} />
          <span className="labs-drive" aria-hidden="true"><i/><i/><i/></span>
          <span className="labs-plan-name">{choice.gb} GB</span><span className="labs-spec">Standard SSD</span>
          <span className="labs-disk-price">{diskPrice(choice.rate)}</span>
        </label>)}</div>
      </fieldset>
      <RegionPicker plan={plan.name} region={region} onChange={setRegion}/>
      <div className="labs-checkout"><fieldset className="labs-time"><legend>Rental time</legend>
        <div>{[15,30,60].map(n => <label key={n}><input type="radio" name="minutes" checked={minutes === n} onChange={() => setMinutes(n)} />{n} min</label>)}</div>
      </fieldset>
      <div className="labs-action"><button disabled={account===undefined} onClick={() => dialog.current.showModal()}>Review {plan.name} · up to {format(total)} credits</button>
        <small>Billing starts when your computer is ready.</small></div></div>
    </section>
    <dialog ref={dialog} className="labs-review" aria-labelledby="labs-review-title">
      <h2 id="labs-review-title">{plan.name} rental</h2>
      <p>{plan.cpu} vCPUs · {plan.ram} GB RAM</p>
      <dl><div><dt>Region</dt><dd>{regions[region].name}</dd></div><div><dt>Storage</dt><dd>{disk.gb} GB SSD</dd></div>
      <div><dt>Rental time</dt><dd>{minutes} minutes</dd></div><div><dt>Computer</dt><dd>{plan.rate} credits/min</dd></div>
      <div><dt>SSD upgrade</dt><dd>{diskPrice(disk.rate)}</dd></div>
      <div><dt>Combined rate</dt><dd>{rate} credits/min</dd></div>
      <div><dt>Maximum charge</dt><dd>{format(total)} credits</dd></div>
      {account && <div><dt>Your balance</dt><dd>{format(balance)} credits</dd></div>}</dl>
      <p>Ubuntu Linux · Connect with SSH. We reserve {format(total)} credits now and charge by the started minute while ready. Pause keeps your files until the original end time. Ending or expiry deletes them.</p>
      {account ? <form className="labs-launch" onSubmit={e=>{e.preventDefault();act('start');}}>
        <label>RSA SSH public key<textarea required maxLength={1800} placeholder="ssh-rsa AAAA…" value={key} onChange={e=>setKey(e.target.value)}/></label>
        <small>Create a key with <code>ssh-keygen -t rsa -b 3072</code> and paste the contents of the .pub file.</small>
        <button disabled={!loaded || busy || active || balance<total}>{active?'Rental already active':balance<total?'Insufficient credits':busy?'Starting…':'Start rental'}</button>
      </form> : <Link href="/?signin=1">Sign in to rent</Link>}
      {error && <p role="alert">{error}</p>}
      <form method="dialog"><button autoFocus>Back to plans</button></form>
    </dialog>
  </main>;
}
