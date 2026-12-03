import Link from 'next/link';
import PricingBackdrop from './PricingBackdrop';
import { previewDashboardUrl } from './preview-session.mjs';
import styles from './workspace-landing.module.css';

export default function WorkspaceLanding({ account, onSignIn }) {
  return (
    <main className={styles.page}>
      <PricingBackdrop />
      <h1 className={styles.welcome}>
        <span className={styles.greeting}>Welcome to Beyond Marks</span>
        <Link
          className={styles.online}
          href={previewDashboardUrl(account?.plan)}
          aria-label="Online — enter Workspace"
          onClick={event => {
            if (account === null && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
              event.preventDefault();
              onSignIn();
            }
          }}
        >Online</Link>
      </h1>
    </main>
  );
}
