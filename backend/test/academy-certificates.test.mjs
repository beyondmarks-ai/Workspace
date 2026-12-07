import assert from 'node:assert/strict';
import test from 'node:test';
import { certificateDate, getCertificate } from '../../lib/academy-certificates.mjs';

const id = 'BM-0123456789ABCDEF0123456789ABCDEF';
const issued = { status: 'valid', completionDate: '2026-12-07', pdfUrl: 'https://example.test/issued.pdf' };
const registry = record => JSON.stringify({ [id]: record });

test('returns only an issued certificate with a real completion date and a secure PDF URL', () => {
  assert.deepEqual(getCertificate(id, registry(issued)), issued);
  assert.equal(certificateDate(issued.completionDate), '7 December 2026');
  for (const completionDate of ['2026-02-30', '2026-13-07', 'yesterday']) {
    assert.deepEqual(getCertificate(id, registry({ ...issued, completionDate })), { status: 'unavailable' });
  }
  for (const pdfUrl of ['http://example.test/issued.pdf', 'https://user:secret@example.test/issued.pdf', '/issued.pdf']) {
    assert.deepEqual(getCertificate(id, registry({ ...issued, pdfUrl })), { status: 'unavailable' });
  }
});

test('fails closed for sample, unknown, revoked and unavailable records', () => {
  assert.deepEqual(getCertificate('DEMO', registry(issued)), { status: 'invalid-id' });
  assert.deepEqual(getCertificate(id, registry({ ...issued, status: 'revoked' })), { status: 'revoked' });
  assert.deepEqual(getCertificate(id, '{}'), { status: 'not-found' });
  assert.deepEqual(getCertificate(id, ''), { status: 'unavailable' });
  assert.deepEqual(getCertificate(id, '["not a registry"]'), { status: 'unavailable' });
  assert.deepEqual(getCertificate(id, '{'), { status: 'unavailable' });
});
