'use client';

import { useState } from 'react';

export default function EmailCodeField({ name, label }) {
  const [digits, setDigits] = useState('');
  return <label className="auth-field auth-email-code">
    {label}
    <span className="auth-code-control">
      <input name={name} value={digits} onChange={event => setDigits(event.currentTarget.value.replace(/[^0-9]/g, '').slice(0, 6))}
        inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required autoFocus />
      <span className="auth-code-digits" aria-hidden="true">
        {Array.from({ length: 6 }, (_, index) => <span key={index} data-current={index === Math.min(digits.length, 5) || undefined}>{digits[index] || '·'}</span>)}
      </span>
    </span>
  </label>;
}
