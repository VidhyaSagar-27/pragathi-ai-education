import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { neon } from '@neondatabase/serverless';

const BACKUP_DIR = process.env.BACKUP_DIR || path.join(os.homedir(), '.pragathi-learnspaces-backups');
const KEY_FILE = path.join(BACKUP_DIR, 'backup.key');

function sha256(input) {
  return crypto.createHash('sha256').update(input).digest('hex');
}

function loadEnvLocalIfNeeded() {
  if (process.env.DATABASE_URL) return;
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq > 0) {
      const k = trimmed.slice(0, eq).trim();
      const v = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
      if (!process.env[k]) process.env[k] = v;
    }
  }
}

function getOrCreateEncryptionKey() {
  fs.mkdirSync(BACKUP_DIR, { recursive: true, mode: 0o700 });
  if (fs.existsSync(KEY_FILE)) {
    const hex = fs.readFileSync(KEY_FILE, 'utf8').trim();
    const buf = Buffer.from(hex, 'hex');
    if (buf.length !== 32) {
      throw new Error('Existing backup key has invalid length.');
    }
    return buf;
  }
  const key = crypto.randomBytes(32);
  fs.writeFileSync(KEY_FILE, key.toString('hex') + '\n', { mode: 0o600 });
  return key;
}

async function main() {
  loadEnvLocalIfNeeded();
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    throw new Error('DATABASE_URL is required to perform read-only production backup.');
  }

  // Note: Run with `node --use-system-ca` on Windows so full TLS verification stays enabled.
  const sql = neon(dbUrl, { fetchOptions: { cache: 'no-store' } });

  console.log('[Backup] Reading schema metadata and tables from Neon (read-only)...');
  const tables = await sql.query(
    "SELECT table_name FROM information_schema.tables WHERE table_schema='public' ORDER BY table_name"
  );
  const columns = await sql.query(
    "SELECT table_name, column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema='public' ORDER BY table_name, ordinal_position"
  );

  const appDatabaseRows = await sql.query('SELECT id, data, updated_at FROM app_database ORDER BY id');
  const appSequencesRows = await sql.query('SELECT name, last_value FROM app_sequences ORDER BY name');
  const studentPhotosRows = await sql.query('SELECT id, photo_url, updated_at FROM student_photos ORDER BY id');

  let legacyBackupRows = [];
  if (tables.some((t) => t.table_name === 'app_database_backup_20261006')) {
    legacyBackupRows = await sql.query(
      'SELECT id, data, updated_at FROM app_database_backup_20261006 ORDER BY id'
    );
  }

  const mainDbData = appDatabaseRows[0]?.data || {};
  const jsonbCollectionCounts = {};
  for (const [k, v] of Object.entries(mainDbData)) {
    jsonbCollectionCounts[k] = Array.isArray(v) ? v.length : 1;
  }

  const roleCounts = {};
  for (const u of mainDbData.users || []) {
    roleCounts[u.role] = (roleCounts[u.role] || 0) + 1;
  }

  const checksums = {
    app_database: sha256(JSON.stringify(appDatabaseRows)),
    app_sequences: sha256(JSON.stringify(appSequencesRows)),
    student_photos: sha256(JSON.stringify(studentPhotosRows)),
    app_database_backup_20261006: sha256(JSON.stringify(legacyBackupRows)),
  };

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const payload = {
    backupVersion: 1,
    createdAt: new Date().toISOString(),
    sourceHost: new URL(dbUrl).hostname,
    schema: { tables, columns },
    checksums,
    data: {
      app_database: appDatabaseRows,
      app_sequences: appSequencesRows,
      student_photos: studentPhotosRows,
      app_database_backup_20261006: legacyBackupRows,
    },
  };

  const plaintextBuffer = Buffer.from(JSON.stringify(payload), 'utf8');
  const payloadSha256 = sha256(plaintextBuffer);

  const key = getOrCreateEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintextBuffer), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const encryptedEnvelope = {
    algorithm: 'aes-256-gcm',
    createdAt: payload.createdAt,
    payloadSha256,
    iv: iv.toString('base64'),
    authTag: authTag.toString('base64'),
    ciphertext: encrypted.toString('base64'),
  };

  const encFile = path.join(BACKUP_DIR, `pragathi-backup-${timestamp}.enc.json`);
  const latestFile = path.join(BACKUP_DIR, 'latest-backup.enc.json');
  const manifestFile = path.join(BACKUP_DIR, `pragathi-backup-${timestamp}.manifest.json`);

  fs.writeFileSync(encFile, JSON.stringify(encryptedEnvelope), { mode: 0o600 });
  fs.writeFileSync(latestFile, JSON.stringify(encryptedEnvelope), { mode: 0o600 });

  const manifest = {
    backupFile: encFile,
    createdAt: payload.createdAt,
    algorithm: 'aes-256-gcm',
    plaintextBytes: plaintextBuffer.length,
    encryptedBytes: encrypted.length,
    payloadSha256,
    tableRowCounts: {
      app_database: appDatabaseRows.length,
      app_sequences: appSequencesRows.length,
      student_photos: studentPhotosRows.length,
      app_database_backup_20261006: legacyBackupRows.length,
    },
    sequences: appSequencesRows.map((s) => ({ name: s.name, last_value: String(s.last_value) })),
    jsonbCollectionCounts,
    userRoleCounts: roleCounts,
    checksums,
  };

  fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2), { mode: 0o600 });

  console.log('[Backup] Encrypted backup completed successfully.');
  console.log(JSON.stringify(manifest, null, 2));
}

main().catch((err) => {
  console.error('[Backup] FAILED:', err.message || err);
  process.exit(1);
});
