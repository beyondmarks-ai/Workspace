"use client";

import { useState, useEffect } from 'react';
import AuthDialog from './components/AuthDialog';
import WorkspaceLanding from './components/workspace-landing';
import { useAccount } from './components/use-account';

export default function Home() {
  const [open, setOpen] = useState(false);
  const account = useAccount();
  useEffect(() => { if (new URLSearchParams(window.location.search).has('signin')) setOpen(true); }, []);

  return (
    <>
      <WorkspaceLanding account={account} signInOpen={open} onSignIn={() => setOpen(true)} />
      {open && <AuthDialog onClose={() => setOpen(false)} />}
    </>
  );
}
