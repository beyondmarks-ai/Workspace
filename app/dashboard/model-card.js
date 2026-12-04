'use client';

import { useEffect } from 'react';
import { useAccount } from '../components/use-account';

export default function StudentWelcome({ account }) {
  const activeAccount = useAccount();
  useEffect(() => {
    if (activeAccount === null) window.location.replace('/?signin=1');
    else if (activeAccount && activeAccount.id !== account.id) window.location.reload();
  }, [activeAccount, account.id]);

  if (activeAccount === null) return null;
  const student = activeAccount || account;
  const balance = Number(student.credits ?? 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
  return <div className="classroom-island">
    <h1>Welcome, <bdi>{student.name || 'Student'}</bdi></h1>
    <p className="island-balance" aria-live="polite"><strong>{balance}</strong> credits</p>
  </div>;
}
