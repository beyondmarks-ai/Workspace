import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

let current;

export function marksDatabase(env = process.env) {
  const directory = env.MARKS_DATA_DIR || join(tmpdir(), 'beyondmarks-marks');
  if (current?.directory === directory) return current.database;
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const database = new DatabaseSync(join(directory, 'marks.sqlite'));
  database.exec(`
    PRAGMA busy_timeout = 2500;
    CREATE TABLE IF NOT EXISTS vectors (
      version TEXT NOT NULL, topic TEXT NOT NULL, embedding BLOB NOT NULL,
      PRIMARY KEY (version, topic)
    );
    CREATE TABLE IF NOT EXISTS requests (visitor TEXT NOT NULL, time INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS marks_request_time ON requests(time);
  `);
  current = { directory, database };
  return database;
}

function transaction(database, update) {
  database.exec('BEGIN IMMEDIATE');
  try {
    const result = update();
    database.exec('COMMIT');
    return result;
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

export function reserveMarksRequest(database, visitor, now = Date.now()) {
  return transaction(database, () => {
    database.prepare('DELETE FROM requests WHERE time <= ?').run(now - 86_400_000);
    const daily = database.prepare('SELECT count(*) AS total FROM requests').get().total;
    const recent = database.prepare('SELECT count(*) AS total FROM requests WHERE visitor = ? AND time > ?')
      .get(visitor, now - 600_000).total;
    if (daily >= 500 || recent >= 12) return false;
    database.prepare('INSERT INTO requests VALUES (?, ?)').run(visitor, now);
    return true;
  });
}

export function savedMarksVectors(database, version) {
  return database.prepare('SELECT topic, embedding FROM vectors WHERE version = ?').all(version);
}

export function saveMarksVectors(database, version, documents, vectors) {
  transaction(database, () => {
    const save = database.prepare('INSERT OR REPLACE INTO vectors VALUES (?, ?, ?)');
    for (const [index, document] of documents.entries()) {
      const vector = Float32Array.from(vectors[index]);
      const norm = Math.hypot(...vector);
      if (!Number.isFinite(norm) || norm === 0) throw new Error('Invalid document embedding.');
      save.run(version, document.id, Buffer.from(vector.map(value => value / norm).buffer));
    }
  });
}

const stop = new Set('about can could does from have how is just me my our should that the their this what when where which will with would you your'.split(' '));
function terms(text) {
  return new Set(text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)?.filter(token => !stop.has(token)) ?? []);
}

export function rankMarksVectors(rows, documents, vector, question, preferred) {
  const words = terms(question);
  const norm = Math.hypot(...vector);
  if (!Number.isFinite(norm) || norm === 0) throw new Error('Invalid search embedding.');
  const byId = new Map(documents.map(document => [document.id, document]));
  return rows.flatMap(row => {
    const document = byId.get(row.topic);
    if (!document || row.embedding.byteLength !== vector.length * 4) return [];
    const bytes = Buffer.from(row.embedding);
    const dot = vector.reduce((sum, value, index) => sum + value / norm * bytes.readFloatLE(index * 4), 0);
    const content = terms(document.title + ' ' + document.text);
    const overlap = [...words].filter(word => content.has(word)).length;
    const score = dot + Math.min(.24, overlap * .035) + (document.id === preferred ? .28 : 0);
    return [{ document, score }];
  }).sort((a, b) => b.score - a.score).slice(0, 6).map(item => item.document);
}
