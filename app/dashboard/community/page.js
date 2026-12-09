import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { authCookie, getAccount } from '../../../lib/auth-proxy.mjs';
import CommunityBoard from './community-board';
import styles from './community.module.css';

export const metadata = { title: 'Developer Community | Beyond Marks', robots: { index: false, follow: false } };

export default async function CommunityPage() {
  const cookieStore = await cookies();
  const account = await getAccount(cookieStore.get(authCookie)?.value);
  if (!account) redirect('/?signin=1');
  const theme = cookieStore.get('academy-community-theme')?.value === 'dark' ? 'dark' : 'light';
  if (account.allowed === false || !account.academyAccess) {
    return <main className={styles.page} data-theme={theme}>
      <div className={styles.gate}>
        <h1>Developer Community</h1>
        <p>{account.allowed === false ? 'Community access is unavailable for your account.' : 'Join discussions with an active Academy membership.'}</p>
        {account.allowed !== false && <Link className={styles.primary} href="/pricing">View Academy plans</Link>}
      </div>
    </main>;
  }
  return <CommunityBoard initialTheme={theme} />;
}
