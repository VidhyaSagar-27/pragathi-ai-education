import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import os from 'node:os';
import { PGlite } from '@electric-sql/pglite';

const BACKUP_DIR = process.env.BACKUP_DIR || path.join(os.homedir(), '.pragathi-learnspaces-backups');
const KEY_FILE = path.join(BACKUP_DIR, 'backup.key');
const DEFAULT_BACKUP_FILE = path.join(BACKUP_DIR, 'latest-backup.enc.json');
const PORT = Number(process.env.ISOLATED_PG_PORT || 55432);

function sha256(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function loadDecryptedSnapshot(backupFile) {
  const key = Buffer.from(fs.readFileSync(KEY_FILE, 'utf8').trim(), 'hex');
  const envelope = JSON.parse(fs.readFileSync(backupFile, 'utf8'));
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(envelope.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(envelope.authTag, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(envelope.ciphertext, 'base64')),
    decipher.final(),
  ]);
  if (sha256(decrypted) !== envelope.payloadSha256) {
    throw new Error('Encrypted backup integrity SHA-256 verification failed.');
  }
  return JSON.parse(decrypted.toString('utf8'));
}

async function createSeededPg() {
  const payload = loadDecryptedSnapshot(DEFAULT_BACKUP_FILE);
  const { app_database, app_sequences, student_photos, app_database_backup_20261006 } = payload.data;

  const pg = new PGlite();
  await pg.exec(`
    CREATE TABLE app_database (
      id INTEGER PRIMARY KEY,
      data JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE app_sequences (
      name VARCHAR(64) PRIMARY KEY,
      last_value BIGINT NOT NULL DEFAULT 0
    );
    CREATE TABLE student_photos (
      id VARCHAR(128) PRIMARY KEY,
      photo_url TEXT NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
    CREATE TABLE app_database_backup_20261006 (
      id INTEGER,
      data JSONB,
      updated_at TIMESTAMPTZ
    );
  `);

  for (const row of app_database) {
    await pg.query(
      'INSERT INTO app_database (id, data, updated_at) VALUES ($1, $2::jsonb, $3::timestamptz)',
      [row.id, JSON.stringify(row.data), row.updated_at]
    );
  }
  for (const seq of app_sequences) {
    await pg.query('INSERT INTO app_sequences (name, last_value) VALUES ($1, $2::bigint)', [
      seq.name,
      String(seq.last_value),
    ]);
  }
  for (const photo of student_photos) {
    await pg.query(
      'INSERT INTO student_photos (id, photo_url, updated_at) VALUES ($1, $2, $3::timestamptz)',
      [photo.id, photo.photo_url, photo.updated_at]
    );
  }
  for (const bRow of app_database_backup_20261006 || []) {
    await pg.query(
      'INSERT INTO app_database_backup_20261006 (id, data, updated_at) VALUES ($1, $2::jsonb, $3::timestamptz)',
      [bRow.id, JSON.stringify(bRow.data), bRow.updated_at]
    );
  }

  return pg;
}

async function main() {
  const pg = await createSeededPg();
  let queue = Promise.resolve();

  const server = http.createServer(async (req, res) => {
    if (req.method === 'GET' && req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, engine: 'pglite-isolated' }));
      return;
    }

    if (req.method !== 'POST') {
      res.writeHead(405, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'Method not allowed' }));
      return;
    }

    if (req.method === 'POST' && req.url === '/transaction') {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      const queries = Array.isArray(body.queries) ? body.queries : [];

      queue = queue
        .then(async () => {
          const results = [];
          await pg.exec('BEGIN');
          try {
            for (const q of queries) {
              const resItem = await pg.query(q.query, q.params || []);
              results.push({ rows: resItem.rows || [] });
            }
            await pg.exec('COMMIT');
          } catch (txErr) {
            await pg.exec('ROLLBACK').catch(() => {});
            throw txErr;
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ results }));
        })
        .catch((err) => {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: err.message }));
        });
      return;
    }

    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));

    // Serialize writes & reads deterministically against WASM PGlite instance
    queue = queue
      .then(async () => {
        const params = body.params || [];
        if (params.length === 0 && typeof body.query === 'string' && body.query.includes(';')) {
          const execResults = await pg.exec(body.query);
          const last = Array.isArray(execResults) && execResults.length > 0
            ? execResults[execResults.length - 1]
            : { rows: [] };
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ rows: last.rows || [] }));
          return;
        }
        const result = await pg.query(body.query, params);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ rows: result.rows || [] }));
      })
      .catch((err) => {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      });
  });

  server.listen(PORT, '127.0.0.1', () => {
    console.log(
      JSON.stringify({
        status: 'ISOLATED_PG_READY',
        endpoint: `http://127.0.0.1:${PORT}`,
        sourceBackup: DEFAULT_BACKUP_FILE,
      })
    );
  });
}

main().catch((err) => {
  console.error('Isolated PG startup error:', err);
  process.exit(1);
});
