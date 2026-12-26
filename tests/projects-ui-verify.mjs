import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { chromium } from '@playwright/test';

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3101';
const PG_ENDPOINT = process.env.ISOLATED_PG_ENDPOINT || 'http://127.0.0.1:55433';

async function pgQuery(query, params = []) {
  const res = await fetch(PG_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, params }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'PG query error');
  return data.rows || [];
}

function generateTotp(secretBase32, timestampMs = Date.now()) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = secretBase32.toUpperCase().replace(/=+$/g, '').replace(/\s+/g, '');
  let bits = 0;
  let value = 0;
  const out = [];
  for (const ch of clean) {
    const idx = alphabet.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  const key = Buffer.from(out);
  const counter = Math.floor(timestampMs / 1000 / 30);
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const bin =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(bin % 1_000_000).padStart(6, '0');
}

function extractCookieToken(setCookieHeaders) {
  for (const line of setCookieHeaders || []) {
    if (line.startsWith('pragathi_ai_auth_token=')) {
      return line.split(';')[0].split('=')[1];
    }
  }
  return '';
}

async function loginForBrowserToken(identifier, password, roleTab, extraMfa = false) {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password, roleTab }),
  });
  assert.equal(res.status, 200, `Login failed for ${identifier}`);
  let token = extractCookieToken(res.headers.getSetCookie?.() || []);
  if (extraMfa) {
    const enrollGet = await fetch(`${BASE_URL}/api/auth/mfa/enroll`, {
      headers: { Cookie: `pragathi_ai_auth_token=${token}` },
    });
    const enrollJson = await enrollGet.json();
    const enrollPost = await fetch(`${BASE_URL}/api/auth/mfa/enroll`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: `pragathi_ai_auth_token=${token}` },
      body: JSON.stringify({ totpCode: generateTotp(enrollJson.manualSecret) }),
    });
    assert.equal(enrollPost.status, 200);
    token = extractCookieToken(enrollPost.headers.getSetCookie?.() || []);
  }
  return token;
}

async function verifyViewport({ browser, pathUrl, authToken, expectedHeading, expectedText, viewport }) {
  const context = await browser.newContext({ viewport });
  await context.addCookies([
    {
      name: 'pragathi_ai_auth_token',
      value: authToken,
      domain: '127.0.0.1',
      path: '/',
      httpOnly: true,
      sameSite: 'Lax',
    },
  ]);

  const page = await context.newPage();
  const pageErrors = [];
  const consoleErrors = [];
  page.on('pageerror', (err) => pageErrors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });

  await page.goto(`${BASE_URL}${pathUrl}`, { waitUntil: 'networkidle' });
  await page.waitForSelector(`text=${expectedHeading}`, { timeout: 15000 });
  if (expectedText) {
    await page.waitForSelector(`text=${expectedText}`, { timeout: 15000 });
  }

  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth - window.innerWidth;
  });
  assert.ok(overflow <= 2, `Horizontal overflow detected on ${pathUrl} (${viewport.width}px): ${overflow}px`);
  assert.equal(pageErrors.length, 0, `Uncaught page errors on ${pathUrl}: ${pageErrors.join('; ')}`);
  assert.equal(consoleErrors.length, 0, `Console errors on ${pathUrl}: ${consoleErrors.join('; ')}`);

  await context.close();
}

async function main() {
  const now = new Date().toISOString();
  const uiAdminCred = `Ephem-uiadm-${crypto.randomBytes(6).toString('hex')}!`;
  const uiInstCred = `Ephem-uiinst-${crypto.randomBytes(6).toString('hex')}!`;
  const uiStuCred = `Ephem-uistu-${crypto.randomBytes(6).toString('hex')}!`;

  const stuRows = await pgQuery(
    `SELECT id, roll_number FROM users WHERE role = 'STUDENT' AND status = 'ACTIVE' ORDER BY roll_number ASC LIMIT 1`
  );
  const stu1 = stuRows[0];

  await pgQuery(`DELETE FROM users WHERE id IN ('usr_ui_adm', 'usr_ui_t1')`);
  await pgQuery(
    `INSERT INTO users (id, name, email, password_hash, role, status, is_super_admin, session_version, created_at, updated_at)
     VALUES ($1,$2,$3,$4,'ADMIN','ACTIVE',TRUE,1,$5,$5)`,
    ['usr_ui_adm', 'UI Admin', 'ui.admin@pragathi.local', bcrypt.hashSync(uiAdminCred, 10), now]
  );
  await pgQuery(
    `INSERT INTO users (id, name, email, password_hash, role, status, session_version, instructor_details, created_at, updated_at)
     VALUES ($1,$2,$3,$4,'INSTRUCTOR','ACTIVE',1,$5::jsonb,$6,$6)`,
    [
      'usr_ui_t1',
      'UI Mentor',
      'ui.mentor@pragathi.local',
      bcrypt.hashSync(uiInstCred, 10),
      JSON.stringify({
        designation: 'Mentor',
        assignedModules: [1, 2],
        assignedGroups: ['All'],
        assignedSchools: ['Sree Ramakrishna Vidyalayam E.M. High School'],
      }),
      now,
    ]
  );
  await pgQuery(`UPDATE users SET password_hash = $1 WHERE id = $2`, [bcrypt.hashSync(uiStuCred, 10), stu1.id]);

  // Wait past 3s memory cache
  await new Promise((r) => setTimeout(r, 3300));

  const adminToken = await loginForBrowserToken('ui.admin@pragathi.local', uiAdminCred, 'ADMIN', true);
  const instToken = await loginForBrowserToken('ui.mentor@pragathi.local', uiInstCred, 'INSTRUCTOR');
  const stuToken = await loginForBrowserToken(stu1.roll_number, uiStuCred, 'STUDENT');

  const browser = await chromium.launch();
  try {
    const viewports = [
      { width: 1280, height: 800 },
      { width: 390, height: 844 },
    ];

    for (const vp of viewports) {
      await verifyViewport({
        browser,
        pathUrl: '/admin/projects',
        authToken: adminToken,
        expectedHeading: 'Projects & Innovation',
        expectedText: 'Add Member',
        viewport: vp,
      });
      await verifyViewport({
        browser,
        pathUrl: '/instructor/projects',
        authToken: instToken,
        expectedHeading: 'Projects & Innovation',
        expectedText: 'Remove Member',
        viewport: vp,
      });
      await verifyViewport({
        browser,
        pathUrl: '/student/projects',
        authToken: stuToken,
        expectedHeading: '1. Team Information',
        expectedText: 'Practical Innovation',
        viewport: vp,
      });
    }
    console.log('UI SMOKE VERIFIED: /admin/projects, /instructor/projects, /student/projects across Desktop (1280px) & Mobile (390px).');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error('UI VERIFY FAILED:', err);
  process.exit(1);
});
