'use client';

import Link from 'next/link';
import regions from '../../../labs-service/regions.json';
import { RegionPicker, useRegionAvailability } from './region-picker';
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

function RentalCountdown({expires}) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const timer = window.setInterval(refresh, 1000);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, []);
  const seconds = Math.max(0, Math.ceil((expires - now) / 1000));
  const minutesLeft = Math.floor(seconds / 60);
  const secondsLeft = seconds % 60;
  return <div className="labs-countdown" role="timer" aria-label={`Time remaining: ${minutesLeft} minutes, ${secondsLeft} seconds`}>
    {[['Minutes', minutesLeft], ['Seconds', secondsLeft]].map(([label, value]) => {
      const digits = String(value).padStart(2, '0');
      return <div className="labs-clock-unit" key={label} aria-hidden="true">
        <strong className="labs-clock-face" key={digits} data-digits={digits}>{digits}</strong>
        <span>{label}</span>
      </div>;
    })}
  </div>;
}

function RentalAction({action, rental, busy, onConfirm}) {
  const dialog = useRef(null);
  const pause = action === 'pause';
  const label = pause ? 'Pause computer' : 'End rental';
  return <>
    <button disabled={busy} aria-haspopup="dialog" onClick={() => dialog.current.showModal()}>{label}</button>
    <dialog ref={dialog} className="labs-confirm" aria-labelledby={action+'-title'} aria-describedby={action+'-details'}>
      <h2 id={action+'-title'}>{pause ? 'Pause this computer?' : 'End rental and delete files?'}</h2>
      <div id={action+'-details'}>
        {pause ? <>
          <p>Save your work first. Pausing disconnects SSH and stops running programs. Unsaved changes can be lost.</p>
          <p>Your saved files stay on the rental disk until <strong>{new Date(rental.expires).toLocaleTimeString()}</strong>. The countdown continues. Copy any files you want to keep before it expires.</p>
          <p>Paused time costs <strong>0 credits</strong>. Time already used is billed at {rental.rate} credits per started minute. Your credits stay reserved until the rental ends.</p>
        </> : <>
          <p>This permanently deletes the computer and <strong>all files on its disk</strong>. Download anything you want to keep before continuing.</p>
          <p>Billing stops when you end the rental. Once cleanup finishes, the wallet settles the time used and releases unused reserved credits.</p>
        </>}
      </div>
      <footer>
        <form method="dialog"><button>Cancel</button></form>
        <button className={pause ? 'confirm-pause' : 'confirm-end'} disabled={busy} onClick={() => {
          dialog.current.close();
          onConfirm(action);
        }}>{pause ? 'Confirm pause' : 'End and delete files'}</button>
      </footer>
    </dialog>
  </>;
}

export default function LabConfigurator() {
  const account = useAccount();
  const [rental,setRental]=useState(null);
  const [key,setKey]=useState('');
  const [actionError,setError]=useState('');
  const [pollError,setPollError]=useState('');
  const error=actionError || pollError;
  const [busy,setBusy]=useState(false);
  const [loaded,setLoaded]=useState(false);
  const operation=useRef(0);
  const requestId=useRef(null);
  const active=rental && rental.state!=='closed';
  useEffect(()=>{
    if(!account?.id){setPollError('');setError('');setLoaded(false);setRental(null);return;}
    let alive=true;
    let timer;
    async function refresh(){
      const version=operation.current;
      try{
        const res=await fetch('/api/labs/rental',{cache:'no-store'});
        const data=await res.json();
        if(!res.ok)throw Error(data.error||'Could not load your rental.');
        if(alive && version===operation.current){setRental(data.rental);setLoaded(true);setPollError('');}
      }catch(e){if(alive && version===operation.current)setPollError(e.message);}
      if(alive)timer=setTimeout(refresh,active?7000:30000);
    }
    refresh();
    return ()=>{alive=false;clearTimeout(timer);};
  },[account?.id,Boolean(active)]);
  async function act(action){
    if(busy || (action==='start' && !canStart) || (action==='resume' && !(rental?.expires>Date.now())))return;
    operation.current++;setBusy(true);setError('');
    let payload={action,id:rental?.id};
    if(action==='start'){
      const booking={plan:plan.name,region,gb:disk.gb,minutes,key:key.trim(),previous:rental?.id||null};
      const selection=JSON.stringify(booking);
      if(requestId.current?.selection!==selection)requestId.current={selection,id:crypto.randomUUID()};
      payload={action,...booking,requestId:requestId.current.id};
    }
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
  const result=useRegionAvailability(region);
  const slots=result?.region===region ? result.slots?.[plan.name] : null;
  const deadline=rental?.expires;
  const [,refreshExpiry]=useState(0);
  useEffect(()=>{
    if(rental?.state!=='paused' || !(deadline>Date.now()))return;
    const timer=setTimeout(()=>refreshExpiry(v=>v+1),Math.max(0,deadline-Date.now()));
    return ()=>clearTimeout(timer);
  },[deadline,rental?.state]);
  function choosePlan(choice) {
    setPlan(choice);
    if (!regions[region].plans.includes(choice.name)) setRegion('centralindia');
  }
  const dialog = useRef(null);
  const rate = plan.rate + disk.rate;
  const total = rate * minutes;
  const balance = account && Number(account.credits ?? 0);

  const canStart=Boolean(account && loaded && !busy && !active && balance>=total && slots>0);
  return <main className="labs-shell">
    <header className="labs-hero">
      <div className="labs-hero-title">
        <h1>
          <small>Beyond Marks Presents</small>
          <span className="labs-heading-mark">
            <picture className="labs-sculpture">
              <source media="(prefers-reduced-motion: no-preference)" srcSet="/labs/emblem-relief.webp" />
              <img className="labs-emblem" src="/labs/emblem.webp" alt="" fetchPriority="high" width="320" height="364"/>
            </picture>
            <span>Labs</span>
          </span>
        </h1>
        <p>Rent a cloud computer.</p>
      </div>
      <div className="labs-wallet">
        {account ? <div className="labs-wallet-balance" role="status">
          <span className="labs-wallet-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
              <ellipse cx="12" cy="6" rx="7" ry="3"/>
              <path d="M5 6v12c0 4 14 4 14 0V6M5 12c0 4 14 4 14 0"/>
            </svg>
          </span>
          <span className="labs-wallet-details"><span>Available credits</span> <strong>{format(balance)}</strong></span>
        </div> : account === null ? <Link href="/?signin=1">Sign in</Link> : null}
      </div>
    </header>
    <section className="labs-options" aria-label="Configure a rental">
      {error && <p role="alert">{error}</p>}
      {rental && <section key={rental.id} className="labs-session" aria-label="Your rental">
        {Number.isFinite(rental.expires) && active && rental.state!=='ending' && <RentalCountdown expires={rental.expires}/>}
          <h2>{rental.plan} · {({queued:'Preparing your computer',ready:'Ready to connect',pausing:'Pausing',paused:'Paused',resuming:'Resuming',ending:'Releasing resources',closed:'Rental ended'})[rental.state]}</h2>
        <p>{regions[rental.region]?.name} · {rental.gb} GB SSD · {rental.rate} credits/min</p>
        {rental.expires && active && <p>Files available until {new Date(rental.expires).toLocaleTimeString()}.</p>}
        {rental.state==='ready' && <code>ssh student@{rental.ip}</code>}
        {rental.reason && <p>{rental.reason}</p>}
        {rental.state==='closed' && <p>{rental.charged} credits charged.</p>}
        {active && <div>{rental.state==='ready' && <RentalAction action="pause" rental={rental} busy={busy} onConfirm={act}/>}
        {rental.state==='paused' && <button disabled={busy || !(deadline>Date.now())} onClick={()=>act('resume')}>Resume computer</button>}
        {rental.state!=='ending' && <RentalAction action="end" rental={rental} busy={busy} onConfirm={act}/>}</div>}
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
      <RegionPicker plan={plan.name} region={region} result={result} onChange={setRegion}/>
      <div className="labs-checkout"><fieldset className="labs-time"><legend>Rental time</legend>
        <div>{[15,30,60].map(n => <label key={n}><input type="radio" name="minutes" checked={minutes === n} onChange={() => setMinutes(n)} />{n} min</label>)}</div>
      </fieldset>
      <div className="labs-action"><button disabled={account===undefined} onClick={() => dialog.current.showModal()}>Review {plan.name} · up to {format(total)} credits</button>
        <small>Billing starts when your computer is ready.</small></div></div>
    </section>
    <dialog ref={dialog} className="labs-review" aria-labelledby="labs-review-title">
      <div className="labs-review-body">
        <header className="labs-review-heading">
          <div><h2 id="labs-review-title">{plan.name} rental</h2><p>Ubuntu Linux · {regions[region].name}</p></div>
          <img src={`/labs/computer-${plan.name.toLowerCase()}.webp`} alt="" width="112" height="64" />
        </header>
        <div className="labs-review-specs"><span>{plan.cpu} vCPUs</span><span>{plan.ram} GB RAM</span><span>{disk.gb} GB SSD</span></div>
        <section className="labs-reserve" aria-label="Rental pricing">
          <div className="labs-reserve-top"><div><span>Maximum reservation</span><strong>{format(total)} <small>credits</small></strong></div>
            <span className="labs-duration">{minutes} min</span></div>
          <p>{rate} credits per started minute while ready. Unused credits return to your wallet.</p>
          <details><summary>Price breakdown</summary><dl>
            <div><dt>Computer</dt><dd>{plan.rate} credits/min</dd></div>
            <div><dt>SSD upgrade</dt><dd>{diskPrice(disk.rate)}</dd></div>
            {account && <div><dt>Current balance</dt><dd>{format(balance)} credits</dd></div>}
          </dl></details>
        </section>
        {account && <form id="labs-launch" className="labs-launch" onSubmit={e=>{e.preventDefault();act('start');}}>
          <label htmlFor="labs-key">SSH public key</label>
          <p id="labs-key-help">Your computer uses a pair of keys to sign in to Ubuntu. Paste the public half here and keep the private half on your device.</p>
          <textarea id="labs-key" aria-describedby="labs-key-help" required maxLength={1800} rows={2} spellCheck={false} autoCapitalize="none" placeholder="ssh-rsa AAAA…" value={key} onChange={e=>{
            const value=e.target.value;
            e.target.setCustomValidity(value.trim() && !/^ssh-rsa\s/.test(value.trim())?'Paste the public key beginning with ssh-rsa from your .pub file.':'');
            setKey(value);
          }}/>
          <details className="labs-key-guide"><summary>How do I get my public key?</summary>
            <p>Open PowerShell on Windows or Terminal on Mac or Linux. If you already have an RSA key, skip to the second step.</p>
            <ol><li>Generate a key pair. Accept the default location if it is available and follow the passphrase prompt. Keep any existing key when prompted to overwrite it.
              <code>ssh-keygen -t rsa -b 3072</code></li>
              <li>Display the public key and copy the whole line beginning with <b>ssh-rsa</b>.
                <span>Windows PowerShell</span><code>Get-Content ~/.ssh/id_rsa.pub</code>
                <span>Mac or Linux</span><code>cat ~/.ssh/id_rsa.pub</code></li></ol>
          </details>
        </form>}
        <p className="labs-retention">Pausing keeps your files until the original end time. Ending the rental or reaching that time deletes them.</p>
        {error && <p role="alert">{error}</p>}
      </div>
      <footer className="labs-review-footer">
        <form method="dialog"><button className="labs-edit" autoFocus>Back to plans</button></form>
        {account ? <button className="labs-start" form="labs-launch" disabled={!canStart}>{active?'Rental already active':balance<total?'Insufficient credits':busy?'Starting…':slots===0?'Waiting for capacity':!(slots>0)?'Availability pending':'Start rental'}</button> : <Link className="labs-start" href="/?signin=1">Sign in to rent</Link>}
      </footer>
    </dialog>
  </main>;
}
