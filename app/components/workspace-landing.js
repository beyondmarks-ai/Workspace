import Link from 'next/link';
import PricingBackdrop from './PricingBackdrop';
import { previewDashboardUrl } from './preview-session.mjs';
import styles from './workspace-landing.module.css';

export default function WorkspaceLanding({ account, onSignIn }) {
  return (
    <main className={styles.page}>
      <PricingBackdrop />
      <div className={styles.welcome}>
        <h1 className={styles.heading}>
          <span className={styles.greeting}>Welcome to</span>{' '}
          <span className={styles.name}>Beyond Marks</span>
        </h1>
        <span className={styles.online}>Online</span>
        <Link
          className={styles.enter}
          href={previewDashboardUrl(account?.plan)}
          onClick={event => {
            if (account === null && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
              event.preventDefault();
              onSignIn();
            }
          }}
        >
          <span className={styles.enterLabel}>Enter <span aria-hidden="true">&#8594;</span></span>
        </Link>
      </div>
    </main>
  );
}
