import { createHmac, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { validRegistrationEmail } from './registration-email.mjs';
import { EmailClient } from '@azure/communication-email';
import { createRemoteJWKSet, jwtVerify } from 'jose';

const keys = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));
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
    database = new DatabaseSync(path.join(dir, 'codes.sqlite'));
    database.exec('PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS codes(id TEXT PRIMARY KEY, email TEXT, phone TEXT, hash TEXT, created INTEGER, tries INTEGER DEFAULT 0, used INTEGER DEFAULT 0)');
  }
  return database;
}

function reserveCode(email, phone, now) {
  const store = db(), id = randomUUID(), code = String(randomInt(100000, 1000000));
  const recipient = digest(email), mobile = digest(phone);
  store.exec('BEGIN IMMEDIATE');
  try {
    store.prepare('DELETE FROM codes WHERE created < ?').run(now - 3600000);
    const count = store.prepare('SELECT count(*) AS total, max(created) AS latest FROM codes WHERE email=? OR phone=?').get(recipient,mobile);
    if (count.total >= 5 || (count.latest && now - count.latest < 60000)) reject('Please wait before requesting another code.', 429);
    if (store.prepare('SELECT count(*) AS n FROM codes').get().n >= 200) reject('Too many requests. Try again later.',429);
    // Pending sends count toward throttling but cannot verify an account.
    store.prepare('INSERT INTO codes (id,email,phone,hash,created,used) VALUES (?,?,?,?,?,2)').run(id,recipient,mobile,digest(id + code),now);
    store.exec('COMMIT');
  } catch (error) { store.exec('ROLLBACK'); throw error; }
  return { id, code };
}

function activateCode(id) {
  const store = db();
  store.exec('BEGIN IMMEDIATE');
  try {
    const row = store.prepare('UPDATE codes SET used=0 WHERE id=? AND used=2 RETURNING rowid,email,phone').get(id);
    if (!row) reject('A newer email code was sent. Use the latest code.', 409);
    store.prepare('UPDATE codes SET used=1 WHERE email=? AND phone=? AND rowid<?').run(row.email,row.phone,row.rowid);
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
  if (typeof body.challengeId !== 'string' || !/^\d{6}$/.test(String(body.emailCode))) reject('Enter the six-digit email code.');
  const row = db().prepare('UPDATE codes SET tries=tries+1 WHERE id=? AND email=? AND phone=? AND created>? AND tries<5 AND used=0 RETURNING hash').get(body.challengeId,digest(email),digest(phone),now-ttl);
  if (!row || !timingSafeEqual(Buffer.from(row.hash),Buffer.from(digest(body.challengeId + body.emailCode)))) reject('That email code is incorrect or expired.');
  if (!db().prepare('UPDATE codes SET used=1 WHERE id=? AND used=0').run(body.challengeId).changes) reject('Request a new email code.');
  return { ...body, email, contactNumber: phone, emailCode: undefined, challengeId: undefined };
}

export function releaseCode(id) {
  db().prepare('UPDATE codes SET used=0 WHERE id=? AND used=1').run(id);
}

function contacts(body) {
  const email = String(body.email || '').trim().toLowerCase(), phone = String(body.contactNumber || '');
  if (!validRegistrationEmail(email) || !/^\+91[6-9]\d{9}$/.test(phone)) reject('Check your email and mobile number.');
  return { email, phone };
}

export async function sendSignupEmail(body) {
  const {email, phone} = contacts(body);
  const project = process.env.SIGNUP_FIREBASE_PROJECT;
  if (!process.env.SIGNUP_EMAIL_CONNECTION || !process.env.SIGNUP_EMAIL_FROM || !project) reject('Signup verification is temporarily unavailable.',503);
  try {
    const {payload} = await jwtVerify(body.idToken, keys, { algorithms:['RS256'],audience:project,issuer:'https://securetoken.google.com/'+project,requiredClaims:['exp','sub','iat','auth_time'],maxTokenAge:'5m' });
    const age = Date.now()/1000 - payload.auth_time;
    if (!Number.isInteger(payload.auth_time) || age < -30 || age > 300 || payload.firebase?.sign_in_provider !== 'phone' || payload.phone_number !== phone) throw new Error();
  } catch { reject('Verify your phone number again before requesting the email code.',403); }
  const {id,code} = reserveCode(email, phone, Date.now());
  const client = new EmailClient(process.env.SIGNUP_EMAIL_CONNECTION);
  await client.beginSend({senderAddress:process.env.SIGNUP_EMAIL_FROM,recipients:{to:[{address:email}]},content:{subject:'Your Beyond Marks signup code',plainText:'Your Beyond Marks verification code is '+code+'. It expires in 10 minutes.'}});
  activateCode(id);
  return { challengeId:id };
}
