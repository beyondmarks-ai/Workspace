import Link from 'next/link';
import { PricingOrnaments } from '../../components/PricingBackdrop';
import PlayerPreview from './player-preview';
import styles from './player.module.css';

export const metadata = { title: 'Video player preview · Beyond Marks Online', robots: { index: false } };

export default function Page() {
  return <main className={styles.page}>
    <PricingOrnaments />
    <div className={styles.sheet}>
      <header className={styles.mast}><span>Beyond Marks Online</span><Link href="/dashboard">Back to classroom</Link></header>
      <PlayerPreview />
    </div>
  </main>;
}
