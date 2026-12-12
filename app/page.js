'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';
import PhoneProfile from './components/PhoneProfile';
import { needsPhoneName } from './components/phone-profile.mjs';
import AuthDialog from './components/AuthDialog';
import WorkspaceLanding from './components/workspace-landing';
import { useAccount } from './components/use-account';
import HomeHeader from './components/HomeHeader';
import headerStyles from './components/home-header.module.css';

function openSignupCourses(params) {
  const from = params.get('from');
  if (from && from !== 'workshop') return false;
  window.location.replace('/pricing?access=required');
  return true;
}

export default function Home() {
  const account = useAccount();
  const redirecting = useRef(false);
  useEffect(() => {
    if (redirecting.current || !account || needsPhoneName(account)) return;
    const params = new URLSearchParams(location.search);
    if (!params.has('signup') && !params.has('signin')) return;
    if (params.has('signup') && !account.academyAccess && openSignupCourses(params)) {
      redirecting.current = true;
      return;
    }
    const apps = new Map([
      ['alter','https://alter.beyondmarks.ai/'], ['workshop','https://dashboard.beyondmarks.ai/dashboard'],
      ['codex-device','https://dashboard.beyondmarks.ai/api/codex/device'], ['godmode','/godmode'],
      ['classroom-preview','/classroom-preview'],
      ['atlas','https://atlas.beyondmarks.ai/' + (location.hash.startsWith('#/') ? location.hash : '')],
      ['pricing','/pricing?resume=1' + (params.get('access') === 'required' ? '&access=required' : '')]
    ]);
    const codexRequest = params.get('codex_request');
    if (codexRequest && codexRequest.length <= 1024) {
      const authorize = new URL('https://dashboard.beyondmarks.ai/api/codex/authorize');
      authorize.search = new URLSearchParams(codexRequest);
      apps.set('codex', authorize.href);
    }
    const destination = apps.get(params.get('from'));
    if (destination) {
      redirecting.current = true;
      window.location.replace(destination);
    }
  }, [account]);
  let content;
  if (account === undefined) content = <main className="auth-loading" role="status">Opening Workspace…</main>;
  else if (!account) content = <AuthDialog standalone onSignupComplete={() => {
    if (!redirecting.current) redirecting.current = openSignupCourses(new URLSearchParams(location.search));
  }} />;
  else if (needsPhoneName(account)) content = <PhoneProfile account={account} />;
  else content = <WorkspaceLanding account={account} />;
  return <div className={headerStyles.home}>
    <HomeHeader />
    {content}
    {account !== undefined && !needsPhoneName(account) && <footer className={headerStyles.sponsors} aria-label="Technology providers">
      <p>Built with</p>
      <div className={headerStyles.sponsorMarks}>
        <span className={headerStyles.openaiMark}>
          <Image src="/sponsors/openai-blossom.svg" alt="" width={54} height={54} unoptimized />
          OpenAI
        </span>
        <span className={headerStyles.azureMark}>
          <Image src="/sponsors/microsoft-azure-4k.png" alt="" width={27} height={25} />
          Microsoft Azure
        </span>
      </div>
    </footer>}
  </div>;
}
