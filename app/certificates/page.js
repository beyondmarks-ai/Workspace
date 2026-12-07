import Link from 'next/link';
import { certificateDate, demoCertificate, getCertificate } from '../../lib/academy-certificates.mjs';
import styles from './certificates.module.css';

export const metadata = {
  title: 'Verify a Certificate | Beyond Marks Online',
  description: 'Verify a Beyond Marks AI Academy certificate and view its completion date.',
  robots: { index: false, follow: true },
};

const messages = {
  'invalid-id': ['Check the certificate ID', 'Enter the ID exactly as it appears on your certificate.'],
  'not-found': ['Certificate not found', 'Check the certificate ID and try again.'],
  revoked: ['Certificate revoked', 'This certificate is no longer valid.'],
  unavailable: ['Verification unavailable', 'Official records are unavailable at the moment.'],
};

export default async function CertificatesPage({ searchParams }) {
  const { id: supplied } = await searchParams;
  const id = typeof supplied === 'string' ? supplied.trim().toUpperCase() : '';
  const demo = id === demoCertificate.id;
  const certificate = id && !demo ? getCertificate(id) : null;
  const valid = certificate?.status === 'valid';
  const message = certificate && messages[certificate.status];
  const date = demo ? demoCertificate.completionDate : certificate?.completionDate;

  return <main className={styles.page}>
    <header className={styles.header}>
      <Link className={styles.brand} href="/">Beyond Marks Online</Link>
      <Link href="/about#certificate">About the Academy</Link>
    </header>
    <div className={styles.main}>
      <h1>Verify a certificate</h1>
      <p className={styles.intro}>Enter the certificate ID to check its validity and completion date.</p>
      <form className={styles.form} action="/certificates">
        <label htmlFor="certificate-id">Certificate ID</label>
        <div className={styles.field}>
          <input id="certificate-id" name="id" defaultValue={id.slice(0, 35)} maxLength={35}
            autoComplete="off" autoCapitalize="characters" spellCheck={false} required />
          <button className={styles.button} type="submit">Verify</button>
        </div>
        <Link className={styles.sample} href="/certificates?id=DEMO" prefetch={false}>Try the demo</Link>
      </form>
      {(demo || valid || message) && <section className={styles.result} aria-labelledby="certificate-result">
        <h2 id="certificate-result">{demo ? 'Demo certificate' : valid ? 'Valid certificate' : message[0]}</h2>
        {message && <p>{message[1]}</p>}
        {demo && <p>This is a sample. It has no official validity.</p>}
        {date && <dl>
          <div><dt>{demo ? 'Sample completion date' : 'Completion date'}</dt>
            <dd><time dateTime={date}>{certificateDate(date)}</time></dd></div>
          <div><dt>Certificate ID</dt><dd className={styles.identifier}>{id}</dd></div>
        </dl>}
        {demo && <a className={styles.button} href={demoCertificate.image} download="beyond-marks-certificate-demo.webp">Download sample</a>}
        {valid && <a className={styles.button} href={`/certificates/download?id=${encodeURIComponent(id)}`}>Download certificate</a>}
      </section>}
    </div>
  </main>;
}
