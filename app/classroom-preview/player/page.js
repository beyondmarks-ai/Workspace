import Link from 'next/link';
import { PricingOrnaments } from '../../components/PricingBackdrop';
import PlayerPreview from '../../dashboard/player-preview/player-preview';
import styles from '../../dashboard/player-preview/player.module.css';

export default function SamplePlayer() {
  return <main className={styles.page}>
    <PricingOrnaments />
    <div className={styles.sheet}>
      <header className={styles.mast}><span>Beyond Marks Online</span><Link href="/classroom-preview">Back to classroom preview</Link></header>
      <PlayerPreview sampleOnly />
    </div>
  </main>;
}
