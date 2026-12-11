import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';

const PORT = 54398;
const ENDPOINT = `http://127.0.0.1:${PORT}`;
const BACKUP_FILE = path.join(os.homedir(), '.pragathi-learnspaces-backups', 'latest-backup.enc.json');
const KEY_FILE = path.join(os.homedir(), '.pragathi-learnspaces-backups', 'backup.key');

async function startIsolatedPgServer() {
  const child = spawn(process.execPath, ['scripts/isolated-pg-server.mjs'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      ISOLATED_PG_PORT: String(PORT),
      BACKUP_FILE_PATH: BACKUP_FILE,
      BACKUP_KEY_FILE: KEY_FILE,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const startedAt = Date.now();
  while (Date.now() - startedAt < 25000) {
    try {
      const res = await fetch(`${ENDPOINT}/health`);
      if (res.ok) return child;
    } catch {
      // Wait for boot
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  child.kill('SIGKILL');
  throw new Error('Isolated PG server failed to start in time');
}

async function pgQuery(query, params = []) {
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, params }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data.rows || [];
}

async function pgTx(queries) {
  const res = await fetch(`${ENDPOINT}/transaction`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ queries }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || `TX HTTP ${res.status}`);
  return data.results || [];
}

test('Phase 2: Normalized PostgreSQL Migration Parity, Rollback Safety, Concurrency & Rate Limit', async (t) => {
  const pgServer = await startIsolatedPgServer();
  t.after(() => pgServer.kill('SIGKILL'));

  // Run migration script against isolated PG HTTP bridge
  await new Promise((resolve, reject) => {
    const mig = spawn(process.execPath, ['scripts/migrate-to-normalized.mjs', '--endpoint'], {
      cwd: process.cwd(),
      env: { ...process.env, ISOLATED_PG_ENDPOINT: ENDPOINT },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    let err = '';
    mig.stdout.on('data', (d) => (out += d.toString()));
    mig.stderr.on('data', (d) => (err += d.toString()));
    mig.on('exit', (code) => {
      if (code === 0) {
        const parsed = JSON.parse(out);
        assert.equal(parsed.success, true, `Parity mismatches: ${JSON.stringify(parsed.mismatches)}`);
        assert.equal(parsed.parity.users.actual, 82);
        assert.equal(parsed.parity.registrations.actual, 79);
        assert.equal(parsed.parity.payments.actual, 84);
        assert.equal(parsed.parity.certificates.actual, 14);
        assert.equal(parsed.photosPreserved, 131);
        resolve();
      } else {
        reject(new Error(`Migration exited ${code}: ${err}\n${out}`));
      }
    });
  });

  // Assert PostgreSQL transaction rollback rolls back ALL statements on error
  await assert.rejects(
    pgTx([
      {
        query: `INSERT INTO announcements (id, created_at, data) VALUES ($1, $2, $3::jsonb)`,
        params: ['ann_rollback_test', new Date().toISOString(), JSON.stringify({ id: 'ann_rollback_test' })],
      },
      {
        query: `INSERT INTO fee_profiles (student_id, total_fee) VALUES (NULL, -1)`,
        params: [],
      },
    ])
  );
  const rolledBack = await pgQuery(`SELECT id FROM announcements WHERE id = 'ann_rollback_test'`);
  assert.equal(rolledBack.length, 0, 'Failed transaction must roll back inserted announcement');

  // Assert atomic concurrent payment simulation recalculates SUM accurately without lost updates
  const targetStudent = (await pgQuery(`SELECT id, student_details FROM users WHERE roll_number = 'PRG001' LIMIT 1`))[0];
  assert.ok(targetStudent, 'PRG001 should exist in migrated normalized users');

  const beforeSumRow = (await pgQuery(`SELECT COALESCE(SUM(amount), 0)::numeric AS s FROM payments WHERE student_id = $1`, [targetStudent.id]))[0];
  const initialPaid = Number(beforeSumRow.s);

  const concurrentPayments = Array.from({ length: 5 }).map(async (_, idx) => {
    const seqRows = await pgQuery(
      `INSERT INTO app_sequences (name, last_value) VALUES ('payment_id', 90)
       ON CONFLICT (name) DO UPDATE SET last_value = app_sequences.last_value + 1 RETURNING last_value`
    );
    const seq = Number(seqRows[0].last_value);
    const pid = `PAY-TEST-${seq}`;
    const rcp = `RCP-TEST-${seq}`;
    await pgTx([
      {
        query: `INSERT INTO payments (id, receipt_number, student_id, student_roll_number, student_name, amount, payment_date, payment_method, recorded_by, recorded_by_name, created_at, updated_at)
                VALUES ($1, $2, $3, 'PRG001', 'Test', 100, '2026-12-11', 'UPI', 'usr_admin_master', 'Admin', NOW()::text, NOW()::text)`,
        params: [pid, rcp, targetStudent.id],
      },
      {
        query: `WITH agg AS (SELECT COALESCE(SUM(amount), 0)::numeric(12,2) AS sum_paid FROM payments WHERE student_id = $1)
                UPDATE fee_profiles SET amount_paid = (SELECT sum_paid FROM agg) WHERE student_id = $1`,
        params: [targetStudent.id],
      },
    ]);
    return idx;
  });
  await Promise.all(concurrentPayments);

  const afterFp = (await pgQuery(`SELECT amount_paid FROM fee_profiles WHERE student_id = $1`, [targetStudent.id]))[0];
  assert.equal(Number(afterFp.amount_paid), initialPaid + 500, '5 concurrent payments of 100 must sum to +500 atomically');

  // Distributed rate-limit table upsert works deterministically across 8 rapid calls
  const now = Date.now();
  for (let i = 1; i <= 5; i++) {
    const rows = await pgQuery(
      `INSERT INTO rate_limit_buckets (key, count, reset_at, locked_until)
       VALUES ('dist:test:ip', 1, $1, NULL)
       ON CONFLICT (key) DO UPDATE SET count = rate_limit_buckets.count + 1
       RETURNING count`,
      [now + 60_000]
    );
    assert.equal(Number(rows[0].count), i);
  }
});
