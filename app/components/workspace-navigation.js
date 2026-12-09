'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import DashboardSidebar from '../dashboard/sidebar';
import { useAccount } from './use-account';
import { needsSharedSidebar } from './navigation-scope.mjs';
import './workspace-navigation.css';

export default function WorkspaceNavigation({ workspaceOrigin = '' }) {
  const pathname = usePathname();
  if (!needsSharedSidebar(pathname)) return null;
  return <AccountNavigation key={pathname} pathname={pathname} workspaceOrigin={workspaceOrigin}/>;
}

function AccountNavigation({ pathname, workspaceOrigin }) {
  const account = useAccount();
  const [photo, setPhoto] = useState('');
  useEffect(() => {
    setPhoto('');
    if (!account) return;
    try {
      const saved = JSON.parse(localStorage.getItem(`flowcus-student-profile:${account.id}`) || '{}');
      if (typeof saved?.photo === 'string' && saved.photo.length < 2800000 && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(saved.photo)) setPhoto(saved.photo);
    } catch { /* A missing local photo falls back to the account initial. */ }
  }, [account?.id]);
  if (!account) return null;

  const activePage = workspaceOrigin ? 'shop' : pathname === '/dashboard/community' ? 'community' : pathname === '/dashboard/recharge' ? 'recharge' : pathname === '/dashboard/labs' ? 'labs' : pathname === '/dashboard' ? 'courses' : pathname.startsWith('/dashboard/projects') ? 'projects' : pathname.startsWith('/dashboard/notes') ? 'notes' : '';
  return <div className="beyondmarks-navigation">
    <DashboardSidebar key={account.id} workspaceOrigin={workspaceOrigin} activePage={activePage} hasCourse={false}
      communityAccess={Boolean(account.academyAccess && account.allowed !== false && !workspaceOrigin)}
      needsEmail={Boolean(account.verifiedPhone && !account.email)} profile={{ name: account.name || 'Student', email: account.email, language: account.preferredLanguage || 'English', photo }}/>
  </div>;
}
