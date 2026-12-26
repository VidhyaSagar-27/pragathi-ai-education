import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const PG_PORT = 55433;
const APP_PORT = 3101;
const BASE_URL = `http://127.0.0.1:${APP_PORT}`;
const PG_ENDPOINT = `http://127.0.0.1:${PG_PORT}`;
const EPHEMERAL_JWT_SECRET = crypto.randomBytes(48).toString('hex');

async function waitForUrl(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

async function execPgSql(query) {
  const res = await fetch(PG_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, params: [] }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'PG SQL error');
  return json.rows || [];
}

function runCommand(cmd, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { env, stdio: 'inherit', shell: false });
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(' ')} exited with code ${code}`));
    });
  });
}

async function main() {
  const isolatedEnv = {
    ...process.env,
    NODE_ENV: 'production',
    ISOLATED_PG_PORT: String(PG_PORT),
    ISOLATED_PG_ENDPOINT: PG_ENDPOINT,
    DISABLE_OUTBOUND_NOTIFICATIONS: '1',
    JWT_SECRET: EPHEMERAL_JWT_SECRET,
    TEST_BASE_URL: BASE_URL,
  };
  delete isolatedEnv.DATABASE_URL;
  delete isolatedEnv.ADMIN_INITIAL_PASSWORD;

  console.log('1) Starting isolated PostgreSQL 16 (PGlite WASM)...');
  const pgProc = spawn('node', ['scripts/isolated-pg-server.mjs'], {
    env: isolatedEnv,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  pgProc.stdout.on('data', (d) => process.stdout.write(`[PG] ${d}`));
  pgProc.stderr.on('data', (d) => process.stderr.write(`[PG-ERR] ${d}`));

  let nextProc = null;
  try {
    await waitForUrl(`${PG_ENDPOINT}/health`, 25000);

    console.log('2) Applying 001 normalized migration & migrating Production backup snapshot inside PGlite...');
    await runCommand('node', ['scripts/migrate-to-normalized.mjs', '--isolated', '--endpoint', PG_ENDPOINT], isolatedEnv);

    console.log('3) Applying 002_projects_innovation.sql schema in PGlite...');
    const ddl002 = fs.readFileSync(path.join(process.cwd(), 'lib/db/migrations/002_projects_innovation.sql'), 'utf8');
    await execPgSql(ddl002);

    console.log(`4) Starting isolated Next.js production server on ${BASE_URL}...`);
    nextProc = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(APP_PORT), '-H', '127.0.0.1'], {
      env: isolatedEnv,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    nextProc.stdout.on('data', (d) => process.stdout.write(`[NEXT] ${d}`));
    nextProc.stderr.on('data', (d) => process.stderr.write(`[NEXT-ERR] ${d}`));

    await waitForUrl(`${BASE_URL}/api/health`, 30000);

    console.log('5) Running Projects & Innovation API, RBAC, Privacy & DB Constraint tests...');
    await runCommand('node', ['--test', 'tests/projects-innovation.test.mjs'], isolatedEnv);

    console.log('6) Running Headless Chromium Desktop + Mobile UI verification...');
    await runCommand('node', ['tests/projects-ui-verify.mjs'], isolatedEnv);

    console.log('PROJECTS & INNOVATION ISOLATED SUITE PASSED.');
  } finally {
    if (nextProc) nextProc.kill('SIGTERM');
    pgProc.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error('PROJECTS ISOLATED RUNNER FAILED:', err);
  process.exit(1);
});
