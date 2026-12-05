'use client';

import { useEffect, useState } from 'react';
import regions from './regions.json';

const regionOptions = Object.entries(regions).sort((a, b) => a[1].name.localeCompare(b[1].name));

export function RegionPicker({ plan, region, onChange }) {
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

  const loading = result?.region !== region;
  const count = result?.slots?.[plan];
  const status = loading ? 'Checking availability…' : count == null ? 'Availability unknown'
    : count === 0 ? 'Waiting for capacity' : count + ' available';
  return <section className="labs-region">
    <label htmlFor="labs-region">Region</label>
    <select id="labs-region" value={region} onChange={e => onChange(e.target.value)}>
      {regionOptions.filter(([, info]) => info.plans.includes(plan)).map(([id, info]) =>
        <option key={id} value={id}>{info.name}</option>)}
    </select>
    <span className="labs-region-status" role="status" data-state={loading || count == null ? 'unknown' : count ? 'open' : 'full'}>{status}</span>
    <small>Based on regional quota. Updates every 30 seconds while this page is open.</small>
  </section>;
}
