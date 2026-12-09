'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { accountRequest } from '../components/use-account';
import AuthDialog from '../components/AuthDialog';
import CommunityInbox, { useCommunityInbox } from './community/community-inbox';
import './sidebar.css';

function Icon({ name }) {
  const paths = {
    atlas: <><circle cx="12" cy="12" r="9"/><path d="m16 8-2.6 5.4L8 16l2.6-5.4Z"/></>,
    alter: <><path d="M20 13a7 7 0 0 1-7 7H8l-5 2 1.5-5A8 8 0 0 1 11 5"/><path d="m17 2 1.3 3.7L22 7l-3.7 1.3L17 12l-1.3-3.7L12 7l3.7-1.3Z"/></>,
    courses: <><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></>,
    home: <><path d="m3 10 9-7 9 7M5 9v11h5v-6h4v6h5V9"/></>,
    shop: <><path d="M4 9v11h16V9M3 9l2-6h14l2 6M3 9c0 4 5 4 5 0 0 4 8 4 8 0 0 4 5 4 5 0M9 20v-6h6v6"/></>,
    recharge: <><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18m-9 3v4m-2-2h4"/></>,
    agent: <><path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3ZM20 2v4M18 4h4"/></>,
    settings: <><path d="M4 6h3m4 0h9M4 12h9m4 0h3M4 18h5m4 0h7"/><circle cx="9" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="11" cy="18" r="2"/></>,
    notifications: <><path d="M5 10a7 7 0 0 1 14 0c0 6 2 6 2 7H3c0-1 2-1 2-7ZM9 21h6"/></>,
    profile: <><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></>,
    key: <><circle cx="8" cy="10" r="4"/><path d="m11 13 7 7m-2-2 2-2m-4 0 2-2"/></>,
    logout: <><path d="M10 4H5v16h5M14 8l4 4-4 4M9 12h12"/></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

export default function DashboardSidebar({ hasCourse, needsEmail, profile, workspaceOrigin = '', activePage = 'courses', communityAccess = false }) {
  const [active, setActive] = useState(activePage);
  const [profileOpen, setProfileOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [seenUpdates, setSeenUpdates] = useState(false);
  const [error, setError] = useState('');
  const menu = useRef(null);
  const profileButton = useRef(null);
  const dialog = useRef(null);
  const router = useRouter();
  const inbox = useCommunityInbox(communityAccess);

  useEffect(() => { setActive(activePage); }, [activePage]);

  useEffect(() => {
    if (!profileOpen) return;
    menu.current.querySelector('a,button')?.focus();
    function outside(event) { if (!menu.current?.contains(event.target) && !profileButton.current?.contains(event.target)) setProfileOpen(false); }
    function escape(event) { if (event.key === 'Escape') { setProfileOpen(false); profileButton.current?.focus(); } }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [profileOpen]);

  function select(name) {
    setProfileOpen(false);
    setActive(name);
    if (name === 'courses') {
      const heading = document.getElementById('course-library-title');
      if (!heading) { router.push(`${workspaceOrigin}/dashboard#course-library-title`); return; }
      heading?.focus({ preventScroll: true });
      heading?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }
    else {
      if (name === 'notifications') { setSeenUpdates(true); void inbox.request(); }
      dialog.current.showModal();
    }
  }

  async function logout() {
    try { await accountRequest({}, 'DELETE'); router.replace('/'); router.refresh(); }
    catch (error) { setError(error.message); }
  }

  return <>
    <aside className="workspace-rail" aria-label="Workspace sidebar">
      <span className="rail-glow" aria-hidden="true"/>
      <Link href={`${workspaceOrigin}/`} className="rail-brand" aria-label="Beyond Marks home">b<span>.</span></Link>
      <nav className="rail-main" aria-label="Workspace navigation">
        {hasCourse ? <button className="rail-item" data-label="Courses" aria-label="Courses" aria-current={active === 'courses' ? 'page' : undefined} onClick={() => select('courses')}><Icon name="courses"/></button>
          : <Link href={`${workspaceOrigin}/dashboard`} className="rail-item" data-label="Home" aria-label="Home" aria-current={active === 'courses' ? 'page' : undefined}><Icon name="home"/></Link>}
        <a href="https://dashboard.beyondmarks.ai/dashboard" className="rail-item" style={{ '--item-order': 1 }} data-label="Shop" aria-label="Shop" aria-current={active === 'shop' ? 'page' : undefined}><Icon name="shop"/></a>
        {['Atlas', 'Alter'].map((label, index) => <a key={label} href={`https://${label.toLowerCase()}.beyondmarks.ai/`} className="rail-item" style={{ '--item-order': index + 2 }} data-label={label} aria-label={label}><Icon name={label.toLowerCase()}/></a>)}
        <Link href={`${workspaceOrigin}/labs/enter`} className="rail-item" style={{ '--item-order': 4 }} data-label="Labs" aria-label="Labs" aria-current={active === 'labs' ? 'page' : undefined}>
          <img src={`${workspaceOrigin}/labs/icon.webp`} width="22" height="22" alt="" style={{ objectFit: 'contain' }}/>
        </Link>
        <Link href={`${workspaceOrigin}/dashboard/recharge`} className="rail-item" style={{ '--item-order': 5 }} data-label="Recharge" aria-label="Recharge" aria-current={active === 'recharge' ? 'page' : undefined}><Icon name="recharge"/></Link>
        <Link href={`${workspaceOrigin}/dashboard/community`} className="rail-item" style={{ '--item-order': 6 }} data-label="Developer Community" aria-label="Developer Community" aria-current={active === 'community' ? 'page' : undefined}><Icon name="profile"/></Link>
      </nav>
      <nav className="rail-footer" aria-label="Account tools">
        <a href="https://dashboard.beyondmarks.ai/account" className="rail-item" data-label="Settings" aria-label="Settings"><Icon name="settings"/></a>
        <button className="rail-item" data-label="Notifications" aria-label={inbox.unread ? `Notifications, ${inbox.unread} unread` : 'Notifications'} onClick={() => select('notifications')}>
          <Icon name="notifications"/>
          {inbox.unread > 0 ? <span className="rail-notification-count" aria-hidden="true">{inbox.unread > 99 ? '99+' : inbox.unread}</span>
            : (needsEmail || !seenUpdates) && <span className="rail-notification-dot" aria-hidden="true"/>}
        </button>
        <button ref={profileButton} className="rail-item rail-avatar" data-label="Your profile" aria-label="Your profile" aria-expanded={profileOpen} aria-controls="sidebar-profile-menu" onClick={() => { setProfileOpen(!profileOpen); setError(''); }}>{profile.photo ? <img src={profile.photo} alt=""/> : <span>{profile.name.slice(0, 1).toUpperCase()}</span>}</button>
      </nav>
    </aside>
    {profileOpen && <section ref={menu} id="sidebar-profile-menu" className="rail-profile-menu" aria-label="Profile menu">
      <div className="rail-profile-summary"><span className="rail-profile-initial">{profile.name.slice(0, 1).toUpperCase()}</span><div><strong>{profile.name}</strong><span>{profile.language} · Your workspace</span></div></div>
      <a href="https://dashboard.beyondmarks.ai/account"><Icon name="profile"/>Profile &amp; security<span aria-hidden="true">↗</span></a>
      <button type="button" onClick={() => { setProfileOpen(false); setResetOpen(true); }}><Icon name="key"/>Forgot password?<span aria-hidden="true">↗</span></button>
      <button className="rail-logout" onClick={logout}><Icon name="logout"/>Log out<span aria-hidden="true">↗</span></button>
      {error && <p role="alert">{error}</p>}
    </section>}
    {resetOpen && <AuthDialog initialRecovery={profile.email || ''} onClose={() => { setResetOpen(false); profileButton.current?.focus(); }} onPasswordReset={() => window.location.assign('/?signin=1&reset=1')} />}
    <dialog ref={dialog} className="rail-dialog" aria-labelledby="rail-dialog-title" onClick={event => { if (event.target === dialog.current) dialog.current.close(); }}>
      <button className="rail-dialog-close" aria-label="Close sidebar panel" onClick={() => dialog.current.close()}>×</button>
      <span className="rail-panel-icon"><Icon name="notifications"/></span>
      <p className="rail-eyebrow">BEYOND MARKS WORKSPACE</p>
      <h2 id="rail-dialog-title">Your workspace updates</h2>
      {communityAccess && <CommunityInbox inbox={inbox} open={href => { dialog.current.close(); router.push(href); }} />}
      <div className="rail-updates">{needsEmail && <article><a href="/dashboard#add-email" onClick={() => dialog.current.close()}>Add and verify your email address</a></article>}<article><span className="rail-update-symbol"><Icon name="courses"/></span><div><h3>Your learning path is ready</h3><p>Explore 12 system design sessions and 120 class outlines. Recordings are coming soon.</p></div></article><article><span className="rail-update-symbol"><Icon name="agent"/></span><div><h3>A new learning companion</h3><p>AI Agent is coming soon. A new way to ask, explore and learn.</p></div></article></div>
    </dialog>
  </>;
}
