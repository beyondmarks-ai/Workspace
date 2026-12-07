'use client';

import { useEffect, useState } from 'react';

const endpoint = '/api/admin/academy';
export async function updateAcademy(payload) {
  const response = await fetch(endpoint, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error || 'Could not save this change.'), { status: response.status });
  return result;
}

export default function Coupons() {
  const [coupons, setCoupons] = useState(null);
  const [code, setCode] = useState('');
  const [percent, setPercent] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    const response = await fetch(endpoint, { cache: 'no-store' });
    if (!response.ok) throw new Error('Could not load coupons. Refresh Godmode and try again.');
    setCoupons((await response.json()).coupons);
  }

  useEffect(() => { load().catch(reason => setError(reason.message)); }, []);

  async function save(payload) {
    setBusy(true);
    setError('');
    try {
      const { coupon } = await updateAcademy(payload);
      setCoupons(current => [...(current || []).filter(item => item.code !== coupon.code), coupon].sort((a,b) => a.code.localeCompare(b.code)));
      if (payload.action === 'create-coupon') { setCode(''); setPercent(''); }
    } catch (reason) { setError(reason.message); }
    finally { setBusy(false); }
  }

  return <section className="admin-card" aria-labelledby="coupon-heading">
    <div className="admin-card-heading">
      <div><h2 id="coupon-heading">Discount coupons</h2><p>Coupons apply to Workspace plans. Turn off a code to stop new orders from using it.</p></div>
    </div>
    <form className="godmode-coupon-form" onSubmit={event => { event.preventDefault(); void save({ action: 'create-coupon', code, percent: Number(percent) }); }}>
      <label>Coupon code<input value={code} onChange={event => setCode(event.target.value.toUpperCase())} required minLength={3} maxLength={24} pattern="[A-Z0-9][A-Z0-9_\-]{2,23}" /></label>
      <label>Discount (%)<input value={percent} onChange={event => setPercent(event.target.value)} required type="number" min="1" max="99" step="1" /></label>
      <button className="gm-primary" type="submit" disabled={busy || !coupons}>Create coupon</button>
    </form>
    {error && <p className="admin-error" role="alert">{error}</p>}
    {!error && !coupons && <div className="gm-empty"><p role="status">Loading coupons…</p></div>}
    {coupons?.length === 0 && <div className="gm-empty"><strong>No coupons yet</strong></div>}
    {coupons?.length > 0 && <ul className="godmode-coupon-list">
      {coupons.map(coupon => <li key={coupon.code}>
        <strong>{coupon.code}</strong><span>{coupon.percent}% off</span>
        {coupon.disabledAt ? <span className="gm-status">Disabled</span> : <button type="button" disabled={busy} onClick={() => save({ action: 'disable-coupon', code: coupon.code })}>Disable</button>}
      </li>)}
    </ul>}
  </section>;
}
