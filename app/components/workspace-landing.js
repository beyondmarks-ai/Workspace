import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef } from 'react';
import PricingBackdrop from './PricingBackdrop';
import { previewDashboardUrl } from './preview-session.mjs';
import styles from './workspace-landing.module.css';

export default function WorkspaceLanding({ account, onSignIn }) {
  const router = useRouter();
  const welcome = useRef(null);
  const entering = useRef(false);
  const href = previewDashboardUrl(account?.plan);

  async function enter(event) {
    event.preventDefault();
    if (entering.current) return;
    entering.current = true;
    try {
      const panel = welcome.current;
      if (panel.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const motion = panel.animate([
          { transform: 'scale(1)', opacity: 1 },
          { transform: 'scale(1.045)', opacity: 0.65 },
        ], { duration: 260, easing: 'ease-in-out' });
        await motion.finished;
        motion.reverse();
      }
      if (!welcome.current) return;
      if (account === null) onSignIn();
      else router.push(href);
    } finally {
      entering.current = false;
    }
  }

  return (
    <main className={styles.page}>
      <PricingBackdrop />
      <div className={styles.welcome} ref={welcome}>
        <h1 className={styles.heading}>
          <span className={styles.greeting}>Welcome to</span>{' '}
          <span className={styles.name}>Beyond Marks</span>
        </h1>
        <span className={styles.online}>Online</span>
        <Link
          className={styles.enter}
          href={href}
          onNavigate={enter}
        >
          <span className={styles.enterLabel}>Enter <span aria-hidden="true">&#8594;</span></span>
        </Link>
      </div>
    </main>
  );
}
