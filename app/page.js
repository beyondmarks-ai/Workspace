"use client";

import { useState, useEffect } from 'react';
import AuthDialog from './components/AuthDialog';
import WorkspaceLanding from './components/workspace-landing';
import { accountRequest, useAccount } from './components/use-account';

export default function Home() {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const account = useAccount();
  useEffect(() => { if (new URLSearchParams(window.location.search).has('signin')) setOpen(true); }, []);

  async function signOut() {
    setError('');
    try { await accountRequest(null, 'DELETE'); }
    catch (failure) { setError(failure.message); }
  }

  return (
    <>
      <WorkspaceLanding account={account} onSignIn={() => setOpen(true)} onSignOut={signOut} accountError={error} />
      {open && <AuthDialog onClose={() => setOpen(false)} />}
    </>
  );
}
