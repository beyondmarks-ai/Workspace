import { cookies } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { authCookie, getAccount } from '../../../lib/auth-proxy.mjs';
import RechargeForm from './recharge-form';
import styles from './recharge.module.css';

export const metadata = { title: 'Recharge credits | Beyond Marks' };

export default async function RechargePage() {
  const account = await getAccount((await cookies()).get(authCookie)?.value);
  if (!account) redirect('/?signin=1');
  return <main className={styles.page}>
    <section className={styles.card} aria-labelledby="recharge-title">
      <h1 id="recharge-title">Recharge credits</h1>
      {account.rechargeEligible === true
        ? <RechargeForm accountId={account.id} initialBalance={account.credits} />
        : <>
          <p>Credit recharges are available with an active Interactive or All Access plan.</p>
          <Link className={styles.plans} href="/pricing">View plans</Link>
        </>}
    </section>
  </main>;
}
