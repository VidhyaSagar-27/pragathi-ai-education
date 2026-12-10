import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { PGlite } from '@electric-sql/pglite';

const BACKUP_DIR = process.env.BACKUP_DIR || path.join(os.homedir(), '.pragathi-learnspaces-backups');
const KEY_FILE = path.join(BACKUP_DIR, 'backup.key');
const DEFAULT_BACKUP_FILE = path.join(BACKUP_DIR, 'latest-backup.enc.json');

function sha256(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

async function main() {
  const backupFile = process.argv[2] || DEFAULT_BACKUP_FILE;
  if (!fs.existsSync(backupFile)) {
    throw new Error(`Backup file not found: ${backupFile}`);
  }
  if (!fs.existsSync(KEY_FILE)) {
    throw new Error(`Encryption key not found: ${KEY_FILE}`);
  }

  const key = Buffer.from(fs.readFileSync(KEY_FILE, 'utf8').trim(), 'hex');
  const envelope = JSON.parse(fs.readFileSync(backupFile, 'utf8'));

  if (envelope.algorithm !== 'aes-256-gcm') {
    throw new Error(`Unsupported encryption algorithm: ${envelope.algorithm}`);
  }

  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(envelope.iv, 'base64')
  );
  decipher.setAuthTag(Buffer.from(envelope.authTag, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(envelope.ciphertext, 'base64')),
    decipher.final(),
  ]);

  const actualPayloadSha256 = sha256(decrypted);
  if (actualPayloadSha256 !== envelope.payloadSha256) {
    throw new Error(
      `Integrity failure: expected sha256 ${envelope.payloadSha256}, got ${actualPayloadSha256}`
    );
  }

  const payload = JSON.parse(decrypted.toString('utf8'));
  const { app_database, app_sequences, student_photos, app_database_backup_20261006 } = payload.data;

  // Spin up isolated in-memory PostgreSQL 16 engine via PGlite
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

  await pg.exec('BEGIN');
  try {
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
    await pg.exec('COMMIT');
  } catch (err) {
    await pg.exec('ROLLBACK');
    throw err;
  }

  // Verify restored tables inside isolated PostgreSQL
  const restoredDb = await pg.query('SELECT id, data, updated_at FROM app_database ORDER BY id');
  const restoredSeq = await pg.query('SELECT name, last_value FROM app_sequences ORDER BY name');
  const restoredPhotos = await pg.query('SELECT id, photo_url, updated_at FROM student_photos ORDER BY id');
  const restoredBackup = await pg.query(
    'SELECT id, data, updated_at FROM app_database_backup_20261006 ORDER BY id'
  );

  const restoredMain = restoredDb.rows[0]?.data || {};
  const sourceMain = app_database[0]?.data || {};

  const restoredCounts = {};
  const sourceCounts = {};
  for (const k of Object.keys(sourceMain)) {
    sourceCounts[k] = Array.isArray(sourceMain[k]) ? sourceMain[k].length : 1;
    restoredCounts[k] = Array.isArray(restoredMain[k]) ? restoredMain[k].length : 1;
    if (sourceCounts[k] !== restoredCounts[k]) {
      throw new Error(`Collection count mismatch for ${k}: ${sourceCounts[k]} vs ${restoredCounts[k]}`);
    }
  }

  if (restoredDb.rows.length !== app_database.length) {
    throw new Error('app_database row count mismatch');
  }
  if (restoredSeq.rows.length !== app_sequences.length) {
    throw new Error('app_sequences row count mismatch');
  }
  if (restoredPhotos.rows.length !== student_photos.length) {
    throw new Error('student_photos row count mismatch');
  }
  if (restoredBackup.rows.length !== (app_database_backup_20261006 || []).length) {
    throw new Error('app_database_backup_20261006 row count mismatch');
  }

  // Check exact spot-check content of photos and sequences
  for (let i = 0; i < student_photos.length; i++) {
    if (restoredPhotos.rows[i].id !== student_photos[i].id) {
      throw new Error(`Photo ID mismatch at index ${i}`);
    }
    if (sha256(restoredPhotos.rows[i].photo_url) !== sha256(student_photos[i].photo_url)) {
      throw new Error(`Photo content SHA mismatch for ${student_photos[i].id}`);
    }
  }

  for (let i = 0; i < app_sequences.length; i++) {
    if (
      restoredSeq.rows[i].name !== app_sequences[i].name ||
      String(restoredSeq.rows[i].last_value) !== String(app_sequences[i].last_value)
    ) {
      throw new Error(`Sequence mismatch at index ${i}`);
    }
  }

  await pg.close();

  console.log(
    JSON.stringify(
      {
        status: 'VERIFIED_RESTORE_SUCCESS',
        backupFile,
        payloadSha256Verified: true,
        isolatedEngine: 'PostgreSQL 16 (PGlite WASM)',
        restoredTableCounts: {
          app_database: restoredDb.rows.length,
          app_sequences: restoredSeq.rows.length,
          student_photos: restoredPhotos.rows.length,
          app_database_backup_20261006: restoredBackup.rows.length,
        },
        restoredJsonbKeyCounts: restoredCounts,
        sequencesVerified: restoredSeq.rows.map((r) => ({
          name: r.name,
          last_value: String(r.last_value),
        })),
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error('[RestoreVerify] FAILED:', err.message || err);
  process.exit(1);
});
