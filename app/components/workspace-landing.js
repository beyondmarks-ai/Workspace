import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import PricingBackdrop from './PricingBackdrop';
import { previewDashboardUrl } from './preview-session.mjs';
import styles from './workspace-landing.module.css';

export default function WorkspaceLanding({ account, onSignIn, signInOpen }) {
  const router = useRouter();
  const scene = useRef(null);
  const button = useRef(null);
  const zoom = useRef(null);
  const entering = useRef(false);
  const href = previewDashboardUrl(account?.plan);

  useEffect(() => {
    if (!signInOpen) {
      zoom.current?.cancel();
      entering.current = false;
    }
  }, [signInOpen]);

  async function enter(event) {
    event.preventDefault();
    if (entering.current) return;
    entering.current = true;

    const panel = scene.current;
    if (panel.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const rect = button.current.getBoundingClientRect();
      const bounds = panel.getBoundingClientRect();
      // Aim just above the label so the button surface fills the final frame.
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height * .2;
      panel.style.transformOrigin = `${x - bounds.left}px ${y - bounds.top}px`;
      const dx = window.innerWidth / 2 - x;
      const dy = window.innerHeight / 2 - y;
      const scale = Math.max(2 * window.innerWidth / rect.width, 4 * window.innerHeight / rect.height);
      const depth = 1000 * (1 - 1 / scale);
      zoom.current = panel.animate([
        { transform: 'translate(0, 0) perspective(1000px) translateZ(0)' },
        { transform: `translate(${dx}px, ${dy}px) perspective(1000px) translateZ(${depth}px)` },
      ], { duration: 550, easing: 'cubic-bezier(.36,.08,.36,1)', fill: 'forwards' });
      await zoom.current.finished;
    }
    if (!scene.current) return;
    if (account === null) onSignIn();
    else router.push(href);
  }

  return (
    <main className={styles.viewport}>
      <div className={styles.page} ref={scene}>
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
            <span className={styles.enterLabel}>Enter <span aria-hidden="true">&#8594;</span></span>
          </Link>
        </div>
      </div>
    </main>
  );
}
