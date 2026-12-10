import { spawn, execFileSync } from 'node:child_process';
import https from 'node:https';
import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PG_PORT = 55432;
const APP_PORT = 3100;
const HTTPS_PORT = 3443;
const HTTPS_BASE_URL = `https://127.0.0.1:${HTTPS_PORT}`;
const PG_ENDPOINT = `http://127.0.0.1:${PG_PORT}`;
const EPHEMERAL_JWT_SECRET = crypto.randomBytes(48).toString('hex');

function createEphemeralCert() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pragathi-tls-'));
  const keyPath = path.join(tmpDir, 'key.pem');
  const certPath = path.join(tmpDir, 'cert.pem');
  const opensslBin = fs.existsSync('C:\\Program Files\\Git\\usr\\bin\\openssl.exe')
    ? 'C:\\Program Files\\Git\\usr\\bin\\openssl.exe'
    : 'openssl';

  execFileSync(
    opensslBin,
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-keyout',
      keyPath,
      '-out',
      certPath,
      '-days',
      '1',
      '-nodes',
      '-subj',
      '/CN=127.0.0.1',
      '-addext',
      'subjectAltName=IP:127.0.0.1,DNS:localhost',
    ],
    { stdio: 'pipe' }
  );

  return {
    tmpDir,
    key: fs.readFileSync(keyPath),
    cert: fs.readFileSync(certPath),
  };
}

function startHttpsProxy(tlsCreds) {
  const server = https.createServer({ key: tlsCreds.key, cert: tlsCreds.cert }, (req, res) => {
    const proxyReq = http.request(
      {
        hostname: '127.0.0.1',
        port: APP_PORT,
        path: req.url,
        method: req.method,
        headers: {
          ...req.headers,
          'x-forwarded-proto': 'https',
          'x-forwarded-host': `127.0.0.1:${HTTPS_PORT}`,
          host: `127.0.0.1:${HTTPS_PORT}`,
        },
      },
      (proxyRes) => {
        res.writeHead(proxyRes.statusCode || 502, proxyRes.headers);
        proxyRes.pipe(res, { end: true });
      }
    );
    proxyReq.on('error', (err) => {
      res.writeHead(502);
      res.end(`HTTPS Proxy Error: ${err.message}`);
    });
    req.pipe(proxyReq, { end: true });
  });
  return new Promise((resolve) => {
    server.listen(HTTPS_PORT, '127.0.0.1', () => resolve(server));
  });
}

async function waitForHttpOk(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function runCmd(cmd, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { env, stdio: 'inherit', shell: false });
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${cmd} ${args.join(' ')} exited with code ${code}`));
    });
  });
}

async function main() {
  const tls = createEphemeralCert();
  const ephemeralStudentCred = `Ephem-e2e-${crypto.randomBytes(10).toString('hex')}!`;
  const isolatedEnv = {
    ...process.env,
    NODE_ENV: 'production',
    ISOLATED_PG_PORT: String(PG_PORT),
    ISOLATED_PG_ENDPOINT: PG_ENDPOINT,
    DISABLE_OUTBOUND_NOTIFICATIONS: '1',
    JWT_SECRET: EPHEMERAL_JWT_SECRET,
    E2E_TEST_STUDENT_CRED: ephemeralStudentCred,
    TEST_BASE_URL: `http://127.0.0.1:${APP_PORT}`,
    E2E_BASE_URL: HTTPS_BASE_URL,
  };
  delete isolatedEnv.DATABASE_URL;
  delete isolatedEnv.ADMIN_INITIAL_PASSWORD;

  const pgProc = spawn('node', ['scripts/isolated-pg-server.mjs'], {
    env: isolatedEnv,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let nextProc = null;
  let httpsServer = null;

  try {
    await waitForHttpOk(`${PG_ENDPOINT}/health`, 20000);

    nextProc = spawn(
      process.execPath,
      ['node_modules/next/dist/bin/next', 'start', '-p', String(APP_PORT), '-H', '127.0.0.1'],
      { env: isolatedEnv, stdio: ['ignore', 'pipe', 'pipe'] }
    );
    await waitForHttpOk(`http://127.0.0.1:${APP_PORT}/api/health`, 30000);
    httpsServer = await startHttpsProxy(tls);

    // 1. Verify Secure cookie attribute is explicitly set on HTTPS login
    const tlsAgent = new https.Agent({ rejectUnauthorized: false });
    const cookieHeaderCheck = await new Promise((resolve, reject) => {
      const r = https.request(
        `${HTTPS_BASE_URL}/api/auth/login`,
        {
          method: 'POST',
          agent: tlsAgent,
          headers: { 'Content-Type': 'application/json', Origin: HTTPS_BASE_URL },
        },
        (res) => resolve({ status: res.statusCode, setCookie: res.headers['set-cookie'] || [] })
      );
      r.on('error', reject);
      r.write(JSON.stringify({ identifier: 'invalid@example.com', password: 'wrong' }));
      r.end();
    });
    if (cookieHeaderCheck.status !== 401) {
      throw new Error(`Expected 401 on HTTPS origin login sanity check, got ${cookieHeaderCheck.status}`);
    }

    // 2. Essential Security Unit & Regression Checks
    console.log('Running security unit tests...');
    await runCmd(process.execPath, ['--test', 'tests/security-unit.test.mjs'], isolatedEnv);

    console.log('Running API security & regression tests...');
    await runCmd(process.execPath, ['--test', 'tests/api-security-regression.test.mjs'], isolatedEnv);

    // Explicitly verify HTTPS login issues Secure + HttpOnly cookie attribute
    const httpsLoginCheck = await new Promise((resolve, reject) => {
      const r = https.request(
        `${HTTPS_BASE_URL}/api/auth/login`,
        {
          method: 'POST',
          agent: tlsAgent,
          headers: { 'Content-Type': 'application/json', Origin: HTTPS_BASE_URL },
        },
        (res) => resolve({ status: res.statusCode, setCookie: (res.headers['set-cookie'] || []).join('; ') })
      );
      r.on('error', reject);
      r.write(JSON.stringify({ identifier: 'PRG9902', password: ephemeralStudentCred, roleTab: 'STUDENT' }));
      r.end();
    });
    if (
      httpsLoginCheck.status !== 200 ||
      !httpsLoginCheck.setCookie.includes('Secure') ||
      !httpsLoginCheck.setCookie.includes('HttpOnly')
    ) {
      throw new Error(`HTTPS login Secure/HttpOnly check failed: ${JSON.stringify(httpsLoginCheck)}`);
    }
    console.log('HTTPS Set-Cookie check passed (HttpOnly + Secure present).');

    // 3. Targeted Playwright Verification over HTTPS for previously failing specs:
    //    - Desktop overflow across Chromium, Firefox, WebKit
    //    - Safari/WebKit login securely over HTTPS across Desktop WebKit, Mobile Safari (iOS), Tablet (iPad)
    console.log('Running affected Playwright desktop overflow & HTTPS Safari login checks...');
    await runCmd(
      process.execPath,
      [
        'node_modules/@playwright/test/cli.js',
        'test',
        '--project=Desktop Chromium',
        '--project=Desktop Firefox',
        '--project=Desktop WebKit',
        '--project=Mobile Safari (iOS)',
        '--project=Tablet (iPad)',
        '-g',
        'Home page, navigation, responsive layout|Student Roll Number login authenticates cleanly',
      ],
      isolatedEnv
    );

    console.log('TARGETED HTTPS & SECURITY VERIFICATION PASSED.');
  } finally {
    if (httpsServer) httpsServer.close();
    if (nextProc) nextProc.kill('SIGTERM');
    pgProc.kill('SIGTERM');
    fs.rmSync(tls.tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('TARGETED VERIFICATION FAILED:', err);
  process.exit(1);
});
