import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef } from 'react';
import PricingBackdrop from './PricingBackdrop';
import { previewDashboardUrl } from './preview-session.mjs';
import styles from './workspace-landing.module.css';

export default function WorkspaceLanding({ account }) {
  const router = useRouter();
  const button = useRef(null);
  const entering = useRef(false);
  const href = account?.academyAccess ? previewDashboardUrl(account.plan) : '/pricing?access=required';

  async function enter(event) {
    event.preventDefault();
    if (entering.current) return;

    if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      router.push(href);
      return;
    }

    entering.current = true;
    const link = button.current;
    const rect = link.getBoundingClientRect();
    const root = document.documentElement;
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const width = root.clientWidth;
    const height = window.innerHeight;
    // Grow the capsule in proportion until its straight-sided center covers every corner.
    const scale = Math.max(2 * Math.max(x, width - x) / (rect.width - rect.height),
      2 * Math.max(y, height - y) / rect.height) + .1;
    function pillInsets(size) {
      const halfWidth = rect.width * size / 2;
      const halfHeight = rect.height * size / 2;
      return `${y - halfHeight}px ${width - x - halfWidth}px ${height - y - halfHeight}px ${x - halfWidth}px`;
    }
    root.style.setProperty('--enter-start', pillInsets(1));
    root.style.setProperty('--enter-end', pillInsets(scale));
    root.classList.add('workspace-opening');

    try {
      const transition = document.startViewTransition(() => new Promise(resolve => {
        // Capture the actual destination once Next navigates.
        const observer = new MutationObserver(() => {
          if (!link.isConnected) finish();
        });
        function finish() {
          observer.disconnect();
          clearTimeout(timeout);
          resolve();
        }
        const timeout = setTimeout(finish, 2500);
        observer.observe(document.body, { childList: true, subtree: true });
        router.push(href);
      }));
      await transition.finished;
    } finally {
      root.classList.remove('workspace-opening');
      root.style.removeProperty('--enter-start');
      root.style.removeProperty('--enter-end');
      entering.current = false;
    }
  }

  return (
    <main className={styles.viewport}>
      <div className={styles.page}>
        <PricingBackdrop />
        <div className={styles.welcome}>
          <h1 className={styles.heading}>
            <span className={styles.greeting}>Welcome to</span>{' '}
            <span className={styles.name}>Beyond Marks</span>
          </h1>
          <span className={styles.online}>Online</span>
          <Link
            className={styles.enter}
            ref={button}
            href={href}
            onNavigate={enter}
          >
            <span className={styles.enterLabel}>{account?.academyAccess ? 'Enter' : 'Choose a course'} <span aria-hidden="true">&#8594;</span></span>
          </Link>
        </div>
      </div>
    </main>
  );
}
