import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import bcrypt from 'bcryptjs';
import { chromium, devices } from '@playwright/test';

const PG_PORT = 55434;
const APP_PORT = 3102;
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

async function execPgSql(query, params = []) {
  const res = await fetch(PG_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, params }),
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'PG SQL error');
  return json.rows || [];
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

function extractToken(res) {
  const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const line of raw) {
    if (line.startsWith('pragathi_ai_auth_token=')) {
      return line.split(';')[0].split('=')[1];
    }
  }
  return '';
}

async function loginToken(identifier, password, roleTab, withMfa = false) {
  const res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password, roleTab }),
  });
  assert.equal(res.status, 200, `Login failed for ${identifier} (${roleTab})`);
  let token = extractToken(res);
  if (withMfa) {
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
    token = extractToken(enrollPost);
  }
  return token;
}

async function assertStickyNavVisibleAndClickable(page, routePath, label, { isPortal = false, requireDashboard = false } = {}) {
  await page.goto(`${BASE_URL}${routePath}`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector(
    isPortal ? '[data-testid="portal-top-nav"]' : '[data-testid="page-header-nav"]',
    { timeout: 15000 }
  );
  await page.waitForTimeout(350);

  // Check horizontal overflow
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(overflow <= 2, `${label} ${routePath}: horizontal overflow ${overflow}px`);

  // Ensure page is scrollable enough to test 0%, 50%, 100% cleanly
  const maxScroll = await page.evaluate(() => Math.max(0, document.documentElement.scrollHeight - window.innerHeight));
  const fractions = maxScroll > 40 ? [0, 0.5, 1] : [0];

  for (const frac of fractions) {
    await page.evaluate((f) => {
      const target = Math.floor(Math.max(0, document.documentElement.scrollHeight - window.innerHeight) * f);
      window.scrollTo({ top: target, behavior: 'instant' });
    }, frac);
    await page.waitForTimeout(120);

    const check = await page.evaluate(({ isPortalMode, needDash }) => {
      const vh = window.innerHeight;
      const vw = window.innerWidth;

      // Determine top obscuring fixed/sticky bar height (main public Navbar or mobile portal top bar)
      let topObstacleBottom = 0;
      if (!isPortalMode) {
        const navHeader = document.querySelector('body header');
        if (navHeader) topObstacleBottom = Math.round(navHeader.getBoundingClientRect().bottom);
      } else if (vw < 768) {
        // Mobile portal bar is fixed/sticky at top-0 z-40
        const mobileTopBar = Array.from(document.querySelectorAll('div')).find((el) => {
          const cls = el.className || '';
          return typeof cls === 'string' && cls.includes('md:hidden') && cls.includes('sticky') && cls.includes('top-0');
        });
        if (mobileTopBar) topObstacleBottom = Math.round(mobileTopBar.getBoundingClientRect().bottom);
      }

      const navContainer = document.querySelector(
        isPortalMode ? '[data-testid="portal-top-nav"]' : '[data-testid="page-header-nav"]'
      );
      if (!navContainer) {
        return { topObstacleBottom, scrollY: window.scrollY, containerMissing: true, items: [] };
      }

      const backBtn = Array.from(navContainer.querySelectorAll('button, a')).find((el) =>
        /^\s*Back(\s+to\s+.*)?\s*$/i.test(el.textContent || '') && el.offsetParent !== null
      );
      const homeLink = Array.from(navContainer.querySelectorAll('a')).find((el) =>
        /^\s*Home\s*$/i.test(el.textContent || '') && el.offsetParent !== null
      );
      const dashLink = Array.from(navContainer.querySelectorAll('a')).find((el) =>
        /^\s*(Dashboard|Admin Overview|Learner Dashboard|Parent Portal)\s*$/i.test(el.textContent || '') &&
        el.offsetParent !== null
      );

      const inspectEl = (el, name) => {
        if (!el) return { found: false, name };
        const rect = el.getBoundingClientRect();
        const cx = Math.min(vw - 2, Math.max(2, Math.floor(rect.left + rect.width / 2)));
        const cy = Math.min(vh - 2, Math.max(2, Math.floor(rect.top + rect.height / 2)));
        const hit = document.elementFromPoint(cx, cy);
        const clickable = Boolean(hit && (el === hit || el.contains(hit) || hit.contains(el)));
        return {
          found: true,
          name,
          top: Math.round(rect.top),
          bottom: Math.round(rect.bottom),
          inViewport: rect.top >= 0 && rect.bottom <= vh,
          clearOfHeader: rect.top >= topObstacleBottom - 1,
          clickable,
          hitTag: hit ? hit.tagName : null,
        };
      };

      const res = [inspectEl(backBtn, 'Back'), inspectEl(homeLink, 'Home')];
      if (needDash) res.push(inspectEl(dashLink, 'Dashboard'));
      return { topObstacleBottom, scrollY: window.scrollY, items: res };
    }, { isPortalMode: isPortal, needDash: requireDashboard });

    assert.ok(!check.containerMissing, `${label} ${routePath} @scroll=${frac}: sticky nav container not found`);
    for (const item of check.items) {
      assert.equal(item.found, true, `${label} ${routePath} @scroll=${frac}: missing ${item.name} button`);
      assert.equal(
        item.inViewport,
        true,
        `${label} ${routePath} @scroll=${frac}: ${item.name} disappeared off viewport (top=${item.top}, bottom=${item.bottom})`
      );
      assert.equal(
        item.clearOfHeader,
        true,
        `${label} ${routePath} @scroll=${frac}: ${item.name} overlaps top navbar/header (top=${item.top} < headerBottom=${check.topObstacleBottom})`
      );
      assert.equal(
        item.clickable,
        true,
        `${label} ${routePath} @scroll=${frac}: ${item.name} click intercepted (hit=${item.hitTag})`
      );
    }
  }
}

async function main() {
  const isolatedEnv = {
    ...process.env,
    NODE_ENV: 'production',
    ISOLATED_PG_PORT: String(PG_PORT),
    ISOLATED_PG_ENDPOINT: PG_ENDPOINT,
    DISABLE_OUTBOUND_NOTIFICATIONS: '1',
    JWT_SECRET: EPHEMERAL_JWT_SECRET,
  };
  delete isolatedEnv.DATABASE_URL;
  delete isolatedEnv.ADMIN_INITIAL_PASSWORD;

  console.log('1) Booting isolated PG + migrating schema...');
  const pgProc = spawn('node', ['scripts/isolated-pg-server.mjs'], {
    env: isolatedEnv,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let nextProc = null;

  try {
    await waitForUrl(`${PG_ENDPOINT}/health`, 25000);
    await new Promise((resolve, reject) => {
      const ch = spawn('node', ['scripts/migrate-to-normalized.mjs', '--isolated', '--endpoint', PG_ENDPOINT], {
        env: isolatedEnv,
        stdio: 'inherit',
      });
      ch.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`migrate exited ${code}`))));
    });
    const ddl002 = fs.readFileSync(path.join(process.cwd(), 'lib/db/migrations/002_projects_innovation.sql'), 'utf8');
    await execPgSql(ddl002);

    const now = new Date().toISOString();
    const creds = {
      adm: `Ephem-adm-${crypto.randomBytes(6).toString('hex')}!`,
      inst: `Ephem-inst-${crypto.randomBytes(6).toString('hex')}!`,
      stu: `Ephem-stu-${crypto.randomBytes(6).toString('hex')}!`,
      lrn: `Ephem-lrn-${crypto.randomBytes(6).toString('hex')}!`,
      par: `Ephem-par-${crypto.randomBytes(6).toString('hex')}!`,
    };
    const stuRow = (await execPgSql(`SELECT id, roll_number FROM users WHERE role = 'STUDENT' ORDER BY roll_number ASC LIMIT 1`))[0];
    await execPgSql(`UPDATE users SET password_hash = $1 WHERE id = $2`, [bcrypt.hashSync(creds.stu, 10), stuRow.id]);
    await execPgSql(`DELETE FROM users WHERE id IN ('usr_nav_adm','usr_nav_inst','usr_nav_lrn','usr_nav_par')`);
    await execPgSql(
      `INSERT INTO users (id, name, email, password_hash, role, status, is_super_admin, session_version, created_at, updated_at)
       VALUES ($1,'Nav Admin','nav.adm@pragathi.local',$2,'ADMIN','ACTIVE',TRUE,1,$3,$3)`,
      ['usr_nav_adm', bcrypt.hashSync(creds.adm, 10), now]
    );
    await execPgSql(
      `INSERT INTO users (id, name, email, password_hash, role, status, session_version, instructor_details, created_at, updated_at)
       VALUES ($1,'Nav Instructor','nav.inst@pragathi.local',$2,'INSTRUCTOR','ACTIVE',1,$3::jsonb,$4,$4)`,
      ['usr_nav_inst', bcrypt.hashSync(creds.inst, 10), JSON.stringify({ designation: 'Mentor', assignedModules: [1], assignedGroups: ['All'], assignedSchools: ['Sree Ramakrishna Vidyalayam E.M. High School'] }), now]
    );
    await execPgSql(
      `INSERT INTO users (id, name, email, password_hash, role, status, session_version, email_verified, verified_email, created_at, updated_at)
       VALUES ($1,'Nav Learner','nav.lrn@pragathi.local',$2,'LEARNER','ACTIVE',1,TRUE,'nav.lrn@pragathi.local',$3,$3)`,
      ['usr_nav_lrn', bcrypt.hashSync(creds.lrn, 10), now]
    );
    await execPgSql(
      `INSERT INTO users (id, name, email, password_hash, role, status, session_version, email_verified, verified_email, parent_details, created_at, updated_at)
       VALUES ($1,'Nav Parent','nav.par@pragathi.local',$2,'PARENT','ACTIVE',1,TRUE,'nav.par@pragathi.local',$3::jsonb,$4,$4)`,
      ['usr_nav_par', bcrypt.hashSync(creds.par, 10), JSON.stringify({ linkedStudentIds: [stuRow.id], verifiedStudentLinkOnly: true }), now]
    );

    console.log('2) Starting isolated Next.js production server...');
    nextProc = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', String(APP_PORT), '-H', '127.0.0.1'], {
      env: isolatedEnv,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    await waitForUrl(`${BASE_URL}/api/health`, 30000);
    await new Promise((r) => setTimeout(r, 3300));

    const tokens = {
      adm: await loginToken('nav.adm@pragathi.local', creds.adm, 'ADMIN', true),
      inst: await loginToken('nav.inst@pragathi.local', creds.inst, 'INSTRUCTOR'),
      stu: await loginToken(stuRow.roll_number, creds.stu, 'STUDENT'),
      lrn: await loginToken('nav.lrn@pragathi.local', creds.lrn, 'LEARNER'),
      par: await loginToken('nav.par@pragathi.local', creds.par, 'PARENT'),
    };

    console.log('3) Verifying top (0%), mid (50%), and bottom (100%) sticky nav across Desktop, Tablet, Mobile...');
    const browser = await chromium.launch();
    try {
      const viewports = [
        { name: 'Desktop', opts: { viewport: { width: 1280, height: 800 } } },
        { name: 'Tablet', opts: { viewport: { width: 768, height: 1024 } } },
        { name: 'Mobile', opts: { ...devices['Pixel 7'] } },
      ];

      const publicPages = [
        '/playground',
        '/services',
        '/services/education-training',
        '/services/education-training/ai-emerging-technologies',
        '/curriculum',
        '/courses',
        '/projects',
        '/internships',
        '/about',
        '/contact',
        '/privacy-policy',
        '/register',
      ];

      for (const vp of viewports) {
        const pubCtx = await browser.newContext(vp.opts);
        const pubPage = await pubCtx.newPage();
        for (const route of publicPages) {
          await assertStickyNavVisibleAndClickable(pubPage, route, vp.name, { isPortal: false, requireDashboard: false });
        }
        await pubCtx.close();

        const checkAuthed = async (token, routes, isPortal, requireDash) => {
          const ctx = await browser.newContext(vp.opts);
          await ctx.addCookies([
            { name: 'pragathi_ai_auth_token', value: token, domain: '127.0.0.1', path: '/', httpOnly: true, sameSite: 'Lax' },
          ]);
          const p = await ctx.newPage();
          for (const r of routes) {
            await assertStickyNavVisibleAndClickable(p, r, vp.name, { isPortal, requireDashboard: requireDash });
          }
          await ctx.close();
        };

        await checkAuthed(tokens.lrn, ['/learner'], false, true);
        await checkAuthed(tokens.par, ['/parent'], false, true);
        await checkAuthed(tokens.stu, ['/student/projects'], true, true);
        await checkAuthed(tokens.inst, ['/instructor/projects'], true, true);
        await checkAuthed(tokens.adm, ['/admin/projects'], true, true);
        console.log(`  Verified ${vp.name}: all public, service, initiative, playground, learner, parent, student, instructor, & admin routes at 0%/50%/100% scroll!`);
      }
    } finally {
      await browser.close();
    }
    console.log('STICKY NAVIGATION & HEADER OVERLAP VERIFICATION PASSED 100%.');
  } finally {
    if (nextProc) nextProc.kill('SIGTERM');
    pgProc.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error('STICKY NAV VERIFY FAILED:', err);
  process.exit(1);
});
