'use client';

import PhoneProfile from './components/PhoneProfile';
import { needsPhoneName } from './components/phone-profile.mjs';
import AuthDialog from './components/AuthDialog';
import WorkspaceLanding from './components/workspace-landing';
import { useAccount } from './components/use-account';

export default function Home() {
  const account = useAccount();
  if (account === undefined) return <main className="auth-loading" role="status">Opening Workspace…</main>;
  if (!account) return <AuthDialog standalone />;
  if (needsPhoneName(account)) return <PhoneProfile account={account} />;
  return <WorkspaceLanding account={account} />;
}
