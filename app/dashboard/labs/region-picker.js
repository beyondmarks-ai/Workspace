'use client';

import { useEffect, useRef, useState } from 'react';
import regions from '../../../labs-service/regions.json';

const regionOptions = Object.entries(regions).sort((a, b) => a[1].name.localeCompare(b[1].name));

export function useRegionAvailability(region) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    let active = true;
    let timer;
    let controller;
    async function check() {
      clearTimeout(timer);
      controller?.abort();
      const current = new AbortController();
      controller = current;
      try {
        const response = await fetch('/api/labs/availability?region=' + region, {signal:current.signal, cache:'no-store'});
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (active && !current.signal.aborted) setResult(data);
      } catch {
        if (active && !current.signal.aborted) setResult({region, slots:{}});
      } finally {
        if (active && !current.signal.aborted) timer = setTimeout(check, 30000);
      }
    }
    check();
    window.addEventListener('focus', check);
    return () => {
      active = false;
      clearTimeout(timer);
      controller?.abort();
      window.removeEventListener('focus', check);
    };
  }, [region]);

  return result;
}

export function RegionPicker({ plan, region, onChange, result }) {
  const picker = useRef(null);
  const [query, setQuery] = useState('');
  const choices = regionOptions.filter(([, info]) => info.plans.includes(plan));
  const visible = choices.filter(([, info]) => (info.name + ' ' + info.area).toLowerCase().includes(query.trim().toLowerCase()));
  const areas = [...new Set(visible.map(([, info]) => info.area))].sort();
  const loading = result?.region !== region;
  const count = result?.slots?.[plan];
  const status = loading ? 'Checking availability…' : count == null ? 'Availability unknown'
    : count === 0 ? 'Waiting for capacity' : count + ' available';
  return <section className="labs-region" aria-labelledby="labs-region-heading">
    <h2 id="labs-region-heading">Choose a region</h2>
    <div className="labs-location">
      <div className="labs-place">
        <svg viewBox="0 0 56 56" aria-hidden="true" className="labs-globe" fill="none" stroke="currentColor" strokeWidth="1.3">
          <g transform="rotate(-22 28 28)"><circle cx="28" cy="28" r="20"/><ellipse cx="28" cy="28" rx="10" ry="20"/><ellipse cx="28" cy="28" rx="20" ry="8"/><path d="M8 28h40M28 8v40"/></g>
          <circle cx="41" cy="18" r="4" fill="#e9b991" stroke="#332820" strokeWidth="2"/>
        </svg>
        <div><small>{regions[region].area}</small><strong>{regions[region].name}</strong></div>
      </div>
      <div className="labs-live"><span className="labs-region-status" role="status" data-state={loading || count == null ? 'unknown' : count ? 'open' : 'full'}>{status}</span><small>Regional quota · updates every 30s</small></div>
      <button className="labs-region-change" aria-haspopup="dialog" onClick={() => {
        setQuery(''); picker.current.showModal();
      }}>Change region <span aria-hidden="true">↗</span></button>
    </div>
    <dialog ref={picker} className="labs-region-dialog" aria-labelledby="region-dialog-title">
      <header><h2 id="region-dialog-title">Select a region</h2><form method="dialog"><button aria-label="Close region picker">×</button></form></header>
      <input autoFocus type="search" aria-label="Search regions" placeholder="Search regions" value={query} onChange={e => setQuery(e.target.value)}/>
      <div className="labs-region-list">
        {areas.map(area => <section key={area}><h3>{area}</h3>
          {visible.filter(([, info]) => info.area === area).map(([id, info]) =>
            <button key={id} aria-pressed={id === region} onClick={() => {
              onChange(id); picker.current.close();
            }}>{info.name}<span aria-hidden="true">{id === region ? '✓' : ''}</span></button>)}
        </section>)}
        {!visible.length && <p>No matching regions.</p>}
      </div>
    </dialog>
  </section>;
}
