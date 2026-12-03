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
  return <h1 className="classroom-island">Welcome, <bdi>{activeAccount?.name || account.name || 'Student'}</bdi></h1>;
}
