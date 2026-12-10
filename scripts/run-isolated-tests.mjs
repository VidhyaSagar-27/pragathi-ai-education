import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';

const PG_PORT = 55432;
const APP_PORT = 3100;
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

function runCommand(cmd, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      env,
      stdio: 'inherit',
      shell: false,
    });
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(' ')} exited with code ${code}`));
    });
  });
}

async function main() {
  const ephemeralStudentCred = `Ephem-e2e-${crypto.randomBytes(10).toString('hex')}!`;
  const isolatedEnv = {
    ...process.env,
    NODE_ENV: 'production',
    ISOLATED_PG_PORT: String(PG_PORT),
    ISOLATED_PG_ENDPOINT: PG_ENDPOINT,
    DISABLE_OUTBOUND_NOTIFICATIONS: '1',
    JWT_SECRET: EPHEMERAL_JWT_SECRET,
    E2E_TEST_STUDENT_CRED: ephemeralStudentCred,
    TEST_BASE_URL: BASE_URL,
    E2E_BASE_URL: BASE_URL,
  };
  // Deliberately remove DATABASE_URL from child Next.js process so ZERO contact with production Neon is possible!
  delete isolatedEnv.DATABASE_URL;
  delete isolatedEnv.ADMIN_INITIAL_PASSWORD;

  console.log('1) Starting isolated PostgreSQL 16 (PGlite WASM) restored snapshot...');
  const pgProc = spawn('node', ['scripts/isolated-pg-server.mjs'], {
    env: isolatedEnv,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  pgProc.stdout.on('data', (d) => process.stdout.write(`[PG] ${d}`));
  pgProc.stderr.on('data', (d) => process.stderr.write(`[PG-ERR] ${d}`));

  let nextProc = null;
  try {
    await waitForUrl(`${PG_ENDPOINT}/health`, 20000);

    console.log('2) Starting isolated production Next.js server on http://127.0.0.1:3100 ...');
    nextProc = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(APP_PORT), '-H', '127.0.0.1'], {
      env: isolatedEnv,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    nextProc.stdout.on('data', (d) => process.stdout.write(`[NEXT] ${d}`));
    nextProc.stderr.on('data', (d) => process.stderr.write(`[NEXT-ERR] ${d}`));

    await waitForUrl(`${BASE_URL}/api/health`, 30000);

    console.log('3) Running security unit tests...');
    await runCommand('node', ['--test', 'tests/security-unit.test.mjs'], isolatedEnv);

    console.log('4) Running API security & regression test suite...');
    await runCommand('node', ['--test', 'tests/api-security-regression.test.mjs'], isolatedEnv);

    console.log('5) Running Playwright cross-browser test suite (Chromium, Firefox, WebKit + Mobile/Tablet)...');
    await runCommand(process.execPath, ['node_modules/@playwright/test/cli.js', 'test'], isolatedEnv);

    console.log('ALL ISOLATED VERIFICATION SUITES PASSED CLEANLY.');
  } finally {
    if (nextProc) {
      nextProc.kill('SIGTERM');
    }
    pgProc.kill('SIGTERM');
    // Clean up temporary test report only if desired, or keep results.json for inspection
    if (fs.existsSync('playwright-report/results.json')) {
      console.log('Playwright JSON summary written to playwright-report/results.json');
    }
  }
}

main().catch((err) => {
  console.error('ISOLATED TEST HARNESS FAILED:', err);
  process.exit(1);
});
