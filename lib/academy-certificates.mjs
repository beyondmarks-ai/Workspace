const officialId = /^BM-[A-F0-9]{32}$/;
const completionFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });

export const demoCertificate = {
  id: 'DEMO',
  completionDate: '2026-12-07',
  image: '/course/certificate-demo.webp',
};

export function getCertificate(id, registry = process.env.ACADEMY_CERTIFICATES_JSON) {
  if (!officialId.test(id)) return { status: 'invalid-id' };
  if (!registry) return { status: 'unavailable' };

  try {
    const records = JSON.parse(registry);
    if (!records || typeof records !== 'object' || Array.isArray(records)) return { status: 'unavailable' };
    if (!Object.hasOwn(records, id)) return { status: 'not-found' };
    const record = records[id];
    if (record?.status === 'revoked') return { status: 'revoked' };

    if (record?.status !== 'valid' || !/^\d{4}-\d{2}-\d{2}$/.test(record.completionDate)) {
      return { status: 'unavailable' };
    }
    const date = new Date(record.completionDate);
    const url = new URL(record.pdfUrl);
    if (date.toISOString().slice(0, 10) !== record.completionDate || url.protocol !== 'https:' || url.username || url.password) {
      return { status: 'unavailable' };
    }
    return { status: 'valid', completionDate: record.completionDate, pdfUrl: url.href };
  } catch {
    return { status: 'unavailable' };
  }
}

export function certificateDate(date) {
  return completionFormat.format(new Date(date));
}
