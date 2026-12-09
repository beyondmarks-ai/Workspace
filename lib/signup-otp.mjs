import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { validRegistrationEmail } from './registration-email.mjs';
import { EmailClient } from '@azure/communication-email';

const ttl = 10 * 60_000;
let database;

function reject(message, status = 400) { throw Object.assign(new Error(message), { signupStatus: status }); }
function digest(value) {
  return createHmac('sha256', process.env.SIGNUP_EMAIL_CONNECTION).update(value).digest('hex');
}
function db() {
  if (!database) {
    const dir = path.join(tmpdir(), 'beyondmarks-signup');
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const store = new DatabaseSync(path.join(dir, 'codes.sqlite'));
    store.exec('PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS codes(id TEXT PRIMARY KEY, email TEXT, phone TEXT, hash TEXT, created INTEGER, tries INTEGER DEFAULT 0, used INTEGER DEFAULT 0, ip TEXT)');
    if (!store.prepare('PRAGMA table_info(codes)').all().some(column => column.name === 'ip')) {
      try { store.exec('ALTER TABLE codes ADD COLUMN ip TEXT'); }
      catch (error) { if (!error.message.includes('duplicate column name: ip')) throw error; }
    }
    database = store;
  }
  return database;
}

function reserveCode(email, phone, now, ip) {
  const store = db(), id = randomUUID(), code = String(randomInt(100000, 1000000));
  const recipient = digest(email), mobile = digest(phone);
  store.exec('BEGIN IMMEDIATE');
  try {
    store.prepare('DELETE FROM codes WHERE created < ?').run(now - 3600000);
    const count = store.prepare('SELECT count(*) AS total, max(created) AS latest FROM codes WHERE email=?').get(recipient);
    if (count.total >= 5 || (count.latest && now - count.latest < 60000)) reject('Please wait before requesting another code.', 429);
    if (ip && store.prepare('SELECT count(*) AS n FROM codes WHERE ip=?').get(ip).n >= 20) {
      reject('Too many requests. Try again later.', 429);
    }
    if (store.prepare('SELECT count(*) AS n FROM codes').get().n >= 200) reject('Too many requests. Try again later.',429);
    // Pending sends count toward throttling but cannot verify an account.
    store.prepare('INSERT INTO codes (id,email,phone,hash,created,used,ip) VALUES (?,?,?,?,?,2,?)').run(id,recipient,mobile,digest(id + code),now,ip ?? null);
    store.exec('COMMIT');
  } catch (error) { store.exec('ROLLBACK'); throw error; }
  return { id, code };
}

function activateCode(id) {
  const store = db();
  store.exec('BEGIN IMMEDIATE');
  try {
    const row = store.prepare('UPDATE codes SET used=0 WHERE id=? AND used=2 RETURNING rowid,email').get(id);
    if (!row) reject('A newer email code was sent. Use the latest code.', 409);
    store.prepare('UPDATE codes SET used=3 WHERE email=? AND rowid<?').run(row.email,row.rowid);
    store.exec('COMMIT');
  } catch (error) { store.exec('ROLLBACK'); throw error; }
}

export function issueCode(email, phone, now = Date.now()) {
  const challenge = reserveCode(email, phone, now);
  activateCode(challenge.id);
  return challenge;
}

export function acceptCode(body, now = Date.now()) {
  const { email, phone } = contacts(body);
  if (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 100 || typeof body.password !== 'string' || body.password.length < 8 || body.password.length > 128) reject('Check your name and password.');
  if (typeof body.challengeId !== 'string' || !/^[0-9a-f-]{36}$/.test(body.challengeId) ||
      typeof body.emailCode !== 'string' || !/^\d{6}$/.test(body.emailCode)) reject('Enter the six-digit email code.');
  const row = db().prepare('UPDATE codes SET tries=tries+1 WHERE id=? AND email=? AND phone=? AND created>? AND tries<5 AND used=0 RETURNING hash').get(body.challengeId,digest(email),digest(phone),now-ttl);
  if (!row || !timingSafeEqual(Buffer.from(row.hash),Buffer.from(digest(body.challengeId + body.emailCode)))) reject('That email code is incorrect or expired.');
  if (!db().prepare('UPDATE codes SET used=1 WHERE id=? AND used=0').run(body.challengeId).changes) reject('Request a new email code.');
  return { ...body, email, contactNumber: phone, emailCode: undefined, challengeId: undefined, idToken: undefined };
}

export function releaseCode(id) {
  db().prepare('UPDATE codes SET used=0 WHERE id=? AND used=1').run(id);
}

function contacts(body) {
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const phone = typeof body.contactNumber === 'string' ? body.contactNumber.trim() : '';
  if (!validRegistrationEmail(email) || !/^\+91[6-9]\d{9}$/.test(phone)) reject('Check your email and mobile number.');
  return { email, phone };
}

export async function sendSignupEmail(body, sourceIp = '') {
  const {email, phone} = contacts(body);
  if (!process.env.SIGNUP_EMAIL_CONNECTION) reject('Signup verification is temporarily unavailable.',503);
  const {id,code} = reserveCode(email, phone, Date.now(), isIP(sourceIp) ? digest('ip:' + sourceIp) : undefined);
  const client = new EmailClient(process.env.SIGNUP_EMAIL_CONNECTION);
  const signal = AbortSignal.timeout(20000);
  const poller = await client.beginSend({
    senderAddress: 'DoNotReply@verify.beyondmarks.ai',
    recipients: { to: [{ address: email }] },
    disableUserEngagementTracking: true,
    content: {
      subject: 'Verify your Beyond Marks Academy email',
      plainText: `Beyond Marks Academy\n\nYour verification code\n${code}\n\nEnter this code on the signup page within 10 minutes.\n\nIf you did not request this code, you can ignore this email.`,
      html: `<main style="font:16px/1.5 Arial,sans-serif;color:#212529"><p>Beyond Marks Academy</p><h1 style="font-size:22px">Your verification code</h1><p style="font-size:28px"><strong>${code}</strong></p><p>Enter this code on the signup page within 10 minutes.</p><p>If you did not request this code, you can ignore this email.</p></main>`,
    },
  }, { abortSignal: signal, updateIntervalInMs: 1000 });
  if ((await poller.pollUntilDone({ abortSignal: signal })).status !== 'Succeeded') {
    reject('We could not send a verification email. Please try again shortly.', 503);
  }
  activateCode(id);
  return { challengeId:id };
}
