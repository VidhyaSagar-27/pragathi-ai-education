#!/usr/bin/env node
/**
 * Pragathi Learnspaces Normalized PostgreSQL Migration & Parity Verifier (Phase 2).
 *
 * Usage:
 *   - Isolated encrypted-backup PGlite run (default safe mode):
 *       node scripts/migrate-to-normalized.mjs --isolated
 *   - Against an already-running ISOLATED_PG_ENDPOINT server:
 *       ISOLATED_PG_ENDPOINT=http://127.0.0.1:54399 node scripts/migrate-to-normalized.mjs --endpoint
 *   - Verify normalized vs app_database parity only:
 *       ISOLATED_PG_ENDPOINT=http://127.0.0.1:54399 node scripts/migrate-to-normalized.mjs --verify-only
 *   - Production migration (strictly requires explicit operator approval flags):
 *       node scripts/migrate-to-normalized.mjs --apply --confirm-production
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const DDL_PATH = path.join(ROOT, 'lib/db/migrations/001_normalized_schema.sql');
const DEFAULT_BACKUP_DIR = path.join(os.homedir(), '.pragathi-learnspaces-backups');
const DEFAULT_BACKUP_FILE = path.join(DEFAULT_BACKUP_DIR, 'latest-backup.enc.json');
const DEFAULT_KEY_FILE = path.join(DEFAULT_BACKUP_DIR, 'backup.key');

function decryptBackupPayload(backupFilePath, keyFilePath) {
  const encrypted = JSON.parse(fs.readFileSync(backupFilePath, 'utf8'));
  const key = Buffer.from(fs.readFileSync(keyFilePath, 'utf8').trim(), 'hex');
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(encrypted.iv, 'base64')
  );
  decipher.setAuthTag(Buffer.from(encrypted.authTag || encrypted.tag, 'base64'));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(encrypted.ciphertext, 'base64')),
    decipher.final(),
  ]).toString('utf8');
  return JSON.parse(plaintext);
}

function createHttpDriver(endpoint) {
  const base = endpoint.replace(/\/+$/, '');
  return {
    async query(text, params = []) {
      const res = await fetch(base, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: text, params }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || `HTTP ${res.status}`);
      return data.rows || [];
    },
    async exec(ddl) {
      const res = await fetch(base, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: ddl, params: [] }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || `DDL HTTP ${res.status}`);
      return data.rows || [];
    },
    async transaction(statements) {
      const res = await fetch(`${base}/transaction`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          queries: statements.map((s) => ({ query: s.text, params: s.params || [] })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || `Transaction HTTP ${res.status}`);
      return (data.results || []).map((r) => r.rows || []);
    },
  };
}

async function createPgliteDriver() {
  const { PGlite } = await import('@electric-sql/pglite');
  const pg = new PGlite();
  const payload = decryptBackupPayload(DEFAULT_BACKUP_FILE, DEFAULT_KEY_FILE);
  const { app_database, app_sequences, student_photos, app_database_backup_20261006 } =
    payload.data || payload.tables;

  await pg.exec(`
    CREATE TABLE app_database (id INT PRIMARY KEY, data JSONB NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW());
    CREATE TABLE app_sequences (name VARCHAR(64) PRIMARY KEY, last_value INT NOT NULL DEFAULT 0);
    CREATE TABLE student_photos (id VARCHAR(128) PRIMARY KEY, photo_url TEXT NOT NULL, updated_at TIMESTAMPTZ DEFAULT NOW());
    CREATE TABLE app_database_backup_20261006 (id INT, data JSONB, updated_at TIMESTAMPTZ);
  `);

  for (const row of app_database || []) {
    await pg.query(
      'INSERT INTO app_database (id, data, updated_at) VALUES ($1, $2::jsonb, $3::timestamptz)',
      [row.id, JSON.stringify(row.data), row.updated_at]
    );
  }
  for (const seq of app_sequences || []) {
    await pg.query('INSERT INTO app_sequences (name, last_value) VALUES ($1, $2)', [
      seq.name,
      seq.last_value,
    ]);
  }
  for (const ph of student_photos || []) {
    await pg.query(
      'INSERT INTO student_photos (id, photo_url, updated_at) VALUES ($1, $2, $3::timestamptz)',
      [ph.id, ph.photo_url, ph.updated_at]
    );
  }
  for (const bRow of app_database_backup_20261006 || []) {
    await pg.query(
      'INSERT INTO app_database_backup_20261006 (id, data, updated_at) VALUES ($1, $2::jsonb, $3::timestamptz)',
      [bRow.id, JSON.stringify(bRow.data), bRow.updated_at]
    );
  }

  return {
    async query(text, params = []) {
      const res = await pg.query(text, params);
      return res.rows || [];
    },
    async exec(ddl) {
      await pg.exec(ddl);
      return [];
    },
    async transaction(statements) {
      await pg.exec('BEGIN');
      const results = [];
      try {
        for (const s of statements) {
          const r = await pg.query(s.text, s.params || []);
          results.push(r.rows || []);
        }
        await pg.exec('COMMIT');
      } catch (err) {
        await pg.exec('ROLLBACK').catch(() => {});
        throw err;
      }
      return results;
    },
  };
}

async function createNeonDriver(databaseUrl) {
  const { Pool } = await import('@neondatabase/serverless');
  const pool = new Pool({ connectionString: databaseUrl });
  return {
    async query(text, params = []) {
      const res = await pool.query(text, params);
      return res.rows || [];
    },
    async exec(ddl) {
      await pool.query(ddl);
      return [];
    },
    async withLockedTransaction(fn) {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query("SET LOCAL lock_timeout = '15s'");
        await client.query('LOCK TABLE app_database IN SHARE ROW EXCLUSIVE MODE');
        const txDriver = {
          async query(text, params = []) {
            const res = await client.query(text, params);
            return res.rows || [];
          },
          async exec(ddl) {
            await client.query(ddl);
            return [];
          },
        };
        const out = await fn(txDriver);
        await client.query('COMMIT');
        return out;
      } catch (err) {
        await client.query('ROLLBACK').catch(() => {});
        throw err;
      } finally {
        client.release();
      }
    },
    async close() {
      await pool.end();
    },
  };
}

export async function runBackfillAndVerify(driver, options = { verifyOnly: false }) {
  const ddl = fs.readFileSync(DDL_PATH, 'utf8');
  if (!options.verifyOnly) {
    // Idempotent table/index creation runs before locking app_database; platform_settings stays unpopulated until locked commit.
    await driver.exec(ddl);
  }

  const executeInsideTx = async (tx) => {
    const legacyRows = await tx.query('SELECT data FROM app_database WHERE id = 1 LIMIT 1');
    if (!legacyRows || legacyRows.length === 0) {
      throw new Error('Legacy app_database row (id=1) not found.');
    }
    const db =
      typeof legacyRows[0].data === 'string' ? JSON.parse(legacyRows[0].data) : legacyRows[0].data;

    // Deduplicate attendance safely by (date, studentId)
    const dedupedAttendanceMap = new Map();
    let duplicateAttendanceMerged = 0;
    for (const a of db.attendance || []) {
      const key = `${a.date}__${a.studentId}`;
      if (dedupedAttendanceMap.has(key)) duplicateAttendanceMerged++;
      const existing = dedupedAttendanceMap.get(key);
      if (!existing || (a.updatedAt || '') >= (existing.updatedAt || '')) {
        dedupedAttendanceMap.set(key, a);
      }
    }
    const dedupedAttendance = Array.from(dedupedAttendanceMap.values());

    // Preserve all payment records even if legacy length+1 logic produced a duplicate PAY-xxxx ID
    const seenPayIds = new Set();
    const disambiguatedPayments = (db.payments || []).map((p, idx) => {
      let safeId = p.id;
      if (seenPayIds.has(safeId)) {
        safeId = `${p.id}__${p.receiptNumber || idx}`;
      }
      seenPayIds.add(safeId);
      return safeId === p.id ? p : { ...p, id: safeId };
    });

    if (!options.verifyOnly) {
    const cmsRecords = [
      ...(db.activities || []).map((item, idx) => ({ id: item.id, kind: 'ACTIVITY', sortOrder: idx, createdAt: item.date || null, data: item })),
      ...(db.gallery || []).map((item, idx) => ({ id: item.id, kind: 'GALLERY', sortOrder: idx, createdAt: null, data: item })),
      ...(db.achievements || []).map((item, idx) => ({ id: item.id, kind: 'ACHIEVEMENT', sortOrder: idx, createdAt: null, data: item })),
      ...(db.testimonials || []).map((item, idx) => ({ id: item.id, kind: 'TESTIMONIAL', sortOrder: idx, createdAt: null, data: item })),
      ...(db.partnerships || []).map((item, idx) => ({ id: item.id, kind: 'PARTNERSHIP', sortOrder: idx, createdAt: item.createdAt || null, data: item })),
    ];

    const feeProfileRows = [];
    for (const u of db.users || []) {
      if (u.role === 'STUDENT' && u.studentDetails?.feeRecord) {
        const f = u.studentDetails.feeRecord;
        feeProfileRows.push({
          studentId: u.id,
          totalFee: Number(f.totalFee ?? 1350),
          concessionAmount: Number(f.concessionAmount ?? 0),
          concessionReason: f.concessionReason || '',
          amountPaid: Number(f.amountPaid ?? 0),
          amountPending: Number(f.amountPending ?? 0),
          status: f.status || 'PENDING',
          lastPaymentDate: f.lastPaymentDate || null,
          nextPaymentDate: f.nextPaymentDate || null,
          feeNotes: f.feeNotes || '',
          updatedAt: u.updatedAt || new Date().toISOString(),
        });
      }
    }

    const rlRows = Object.entries(db.rateLimitBuckets || {}).map(([key, bucket]) => ({
      key,
      count: bucket.count,
      resetAt: bucket.resetAt,
      lockedUntil: bucket.lockedUntil ?? null,
    }));

    const statements = [
      {
        text: `INSERT INTO platform_settings (id, settings, global_revocation_epoch, updated_at)
               VALUES ('default', $1::jsonb, $2, NOW())
               ON CONFLICT (id) DO UPDATE SET settings = EXCLUDED.settings, global_revocation_epoch = EXCLUDED.global_revocation_epoch, updated_at = NOW()`,
        params: [JSON.stringify(db.settings || {}), Number(db.globalRevocationEpoch || 1)],
      },
      {
        text: `INSERT INTO users (id, name, email, password_hash, role, status, phone, roll_number, must_change_password, is_super_admin, session_version, email_verified, verified_email, last_password_changed_at, last_login, mfa, student_details, instructor_details, created_at, updated_at)
               SELECT r->>'id', r->>'name', NULLIF(r->>'email', ''), r->>'passwordHash', r->>'role', COALESCE(r->>'status', 'ACTIVE'), NULLIF(r->>'phone', ''), NULLIF(r->>'rollNumber', ''), COALESCE((r->>'mustChangePassword')::boolean, false), COALESCE((r->>'isSuperAdmin')::boolean, false), COALESCE((r->>'sessionVersion')::int, 1), COALESCE((r->>'emailVerified')::boolean, false), NULLIF(r->>'verifiedEmail', ''), NULLIF(r->>'lastPasswordChangedAt', ''), NULLIF(r->>'lastLogin', ''), CASE WHEN r->'mfa' IS NOT NULL AND jsonb_typeof(r->'mfa') != 'null' THEN r->'mfa' ELSE NULL END, CASE WHEN r->'studentDetails' IS NOT NULL AND jsonb_typeof(r->'studentDetails') != 'null' THEN r->'studentDetails' ELSE NULL END, CASE WHEN r->'instructorDetails' IS NOT NULL AND jsonb_typeof(r->'instructorDetails') != 'null' THEN r->'instructorDetails' ELSE NULL END, COALESCE(r->>'createdAt', NOW()::text), COALESCE(r->>'updatedAt', NOW()::text)
               FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, email = EXCLUDED.email, password_hash = EXCLUDED.password_hash, role = EXCLUDED.role, status = EXCLUDED.status, phone = EXCLUDED.phone, roll_number = EXCLUDED.roll_number, must_change_password = EXCLUDED.must_change_password, is_super_admin = EXCLUDED.is_super_admin, session_version = EXCLUDED.session_version, email_verified = EXCLUDED.email_verified, verified_email = EXCLUDED.verified_email, last_password_changed_at = EXCLUDED.last_password_changed_at, last_login = EXCLUDED.last_login, mfa = EXCLUDED.mfa, student_details = EXCLUDED.student_details, instructor_details = EXCLUDED.instructor_details, updated_at = EXCLUDED.updated_at`,
        params: [JSON.stringify(db.users || [])],
      },
      {
        text: `INSERT INTO families (id, family_code, primary_guardian_name, primary_phone, primary_email, student_ids, data, created_at, updated_at)
               SELECT r->>'id', r->>'familyCode', r->>'primaryGuardianName', r->>'primaryPhone', r->>'primaryEmail', COALESCE(r->'studentIds', '[]'::jsonb), r, COALESCE(NULLIF(r->>'createdAt', '')::timestamptz, NOW()), COALESCE(NULLIF(r->>'updatedAt', '')::timestamptz, NOW())
               FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, updated_at = EXCLUDED.updated_at`,
        params: [JSON.stringify(db.families || [])],
      },
      {
        text: `INSERT INTO registrations (id, registration_id, student_name, status, email, mobile_number, student_id, assigned_email, family_id, created_at, approved_at, data)
               SELECT r->>'id', r->>'registrationId', r->>'studentName', r->>'status', NULLIF(r->>'email', ''), r->>'mobileNumber', NULLIF(r->>'studentId', ''), NULLIF(r->>'assignedEmail', ''), NULLIF(r->>'familyId', ''), COALESCE(r->>'createdAt', NOW()::text), NULLIF(r->>'approvedAt', ''), r
               FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, student_id = EXCLUDED.student_id, data = EXCLUDED.data`,
        params: [JSON.stringify(db.registrations || [])],
      },
      {
        text: `INSERT INTO attendance_records (id, attendance_date, student_id, student_roll_number, student_name, status, remarks, marked_by, marked_by_name, created_at, updated_at)
               SELECT r->>'id', r->>'date', r->>'studentId', COALESCE(r->>'studentRollNumber', ''), COALESCE(r->>'studentName', ''), r->>'status', COALESCE(r->>'remarks', ''), r->>'markedBy', r->>'markedByName', COALESCE(r->>'createdAt', NOW()::text), COALESCE(r->>'updatedAt', NOW()::text)
               FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (attendance_date, student_id) DO UPDATE SET id = EXCLUDED.id, status = EXCLUDED.status, remarks = EXCLUDED.remarks, updated_at = EXCLUDED.updated_at`,
        params: [JSON.stringify(dedupedAttendance)],
      },
      {
        text: `INSERT INTO fee_profiles (student_id, total_fee, concession_amount, concession_reason, amount_paid, amount_pending, status, last_payment_date, next_payment_date, fee_notes, updated_at)
               SELECT r->>'studentId', (r->>'totalFee')::numeric, (r->>'concessionAmount')::numeric, COALESCE(r->>'concessionReason', ''), (r->>'amountPaid')::numeric, (r->>'amountPending')::numeric, r->>'status', NULLIF(r->>'lastPaymentDate', ''), NULLIF(r->>'nextPaymentDate', ''), COALESCE(r->>'feeNotes', ''), COALESCE(r->>'updatedAt', NOW()::text)
               FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (student_id) DO UPDATE SET total_fee = EXCLUDED.total_fee, concession_amount = EXCLUDED.concession_amount, amount_paid = EXCLUDED.amount_paid, amount_pending = EXCLUDED.amount_pending, status = EXCLUDED.status, updated_at = EXCLUDED.updated_at`,
        params: [JSON.stringify(feeProfileRows)],
      },
      {
        text: `INSERT INTO payments (id, receipt_number, student_id, student_roll_number, student_name, amount, payment_date, payment_method, transaction_id, recorded_by, recorded_by_name, notes, created_at, updated_at)
               SELECT r->>'id', r->>'receiptNumber', r->>'studentId', COALESCE(r->>'studentRollNumber', ''), COALESCE(r->>'studentName', ''), (r->>'amount')::numeric, r->>'paymentDate', r->>'paymentMethod', NULLIF(r->>'transactionId', ''), r->>'recordedBy', r->>'recordedByName', NULLIF(r->>'notes', ''), COALESCE(r->>'createdAt', NOW()::text), COALESCE(r->>'updatedAt', NOW()::text)
               FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (id) DO UPDATE SET amount = EXCLUDED.amount, payment_date = EXCLUDED.payment_date, payment_method = EXCLUDED.payment_method, updated_at = EXCLUDED.updated_at`,
        params: [JSON.stringify(disambiguatedPayments)],
      },
      {
        text: `INSERT INTO certificates (id, student_id, roll_number, certificate_code, issued_at, data)
               SELECT r->>'id', r->>'studentId', COALESCE(r->>'rollNumber', r->>'studentId'), r->>'certificateCode', r->>'issuedDate', r
               FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (id) DO UPDATE SET certificate_code = EXCLUDED.certificate_code, data = EXCLUDED.data`,
        params: [JSON.stringify(db.certificates || [])],
      },
      {
        text: `INSERT INTO curriculum_modules (id, number, title, data)
               SELECT (r->>'id')::int, (r->>'number')::int, r->>'title', r
               FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, data = EXCLUDED.data`,
        params: [JSON.stringify(db.modules || [])],
      },
      {
        text: `INSERT INTO study_materials (id, module_id, created_at, data)
               SELECT r->>'id', NULLIF(r->>'moduleId', '')::int, r->>'createdAt', r
               FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        params: [JSON.stringify(db.materials || [])],
      },
      {
        text: `INSERT INTO video_lessons (id, module_id, created_at, data)
               SELECT r->>'id', NULLIF(r->>'moduleId', '')::int, r->>'createdAt', r
               FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        params: [JSON.stringify(db.videos || [])],
      },
      {
        text: `INSERT INTO quizzes (id, module_id, created_at, data)
               SELECT r->>'id', NULLIF(r->>'moduleId', '')::int, r->>'createdAt', r
               FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        params: [JSON.stringify(db.quizzes || [])],
      },
      {
        text: `INSERT INTO quiz_submissions (id, quiz_id, student_id, submitted_at, data)
               SELECT r->>'id', r->>'quizId', r->>'studentId', r->>'submittedAt', r
               FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        params: [JSON.stringify(db.quizSubmissions || [])],
      },
      {
        text: `INSERT INTO assignments (id, module_id, created_at, data)
               SELECT r->>'id', NULLIF(r->>'moduleId', '')::int, r->>'createdAt', r
               FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        params: [JSON.stringify(db.assignments || [])],
      },
      {
        text: `INSERT INTO assignment_submissions (id, assignment_id, student_id, submitted_at, data)
               SELECT r->>'id', r->>'assignmentId', r->>'studentId', r->>'submittedAt', r
               FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        params: [JSON.stringify(db.assignmentSubmissions || [])],
      },
      {
        text: `INSERT INTO cms_items (id, kind, sort_order, created_at, data)
               SELECT r->>'id', r->>'kind', (r->>'sortOrder')::int, NULLIF(r->>'createdAt', ''), r->'data'
               FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        params: [JSON.stringify(cmsRecords)],
      },
      {
        text: `INSERT INTO announcements (id, created_at, data)
               SELECT r->>'id', r->>'createdAt', r FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        params: [JSON.stringify(db.announcements || [])],
      },
      {
        text: `INSERT INTO support_inquiries (id, status, created_at, data)
               SELECT r->>'id', r->>'status', r->>'createdAt', r FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        params: [JSON.stringify(db.messages || [])],
      },
      {
        text: `INSERT INTO notifications_log (id, created_at, data)
               SELECT r->>'id', r->>'createdAt', r FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        params: [JSON.stringify(db.notifications || [])],
      },
      {
        text: `INSERT INTO in_app_notifications (id, user_id, created_at, data)
               SELECT r->>'id', NULLIF(r->>'userId', ''), r->>'createdAt', r FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        params: [JSON.stringify(db.inAppNotifications || [])],
      },
      {
        text: `INSERT INTO automation_logs (id, created_at, data)
               SELECT r->>'id', r->>'createdAt', r FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        params: [JSON.stringify(db.automationLogs || [])],
      },
      {
        text: `INSERT INTO audit_logs (id, action, target_type, target_id, performed_by, timestamp, data)
               SELECT r->>'id', r->>'action', NULLIF(r->>'targetType', ''), NULLIF(r->>'targetId', ''), NULLIF(r->>'performedBy', ''), r->>'timestamp', r FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        params: [JSON.stringify(db.auditLogs || [])],
      },
      {
        text: `INSERT INTO push_subscriptions (id, user_id, data)
               SELECT r->>'id', NULLIF(COALESCE(r->>'userId', r->>'studentId'), ''), r FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        params: [JSON.stringify(db.pushSubscriptions || [])],
      },
      {
        text: `INSERT INTO duplicate_logs (id, created_at, data)
               SELECT r->>'id', r->>'createdAt', r FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        params: [JSON.stringify(db.duplicateLogs || [])],
      },
      {
        text: `INSERT INTO help_requests (id, created_at, data)
               SELECT r->>'id', r->>'createdAt', r FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        params: [JSON.stringify(db.helpRequests || [])],
      },
      {
        text: `INSERT INTO revoked_tokens (jti, user_id, revoked_at, expires_at, reason)
               SELECT r->>'jti', NULL, $2::bigint, (r->>'exp')::bigint, 'REVOKED' FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (jti) DO UPDATE SET expires_at = EXCLUDED.expires_at`,
        params: [JSON.stringify(db.revokedTokens || []), Math.floor(Date.now() / 1000)],
      },
      {
        text: `INSERT INTO otp_challenges (id, user_id, identifier, email, purpose, code_hash, salt, expires_at, attempts, max_attempts, used, created_at, last_sent_at, send_count_window_start, send_count_in_window)
               SELECT r->>'id', NULLIF(r->>'userId', ''), r->>'identifier', r->>'email', r->>'purpose', r->>'codeHash', r->>'salt', (r->>'expiresAt')::bigint, (r->>'attempts')::int, (r->>'maxAttempts')::int, (r->>'used')::boolean, (r->>'createdAt')::bigint, (r->>'lastSentAt')::bigint, (r->>'sendCountWindowStart')::bigint, (r->>'sendCountInWindow')::int FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (id) DO UPDATE SET used = EXCLUDED.used, attempts = EXCLUDED.attempts`,
        params: [JSON.stringify(db.otpChallenges || [])],
      },
      {
        text: `INSERT INTO rate_limit_buckets (key, count, reset_at, locked_until)
               SELECT r->>'key', (r->>'count')::int, (r->>'resetAt')::bigint, NULLIF(r->>'lockedUntil', '')::bigint FROM jsonb_array_elements($1::jsonb) AS r
               ON CONFLICT (key) DO UPDATE SET count = EXCLUDED.count, reset_at = EXCLUDED.reset_at`,
        params: [JSON.stringify(rlRows)],
      },
      {
        text: `INSERT INTO app_sequences (name, last_value)
               VALUES ('payment_id', GREATEST((SELECT COALESCE(COUNT(*), 0) FROM payments)::int, 0))
               ON CONFLICT (name) DO UPDATE SET last_value = GREATEST(app_sequences.last_value, EXCLUDED.last_value)`,
        params: [],
      },
      {
        text: `INSERT INTO courses (id, slug, level, is_published, sort_order, data)
               SELECT r->>'id', COALESCE(r->>'slug', r->>'id'), COALESCE(r->>'level', 'Beginner'), COALESCE((r->>'isPublished')::boolean, true), COALESCE((r->>'sortOrder')::int, 0), r
               FROM jsonb_array_elements($1::jsonb) AS r ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        params: [JSON.stringify(db.courses || [])],
      },
      {
        text: `INSERT INTO course_enrollments (id, course_id, user_id, progress_percent, updated_at, data)
               SELECT r->>'id', r->>'courseId', r->>'userId', COALESCE((r->>'progressPercent')::int, 0), COALESCE(r->>'updatedAt', NOW()::text), r
               FROM jsonb_array_elements($1::jsonb) AS r ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        params: [JSON.stringify(db.courseEnrollments || [])],
      },
      {
        text: `INSERT INTO internships (id, status, is_published, data)
               SELECT r->>'id', COALESCE(r->>'status', 'OPEN'), COALESCE((r->>'isPublished')::boolean, true), r
               FROM jsonb_array_elements($1::jsonb) AS r ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        params: [JSON.stringify(db.internships || [])],
      },
      {
        text: `INSERT INTO internship_applications (id, internship_id, email, status, created_at, data)
               SELECT r->>'id', r->>'internshipId', LOWER(r->>'email'), COALESCE(r->>'status', 'SUBMITTED'), COALESCE(r->>'createdAt', NOW()::text), r
               FROM jsonb_array_elements($1::jsonb) AS r ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        params: [JSON.stringify(db.internshipApplications || [])],
      },
      {
        text: `INSERT INTO student_projects (id, category, is_published, created_at, data)
               SELECT r->>'id', COALESCE(r->>'category', 'General'), COALESCE((r->>'isPublished')::boolean, true), COALESCE(r->>'createdAt', NOW()::text), r
               FROM jsonb_array_elements($1::jsonb) AS r ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        params: [JSON.stringify(db.studentProjects || [])],
      },
      {
        text: `INSERT INTO crm_leads (id, source, stage, priority, assigned_to, created_at, updated_at, data)
               SELECT r->>'id', COALESCE(r->>'source', 'DIRECT_ENQUIRY'), COALESCE(r->>'stage', 'NEW'), COALESCE(r->>'priority', 'MEDIUM'), NULLIF(r->>'assignedTo', ''), COALESCE(r->>'createdAt', NOW()::text), COALESCE(r->>'updatedAt', NOW()::text), r
               FROM jsonb_array_elements($1::jsonb) AS r ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        params: [JSON.stringify(db.crmLeads || [])],
      },
      {
        text: `INSERT INTO service_catalog (id, sort_order, is_published, data)
               SELECT r->>'id', COALESCE((r->>'sortOrder')::int, 0), COALESCE((r->>'isPublished')::boolean, true), r
               FROM jsonb_array_elements($1::jsonb) AS r ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
        params: [JSON.stringify(db.serviceCatalog || [])],
      },
    ];

    if (typeof tx.transaction === 'function') {
      await tx.transaction(statements);
    } else {
      for (const st of statements) {
        await tx.query(st.text, st.params || []);
      }
    }

    // Apply least-privilege runtime grants for pragathi_runtime if the role exists (production Neon)
    try {
      const runtimeCheck = await tx.query("SELECT 1 FROM pg_roles WHERE rolname = 'pragathi_runtime'");
      if (runtimeCheck && runtimeCheck.length > 0) {
        await tx.exec(`
          REVOKE CREATE ON SCHEMA public FROM pragathi_runtime;
          GRANT USAGE ON SCHEMA public TO pragathi_runtime;
          GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO pragathi_runtime;
          REVOKE DELETE ON TABLE app_database FROM pragathi_runtime;
          REVOKE ALL ON TABLE app_database_backup_20261006 FROM pragathi_runtime;
        `);
      }
    } catch (grantErr) {
      console.warn('Skipped pragathi_runtime post-migration grants check:', grantErr?.message || grantErr);
    }
  }

  // Verification Phase: Compare exact counts and key invariants inside the transaction before COMMIT
  const checks = [
    ['users', (db.users || []).length, 'SELECT COUNT(*)::int AS c FROM users'],
    ['registrations', (db.registrations || []).length, 'SELECT COUNT(*)::int AS c FROM registrations'],
    ['attendance_records', dedupedAttendance.length, 'SELECT COUNT(*)::int AS c FROM attendance_records'],
    ['payments', (db.payments || []).length, 'SELECT COUNT(*)::int AS c FROM payments'],
    ['certificates', (db.certificates || []).length, 'SELECT COUNT(*)::int AS c FROM certificates'],
    ['curriculum_modules', (db.modules || []).length, 'SELECT COUNT(*)::int AS c FROM curriculum_modules'],
    ['study_materials', (db.materials || []).length, 'SELECT COUNT(*)::int AS c FROM study_materials'],
    ['video_lessons', (db.videos || []).length, 'SELECT COUNT(*)::int AS c FROM video_lessons'],
    ['quizzes', (db.quizzes || []).length, 'SELECT COUNT(*)::int AS c FROM quizzes'],
    ['quiz_submissions', (db.quizSubmissions || []).length, 'SELECT COUNT(*)::int AS c FROM quiz_submissions'],
    ['assignments', (db.assignments || []).length, 'SELECT COUNT(*)::int AS c FROM assignments'],
    ['assignment_submissions', (db.assignmentSubmissions || []).length, 'SELECT COUNT(*)::int AS c FROM assignment_submissions'],
    ['announcements', (db.announcements || []).length, 'SELECT COUNT(*)::int AS c FROM announcements'],
    ['audit_logs', (db.auditLogs || []).length, 'SELECT COUNT(*)::int AS c FROM audit_logs'],
  ];

  const parity = {};
  const mismatches = [];
  for (const [label, expected, sql] of checks) {
    const r = await tx.query(sql);
    const actual = Number(r?.[0]?.c ?? -1);
    parity[label] = { expected, actual, ok: expected === actual };
    if (expected !== actual) {
      mismatches.push(`${label}: expected=${expected}, actual=${actual}`);
    }
  }

  // Verify sum of payments & critical user counts
  const legacyPaySum = (db.payments || []).reduce((s, p) => s + Number(p.amount || 0), 0);
  const pgPaySumRows = await tx.query('SELECT COALESCE(SUM(amount), 0)::numeric AS total FROM payments');
  const pgPaySum = Number(pgPaySumRows?.[0]?.total ?? -1);
  if (Math.abs(legacyPaySum - pgPaySum) > 0.01) {
    mismatches.push(`payments_sum: expected=${legacyPaySum}, actual=${pgPaySum}`);
  }

  const photoRows = await tx.query('SELECT COUNT(*)::int AS c FROM student_photos');
  const photosCount = Number(photoRows?.[0]?.c ?? 0);

  const studentRollsLegacy = (db.users || []).filter((u) => u.role === 'STUDENT').map((u) => u.id).sort();
  const pgStudentRows = await tx.query("SELECT id FROM users WHERE role = 'STUDENT' ORDER BY id ASC");
  const studentRollsPg = (pgStudentRows || []).map((r) => r.id).sort();
  if (JSON.stringify(studentRollsLegacy) !== JSON.stringify(studentRollsPg)) {
    mismatches.push('student_id_set mismatch');
  }

  if (!options.verifyOnly && mismatches.length > 0) {
    throw new Error(`Parity verification failed inside transaction (rolled back): ${mismatches.join('; ')}`);
  }

  return {
    success: mismatches.length === 0,
    duplicateAttendanceMerged,
    paymentsTotalSum: { expected: legacyPaySum, actual: pgPaySum },
    photosPreserved: photosCount,
    parity,
    mismatches,
  };
  };

  if (typeof driver.withLockedTransaction === 'function' && !options.verifyOnly) {
    return await driver.withLockedTransaction(executeInsideTx);
  }
  return await executeInsideTx(driver);
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const verifyOnly = args.has('--verify-only');
  const applyProd = args.has('--apply') && args.has('--confirm-production');
  const verifyProd = verifyOnly && args.has('--confirm-production');
  const useEndpoint = args.has('--endpoint') && process.env.ISOLATED_PG_ENDPOINT;

  let driver;
  let mode;
  if (useEndpoint) {
    driver = createHttpDriver(process.env.ISOLATED_PG_ENDPOINT);
    mode = 'isolated-http-endpoint';
  } else if (applyProd || verifyProd) {
    const dbUrl = process.env.DATABASE_URL;
    if (!dbUrl) throw new Error('DATABASE_URL is required for production execution');
    driver = await createNeonDriver(dbUrl);
    mode = 'production-neon-explicit';
  } else {
    driver = await createPgliteDriver();
    mode = 'isolated-pglite-backup';
  }

  try {
    const report = await runBackfillAndVerify(driver, { verifyOnly });
    console.log(JSON.stringify({ mode, verifyOnly, ...report }, null, 2));
    if (!report.success) process.exit(1);
  } finally {
    if (typeof driver.close === 'function') {
      await driver.close();
    }
  }
}

const isEntrypoint =
  process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isEntrypoint) {
  main().catch((err) => {
    console.error('Migration failed:', err);
    process.exit(1);
  });
}
