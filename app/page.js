'use client';

import PhoneProfile from './components/PhoneProfile';
import { needsPhoneName } from './components/phone-profile.mjs';
import AuthDialog from './components/AuthDialog';
import WorkspaceLanding from './components/workspace-landing';
import { useAccount } from './components/use-account';
import HomeHeader from './components/HomeHeader';
import headerStyles from './components/home-header.module.css';

export default function Home() {
  const account = useAccount();
  let content;
  if (account === undefined) content = <main className="auth-loading" role="status">Opening Workspace…</main>;
  else if (!account) content = <AuthDialog standalone />;
  else if (needsPhoneName(account)) content = <PhoneProfile account={account} />;
  else content = <WorkspaceLanding account={account} />;
  return <div className={headerStyles.home}><HomeHeader />{content}</div>;
}
