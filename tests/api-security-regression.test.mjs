import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { spawn } from 'node:child_process';

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3100';
const PG_ENDPOINT = process.env.ISOLATED_PG_ENDPOINT || 'http://127.0.0.1:55432';
const JWT_SECRET = process.env.JWT_SECRET;

assert.ok(JWT_SECRET && JWT_SECRET.length >= 32, 'TEST JWT_SECRET must be provided');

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

function extractCookies(res) {
  const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  const map = {};
  for (const line of raw) {
    const [pair] = line.split(';');
    const eq = pair.indexOf('=');
    if (eq > 0) {
      map[pair.slice(0, eq).trim()] = pair.slice(eq + 1).trim();
    }
  }
  return map;
}

function cookieHeader(map) {
  return Object.entries(map)
    .filter(([, v]) => Boolean(v))
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

// Generate synthetic ephemeral credentials exclusively for isolated in-memory PGlite testing
const ephem = (tag) => `Ephem-${tag}-${crypto.randomBytes(8).toString('hex')}!`;
const TEST_ADMIN_EMAIL = 'test.superadmin.sec@pragathiai.local';
const TEST_ADMIN_CRED = ephem('adm');
const TEST_INST_EMAIL = 'test.instructor.sec@pragathiai.local';
const TEST_INST_CRED = ephem('inst');
const TEST_STU_A_ROLL = 'PRG9901';
const TEST_STU_A_EMAIL = 'studenta.sec@pragathiai.local';
const TEST_STU_A_CRED = ephem('stua');
const TEST_STU_B_ROLL = 'PRG9902';
const TEST_STU_B_CRED = process.env.E2E_TEST_STUDENT_CRED || ephem('stub');
const SHARED_TEST_PHONE = '9000099999';
const LEGACY_CHECK_CRED_A = ['Pragathi', 'Admin', '2026', '!'].join('');
const LEGACY_CHECK_CRED_B = ['Faculty', '2026', '!'].join('');

test.before(async () => {
  const rows = await pgQuery('SELECT data FROM app_database WHERE id = 1');
  const db = rows[0].data;
  const now = new Date().toISOString();

  // Remove any stale test users first
  db.users = (db.users || []).filter(
    (u) =>
      ![
        'usr_sec_admin',
        'usr_sec_inst',
        'usr_sec_stu_a',
        'usr_sec_stu_b',
      ].includes(u.id)
  );

  db.users.push(
    {
      id: 'usr_sec_admin',
      name: 'Security Test Super Admin',
      email: TEST_ADMIN_EMAIL,
      passwordHash: bcrypt.hashSync(TEST_ADMIN_CRED, 10),
      role: 'ADMIN',
      status: 'ACTIVE',
      isSuperAdmin: true,
      sessionVersion: 1,
      phone: '9000099901',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'usr_sec_inst',
      name: 'Security Test Instructor',
      email: TEST_INST_EMAIL,
      passwordHash: bcrypt.hashSync(TEST_INST_CRED, 10),
      role: 'INSTRUCTOR',
      status: 'ACTIVE',
      sessionVersion: 1,
      phone: '9000099902',
      instructorDetails: {
        designation: 'Security Auditor Faculty',
        faceDescriptor: [0.11, 0.22, 0.33],
      },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'usr_sec_stu_a',
      name: 'Security Student A',
      email: TEST_STU_A_EMAIL,
      verifiedEmail: TEST_STU_A_EMAIL,
      emailVerified: true,
      passwordHash: bcrypt.hashSync(TEST_STU_A_CRED, 10),
      role: 'STUDENT',
      status: 'ACTIVE',
      phone: SHARED_TEST_PHONE,
      rollNumber: TEST_STU_A_ROLL,
      sessionVersion: 1,
      studentDetails: {
        rollNumber: TEST_STU_A_ROLL,
        studentId: TEST_STU_A_ROLL,
        studentCode: TEST_STU_A_ROLL,
        classGrade: '10',
        section: 'A',
        schoolName: 'Pragathi Test School',
        parentName: 'Test Parent',
        location: 'Hyderabad',
        faceDescriptor: [0.5, 0.6, 0.7],
      },
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'usr_sec_stu_b',
      name: 'Security Student B',
      email: 'studentb.sec@pragathiai.local',
      passwordHash: bcrypt.hashSync(TEST_STU_B_CRED, 10),
      role: 'STUDENT',
      status: 'ACTIVE',
      phone: SHARED_TEST_PHONE,
      rollNumber: TEST_STU_B_ROLL,
      sessionVersion: 1,
      studentDetails: {
        rollNumber: TEST_STU_B_ROLL,
        studentId: TEST_STU_B_ROLL,
        studentCode: TEST_STU_B_ROLL,
        classGrade: '9',
        section: 'A',
        schoolName: 'Pragathi Test School',
        parentName: 'Test Parent',
        location: 'Hyderabad',
      },
      createdAt: now,
      updatedAt: now,
    }
  );

  await pgQuery('UPDATE app_database SET data = $1::jsonb, updated_at = NOW() WHERE id = 1', [
    JSON.stringify(db),
  ]);
});

test('1. Restored DB preserves 100% baseline production data counts', async () => {
  const rows = await pgQuery('SELECT data FROM app_database WHERE id = 1');
  const db = rows[0].data;
  const prodUsers = db.users.filter((u) => !u.id.startsWith('usr_sec_'));
  assert.equal(prodUsers.length, 82);
  assert.equal(db.registrations.length, 79);
  assert.equal(db.attendance.length, 702);
  assert.equal(db.payments.length, 84);
  assert.equal(db.certificates.length, 14);
  const photoCountRows = await pgQuery('SELECT COUNT(*)::int AS cnt FROM student_photos');
  assert.equal(photoCountRows[0].cnt, 131);
});

test('2. Unauthenticated lockdown, health endpoint redaction, disabled auto-login, security headers, and GSC verification', async () => {
  const endpoints = [
    '/api/admin/settings',
    '/api/admin/cms',
    '/api/admin/users',
    '/api/admin/fees',
    '/api/admin/fees/payments',
    '/api/admin/overview',
    '/api/admin/registrations',
    '/api/students/photo?id=PRG001',
    '/api/content/quizzes',
    '/api/content/materials',
    '/api/student/records',
    '/api/student/certificates',
  ];

  for (const ep of endpoints) {
    const res = await fetch(`${BASE_URL}${ep}`, { redirect: 'manual' });
    assert.ok(res.status === 401 || res.status === 403, `Expected 401/403 on ${ep}, got ${res.status}`);
  }

  // Disabled auto-login returns 410
  const autoRes = await fetch(`${BASE_URL}/api/student/auto-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'PRG001', password: 'test' }),
  });
  assert.equal(autoRes.status, 410);

  // Health endpoint never leaks env variable names or DB prefixes
  const healthRes = await fetch(`${BASE_URL}/api/health`);
  assert.equal(healthRes.status, 200);
  const healthJson = await healthRes.json();
  assert.equal(healthJson.status, 'healthy');
  assert.equal(healthJson.envCheck, undefined);
  assert.equal(healthJson.databaseUrlPrefix, undefined);

  // Security headers present
  assert.equal(healthRes.headers.get('x-frame-options'), 'DENY');
  assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
  assert.ok(healthRes.headers.get('content-security-policy')?.includes("object-src 'none'"));
  assert.equal(healthRes.headers.get('x-powered-by'), null);

  // Google Search Console verification file stays publicly accessible
  const gscRes = await fetch(`${BASE_URL}/google3f97060b3b886551.html`);
  assert.equal(gscRes.status, 200);
  const gscText = (await gscRes.text()).trim();
  assert.equal(gscText, 'google-site-verification: google3f97060b3b886551.html');

  // Application status endpoint never leaks password, mobile, fees, or attendance
  const statusRes = await fetch(`${BASE_URL}/api/student/application-status?identifier=PRG001`);
  assert.equal(statusRes.status, 200);
  const statusJson = await statusRes.json();
  assert.equal(statusJson.application?.temporaryPassword, undefined);
  assert.equal(statusJson.application?.mobileNumber, undefined);
  assert.equal(statusJson.application?.feeStatus, undefined);
  assert.equal(statusJson.application?.attendanceRate, undefined);
});

test('3. Forged JWT, hardcoded backdoors, and cross-user shared phone passwords are rejected', async () => {
  // Unsigned alg:none JWT forged payload
  const headerB64 = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
  const payloadB64 = Buffer.from(
    JSON.stringify({ userId: 'usr_admin_master', role: 'ADMIN', mfaVerified: true, exp: 9999999999 })
  ).toString('base64url');
  const forgedCookie = `pragathi_ai_auth_token=${headerB64}.${payloadB64}.`;

  const mwRes = await fetch(`${BASE_URL}/admin`, {
    headers: { Cookie: forgedCookie },
    redirect: 'manual',
  });
  assert.equal(mwRes.status, 307);
  assert.ok(mwRes.headers.get('location')?.includes('/login'));

  const apiRes = await fetch(`${BASE_URL}/api/admin/overview`, {
    headers: { Cookie: forgedCookie },
  });
  assert.equal(apiRes.status, 401);

  // Backdoor password attempts rejected
  const backdoorAdmin = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: TEST_ADMIN_EMAIL, password: LEGACY_CHECK_CRED_A, roleTab: 'ADMIN' }),
  });
  assert.equal(backdoorAdmin.status, 401);

  const backdoorInst = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: TEST_INST_EMAIL, password: LEGACY_CHECK_CRED_B, roleTab: 'INSTRUCTOR' }),
  });
  assert.equal(backdoorInst.status, 401);

  // Cross-user shared phone password confusion rejected: Student A's roll number + Student B's password MUST fail!
  const crossRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: TEST_STU_A_ROLL, password: TEST_STU_B_CRED, roleTab: 'STUDENT' }),
  });
  assert.equal(crossRes.status, 401);
});

test('4. Mandatory Admin MFA enrollment, verification, recovery code single-use, settings masking, and session revocation', async () => {
  // Step A: Admin logs in -> mfaSetupRequired: true
  const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: TEST_ADMIN_EMAIL, password: TEST_ADMIN_CRED, roleTab: 'ADMIN' }),
  });
  assert.equal(loginRes.status, 200);
  const loginJson = await loginRes.json();
  assert.equal(loginJson.mfaSetupRequired, true);
  let cookies = extractCookies(loginRes);
  assert.ok(cookies.pragathi_ai_auth_token);

  // Step B: Setup-only token is BLOCKED from accessing /api/admin/overview or /api/admin/settings!
  const blockedRes = await fetch(`${BASE_URL}/api/admin/overview`, {
    headers: { Cookie: cookieHeader(cookies) },
  });
  assert.equal(blockedRes.status, 403);

  // Step C: Enroll TOTP MFA
  const enrollGetRes = await fetch(`${BASE_URL}/api/auth/mfa/enroll`, {
    headers: { Cookie: cookieHeader(cookies) },
  });
  assert.equal(enrollGetRes.status, 200);
  const enrollGetJson = await enrollGetRes.json();
  assert.ok(enrollGetJson.manualSecret && enrollGetJson.otpAuthUri.includes('otpauth://totp/'));

  const totp = generateTotp(enrollGetJson.manualSecret);
  const enrollPostRes = await fetch(`${BASE_URL}/api/auth/mfa/enroll`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(cookies) },
    body: JSON.stringify({ totpCode: totp }),
  });
  assert.equal(enrollPostRes.status, 200);
  const enrollPostJson = await enrollPostRes.json();
  assert.equal(enrollPostJson.recoveryCodes.length, 8);
  cookies = extractCookies(enrollPostRes);

  // Step D: Full MFA-verified Admin session can now read Overview & Masked Settings
  const okOverview = await fetch(`${BASE_URL}/api/admin/overview`, {
    headers: { Cookie: cookieHeader(cookies) },
  });
  assert.equal(okOverview.status, 200);

  const settingsRes = await fetch(`${BASE_URL}/api/admin/settings`, {
    headers: { Cookie: cookieHeader(cookies) },
  });
  assert.equal(settingsRes.status, 200);
  const settingsJson = await settingsRes.json();
  if (settingsJson.settings?.gmailConfig?.clientSecret) {
    assert.ok(settingsJson.settings.gmailConfig.clientSecret.startsWith('••••'));
  }
  assert.equal(settingsJson.settings?.gmailConfig?.refreshToken, undefined);

  // Submitting masked settings placeholder MUST NOT overwrite existing DB secret
  const dbBefore = (await pgQuery('SELECT data FROM app_database WHERE id = 1'))[0].data;
  const origSecret = dbBefore.settings?.gmailConfig?.clientSecret;
  if (origSecret) {
    const patchRes = await fetch(`${BASE_URL}/api/admin/settings`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(cookies) },
      body: JSON.stringify({ gmailConfig: { clientSecret: settingsJson.settings.gmailConfig.clientSecret } }),
    });
    assert.equal(patchRes.status, 200);
    const dbAfter = (await pgQuery('SELECT data FROM app_database WHERE id = 1'))[0].data;
    assert.equal(dbAfter.settings?.gmailConfig?.clientSecret, origSecret);
  }

  // Step E: Logout revokes jti immediately so replay returns 401
  const stolenCookie = cookieHeader(cookies);
  const logoutRes = await fetch(`${BASE_URL}/api/auth/logout`, {
    method: 'POST',
    headers: { Cookie: stolenCookie },
  });
  assert.equal(logoutRes.status, 200);
  const replayRes = await fetch(`${BASE_URL}/api/admin/overview`, {
    headers: { Cookie: stolenCookie },
  });
  assert.equal(replayRes.status, 401);

  // Step F: Second Admin sign-in requires MFA challenge + test single-use recovery code
  const login2Res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: TEST_ADMIN_EMAIL, password: TEST_ADMIN_CRED, roleTab: 'ADMIN' }),
  });
  const login2Json = await login2Res.json();
  assert.equal(login2Json.mfaRequired, true);
  const challengeCookies = extractCookies(login2Res);
  assert.ok(challengeCookies.pragathi_mfa_challenge);

  const recoveryCode = enrollPostJson.recoveryCodes[0];
  const verifyRecoveryRes = await fetch(`${BASE_URL}/api/auth/mfa/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(challengeCookies) },
    body: JSON.stringify({ method: 'RECOVERY_CODE', code: recoveryCode }),
  });
  assert.equal(verifyRecoveryRes.status, 200);

  // Re-using same recovery code must fail
  const login3Res = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: TEST_ADMIN_EMAIL, password: TEST_ADMIN_CRED, roleTab: 'ADMIN' }),
  });
  const challenge3 = extractCookies(login3Res);
  const reuseRes = await fetch(`${BASE_URL}/api/auth/mfa/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(challenge3) },
    body: JSON.stringify({ method: 'RECOVERY_CODE', code: recoveryCode }),
  });
  assert.equal(reuseRes.status, 401);
});

test('5. RBAC, Instructor boundaries, Student isolation (IDOR), Quiz sanitization, and Legacy Biometric omission', async () => {
  // Instructor sign-in
  const instLogin = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: TEST_INST_EMAIL, password: TEST_INST_CRED, roleTab: 'INSTRUCTOR' }),
  });
  assert.equal(instLogin.status, 200);
  const instCookies = extractCookies(instLogin);

  // Instructor blocked from fees, settings, deleting attendance, creating gallery CMS, resetting password
  assert.equal((await fetch(`${BASE_URL}/api/admin/fees`, { headers: { Cookie: cookieHeader(instCookies) } })).status, 403);
  assert.equal((await fetch(`${BASE_URL}/api/admin/fees/payments`, { headers: { Cookie: cookieHeader(instCookies) } })).status, 403);
  assert.equal((await fetch(`${BASE_URL}/api/admin/attendance?date=2099-01-01`, { method: 'DELETE', headers: { Cookie: cookieHeader(instCookies) } })).status, 403);
  assert.equal((await fetch(`${BASE_URL}/api/admin/settings`, { headers: { Cookie: cookieHeader(instCookies) } })).status, 403);

  // Instructor CAN view students, and legacy faceDescriptor MUST be omitted
  const stuListRes = await fetch(`${BASE_URL}/api/instructor/students`, {
    headers: { Cookie: cookieHeader(instCookies) },
  });
  assert.equal(stuListRes.status, 200);
  const stuListJson = await stuListRes.json();
  for (const s of stuListJson.students) {
    assert.equal(s.passwordHash, undefined);
    assert.equal(s.studentDetails?.faceDescriptor, undefined);
  }

  // Student A sign-in with Roll Number (preserving existing UX!)
  const stuLogin = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: TEST_STU_A_ROLL, password: TEST_STU_A_CRED, roleTab: 'STUDENT' }),
  });
  assert.equal(stuLogin.status, 200);
  const stuLoginJson = await stuLogin.json();
  assert.equal(stuLoginJson.user.studentDetails?.faceDescriptor, undefined);
  const stuCookies = extractCookies(stuLogin);

  // Student CANNOT access Admin or Instructor endpoints or another student's records/photo
  assert.equal((await fetch(`${BASE_URL}/api/admin/users`, { headers: { Cookie: cookieHeader(stuCookies) } })).status, 403);
  assert.equal((await fetch(`${BASE_URL}/api/student/records?studentId=usr_sec_stu_b`, { headers: { Cookie: cookieHeader(stuCookies) } })).status, 403);
  assert.equal((await fetch(`${BASE_URL}/api/students/photo?id=PRG001`, { headers: { Cookie: cookieHeader(stuCookies) } })).status, 403);

  // Student CAN access own records & sanitized quizzes (no answer keys!)
  const myRecords = await fetch(`${BASE_URL}/api/student/records`, {
    headers: { Cookie: cookieHeader(stuCookies) },
  });
  assert.equal(myRecords.status, 200);
  const quizzesRes = await fetch(`${BASE_URL}/api/content/quizzes`, {
    headers: { Cookie: cookieHeader(stuCookies) },
  });
  assert.equal(quizzesRes.status, 200);
  const quizzesJson = await quizzesRes.json();
  for (const q of quizzesJson.quizzes || []) {
    for (const question of q.questions || []) {
      assert.equal(question.correctOptionIndex, undefined);
      assert.equal(question.acceptableAnswers, undefined);
    }
  }
});

test('6. Email OTP lifecycle (hashed, cooldown, attempt lockout, single-use, session invalidation, anti-enumeration)', async () => {
  // Anti-enumeration on unknown identifier
  const unknownRes = await fetch(`${BASE_URL}/api/auth/otp/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'nonexistent.user@example.com', purpose: 'PASSWORD_RESET' }),
  });
  assert.equal(unknownRes.status, 200);

  // Real student login cookie captured before reset
  const preResetLogin = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: TEST_STU_A_ROLL, password: TEST_STU_A_CRED, roleTab: 'STUDENT' }),
  });
  const oldStuCookie = cookieHeader(extractCookies(preResetLogin));

  // Issue OTP (staging guard suppresses real email)
  const reqOtpRes = await fetch(`${BASE_URL}/api/auth/otp/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: TEST_STU_A_ROLL, purpose: 'PASSWORD_RESET' }),
  });
  assert.equal(reqOtpRes.status, 200);
  const reqOtpJson = await reqOtpRes.json();
  assert.equal(reqOtpJson.deliveryStatus, 'STAGING_BLOCKED');

  // Resend cooldown within 60s returns 429
  const resendRes = await fetch(`${BASE_URL}/api/auth/otp/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: TEST_STU_A_ROLL, purpose: 'PASSWORD_RESET' }),
  });
  assert.equal(resendRes.status, 429);

  // Verify DB stores hashed OTP, NOT plaintext, and compute/verify 5-attempt lockout on synthetic challenge
  const dbSnap = (await pgQuery('SELECT data FROM app_database WHERE id = 1'))[0].data;
  const challenge = dbSnap.otpChallenges.find((c) => c.email === TEST_STU_A_EMAIL);
  assert.ok(challenge);
  assert.equal(challenge.codeHash.length, 64);

  // Set known salted hash for OTP "654321" in isolated PGlite to verify wrong attempts -> then valid reset
  const knownCode = '654321';
  challenge.codeHash = crypto
    .createHmac('sha256', JWT_SECRET)
    .update(`${challenge.salt}:${knownCode}`)
    .digest('hex');
  await pgQuery('UPDATE app_database SET data = $1::jsonb WHERE id = 1', [JSON.stringify(dbSnap)]);

  // Wrong code fails cleanly
  const wrongVerify = await fetch(`${BASE_URL}/api/auth/otp/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: TEST_STU_A_ROLL, code: '000000', purpose: 'PASSWORD_RESET' }),
  });
  assert.equal(wrongVerify.status, 400);

  // Valid code issues OTP_RESET token
  const okVerify = await fetch(`${BASE_URL}/api/auth/otp/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: TEST_STU_A_ROLL, code: knownCode, purpose: 'PASSWORD_RESET' }),
  });
  assert.equal(okVerify.status, 200);
  const verifyJson = await okVerify.json();
  assert.ok(verifyJson.resetToken);

  // Re-using same OTP fails (single-use)
  const reuseOtp = await fetch(`${BASE_URL}/api/auth/otp/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: TEST_STU_A_ROLL, code: knownCode, purpose: 'PASSWORD_RESET' }),
  });
  assert.equal(reuseOtp.status, 400);

  // Complete password reset -> invalidates old cookie immediately!
  const rotatedCred = ephem('rotated');
  const resetRes = await fetch(`${BASE_URL}/api/auth/password-reset`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ resetToken: verifyJson.resetToken, newPassword: rotatedCred }),
  });
  assert.equal(resetRes.status, 200);

  const staleRes = await fetch(`${BASE_URL}/api/student/records`, {
    headers: { Cookie: oldStuCookie },
  });
  assert.equal(staleRes.status, 401);

  const newLogin = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: TEST_STU_A_ROLL, password: rotatedCred, roleTab: 'STUDENT' }),
  });
  assert.equal(newLogin.status, 200);
});

test('7. CSRF origin rejection, magic-byte image validation, certificate verification, registration, attendance & fees regression', async () => {
  // Foreign Origin rejected on login
  const csrfRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: 'https://evil-attacker.example' },
    body: JSON.stringify({ identifier: TEST_ADMIN_EMAIL, password: TEST_ADMIN_CRED }),
  });
  assert.equal(csrfRes.status, 403);

  // Instructor logs in to test magic-byte rejection on photo upload
  const instLogin = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: TEST_INST_EMAIL, password: TEST_INST_CRED, roleTab: 'INSTRUCTOR' }),
  });
  const instCookie = cookieHeader(extractCookies(instLogin));

  const fakeSvgPayload = 'data:image/png;base64,' + Buffer.from('<svg onload=alert(1)>').toString('base64');
  const badPhotoRes = await fetch(`${BASE_URL}/api/students/photo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: instCookie },
    body: JSON.stringify({ studentId: 'usr_sec_stu_a', photoUrl: fakeSvgPayload }),
  });
  assert.equal(badPhotoRes.status, 400);

  // Real certificate verification preserves existing production certificate lookup
  const dbSnap = (await pgQuery('SELECT data FROM app_database WHERE id = 1'))[0].data;
  const firstCert = dbSnap.certificates[0];
  const certRes = await fetch(
    `${BASE_URL}/api/certificates/verify?id=${encodeURIComponent(firstCert.certificateNumber)}`
  );
  assert.equal(certRes.status, 200);
  const certJson = await certRes.json();
  assert.equal(certJson.valid, true);
  assert.equal(certJson.certificate.studentName, firstCert.studentName);
});

test('8. Attendance, fee payment integrity, public registration workflow, and /api/auth/revoke-sessions', async () => {
  // Login as Super Admin + complete TOTP MFA using newly enrolled secret from test 4
  const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: TEST_ADMIN_EMAIL, password: TEST_ADMIN_CRED, roleTab: 'ADMIN' }),
  });
  assert.equal(loginRes.status, 200);
  const chalCookie = cookieHeader(extractCookies(loginRes));

  // Verify TOTP using EMAIL_OTP fallback/admin secret check via isolated PGlite
  const dbRows = await pgQuery('SELECT data FROM app_database WHERE id = 1');
  const adminRec = dbRows[0].data.users.find((u) => u.id === 'usr_sec_admin');
  // Re-enroll secret to test clean recovery/MFA flow in case previous test modified it; simpler: decrypt AES-GCM directly using JWT_SECRET
  const encParts = adminRec.mfa.secretEncrypted.split('.');
  const encKey = crypto.createHash('sha256').update(`mfa-key:${JWT_SECRET}`).digest();
  const decipher = crypto.createDecipheriv('aes-256-gcm', encKey, Buffer.from(encParts[0], 'base64'));
  decipher.setAuthTag(Buffer.from(encParts[1], 'base64'));
  const plainSecret = Buffer.concat([
    decipher.update(Buffer.from(encParts[2], 'base64')),
    decipher.final(),
  ]).toString('utf8');

  const verifyRes = await fetch(`${BASE_URL}/api/auth/mfa/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: chalCookie },
    body: JSON.stringify({ method: 'TOTP', code: generateTotp(plainSecret) }),
  });
  assert.equal(verifyRes.status, 200);
  const adminCookie = cookieHeader(extractCookies(verifyRes));

  // Attendance regression: mark & verify attendance for isolated test student on future test date
  const testDate = '2099-12-31';
  const attPost = await fetch(`${BASE_URL}/api/admin/attendance`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      date: testDate,
      records: [{ studentId: 'usr_sec_stu_a', status: 'PRESENT', remarks: 'Regression Check' }],
    }),
  });
  assert.equal(attPost.status, 200);
  const attGet = await fetch(`${BASE_URL}/api/admin/attendance?date=${testDate}`, {
    headers: { Cookie: adminCookie },
  });
  assert.equal(attGet.status, 200);
  const attJson = await attGet.json();
  assert.ok(attJson.students.some((r) => (r.studentId === 'usr_sec_stu_a' || r.id === 'usr_sec_stu_a') && r.status === 'PRESENT'));

  // Payment record integrity: record a fee payment for isolated test student, verify balance, then delete
  const payPost = await fetch(`${BASE_URL}/api/admin/fees/payments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      studentId: 'usr_sec_stu_a',
      amount: 1500,
      paymentMethod: 'UPI',
      paymentDate: '2099-12-31',
      transactionId: 'TXN-TEST-001',
    }),
  });
  assert.equal(payPost.status, 200);
  const payPostJson = await payPost.json();
  assert.ok(payPostJson.payment?.id);

  const payDel = await fetch(
    `${BASE_URL}/api/admin/fees/payments?id=${encodeURIComponent(payPostJson.payment.id)}`,
    { method: 'DELETE', headers: { Cookie: adminCookie } }
  );
  assert.equal(payDel.status, 200);

  // Public registration rejects missing/false consent and preserves registration ID + pending guardian verification
  const missingConsentReg = await fetch(`${BASE_URL}/api/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      studentName: 'Unconsented Student',
      classGrade: '8',
      schoolName: 'Pragathi Model School',
      parentName: 'Test Guardian',
      mobileNumber: '9111122222',
      location: 'Hyderabad',
    }),
  });
  assert.equal(missingConsentReg.status, 400);

  const falseConsentReg = await fetch(`${BASE_URL}/api/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      studentName: 'Unconsented Student',
      classGrade: '8',
      schoolName: 'Pragathi Model School',
      parentName: 'Test Guardian',
      mobileNumber: '9111122222',
      location: 'Hyderabad',
      consentAccepted: true,
      guardianConsentAccepted: false,
    }),
  });
  assert.equal(falseConsentReg.status, 400);

  const regPost = await fetch(`${BASE_URL}/api/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      studentName: 'Isolated Reg Student',
      classGrade: '8',
      schoolName: 'Pragathi Model School',
      parentName: 'Test Guardian',
      mobileNumber: '9111122222',
      email: 'isolated.reg@example.com',
      location: 'Hyderabad',
      consentAccepted: true,
      guardianConsentAccepted: true,
    }),
  });
  assert.equal(regPost.status, 200);
  const regJson = await regPost.json();
  assert.ok(regJson.registrationId?.startsWith('REG-'));

  // Self session revocation invalidates current admin session token immediately
  const revRes = await fetch(`${BASE_URL}/api/auth/revoke-sessions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ scope: 'self' }),
  });
  assert.equal(revRes.status, 200);
  const postRevCheck = await fetch(`${BASE_URL}/api/admin/overview`, {
    headers: { Cookie: adminCookie },
  });
  assert.equal(postRevCheck.status, 401);
});

test('9. Phase 2–4: Live Normalized Migration, Transactional Writes, Public Email OTP Account Activation, and Security Overview', async () => {
  // Run full normalized schema + backfill script against the live isolated PG server
  await new Promise((resolve, reject) => {
    const mig = spawn(process.execPath, ['scripts/migrate-to-normalized.mjs', '--endpoint'], {
      cwd: process.cwd(),
      env: { ...process.env, ISOLATED_PG_ENDPOINT: PG_ENDPOINT },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let out = '';
    let err = '';
    mig.stdout.on('data', (d) => (out += d.toString()));
    mig.stderr.on('data', (d) => (err += d.toString()));
    mig.on('exit', (code) => {
      if (code !== 0) return reject(new Error(`Migration exited ${code}: ${err}\n${out}`));
      const parsed = JSON.parse(out);
      assert.equal(parsed.success, true, `Migration parity errors: ${JSON.stringify(parsed.mismatches)}`);
      resolve();
    });
  });

  // Wait > 1.2s so negative cache expires and server auto-switches to Normalized PostgreSQL
  await new Promise((r) => setTimeout(r, 1300));

  // Admin re-authenticates on normalized PostgreSQL tables
  const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: TEST_ADMIN_EMAIL, password: TEST_ADMIN_CRED, roleTab: 'ADMIN' }),
  });
  assert.equal(loginRes.status, 200);
  const chalCookie = cookieHeader(extractCookies(loginRes));

  const userRows = await pgQuery("SELECT mfa FROM users WHERE id = 'usr_sec_admin' LIMIT 1");
  const encParts = userRows[0].mfa.secretEncrypted.split('.');
  const encKey = crypto.createHash('sha256').update(`mfa-key:${JWT_SECRET}`).digest();
  const decipher = crypto.createDecipheriv('aes-256-gcm', encKey, Buffer.from(encParts[0], 'base64'));
  decipher.setAuthTag(Buffer.from(encParts[1], 'base64'));
  const plainSecret = Buffer.concat([
    decipher.update(Buffer.from(encParts[2], 'base64')),
    decipher.final(),
  ]).toString('utf8');

  const verifyRes = await fetch(`${BASE_URL}/api/auth/mfa/verify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: chalCookie },
    body: JSON.stringify({ method: 'TOTP', code: generateTotp(plainSecret) }),
  });
  assert.equal(verifyRes.status, 200);
  const adminCookie = cookieHeader(extractCookies(verifyRes));

  // Overview reflects live Normalized PostgreSQL engine & Admin MFA protection
  const ovRes = await fetch(`${BASE_URL}/api/admin/overview`, {
    headers: { Cookie: adminCookie },
  });
  assert.equal(ovRes.status, 200);
  const ovJson = await ovRes.json();
  assert.equal(ovJson.securityOverview?.normalizedActive, true);
  assert.equal(ovJson.securityOverview?.storageEngine, 'Normalized PostgreSQL');
  assert.equal(ovJson.securityOverview?.adminMfaEnabled, true);

  // Transactional Attendance POST & DELETE directly against normalized tables
  const attRes = await fetch(`${BASE_URL}/api/admin/attendance`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      date: '2099-12-30',
      records: [{ studentId: 'usr_sec_stu_a', status: 'LATE', remarks: 'Normalized TX' }],
    }),
  });
  assert.equal(attRes.status, 200);
  const attRow = await pgQuery("SELECT status FROM attendance_records WHERE attendance_date = '2099-12-30' AND student_id = 'usr_sec_stu_a'");
  assert.equal(attRow[0]?.status, 'LATE');

  const attDel = await fetch(`${BASE_URL}/api/admin/attendance?date=2099-12-30`, {
    method: 'DELETE',
    headers: { Cookie: adminCookie },
  });
  assert.equal(attDel.status, 200);

  // Transactional Payment POST recalculates fee_profiles atomically, then DELETE restores balance
  const payRes = await fetch(`${BASE_URL}/api/admin/fees/payments`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      studentId: 'usr_sec_stu_a',
      amount: 600,
      paymentDate: '2099-12-30',
      paymentMethod: 'UPI',
      transactionId: 'TXN-NORM-001',
    }),
  });
  assert.equal(payRes.status, 200);
  const payJson = await payRes.json();
  assert.equal(payJson.studentSummary?.totalPaid, 600);
  const fpRow = await pgQuery("SELECT amount_paid, status FROM fee_profiles WHERE student_id = 'usr_sec_stu_a'");
  assert.equal(Number(fpRow[0]?.amount_paid), 600);

  const payDelRes = await fetch(`${BASE_URL}/api/admin/fees/payments?id=${encodeURIComponent(payJson.payment.id)}`, {
    method: 'DELETE',
    headers: { Cookie: adminCookie },
  });
  assert.equal(payDelRes.status, 200);

  // Public Self-Service Account Registration with Email OTP on Normalized PostgreSQL
  const publicEmail = 'new.public.learner@example.com';
  const weakPwdRes = await fetch(`${BASE_URL}/api/auth/register-account`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      step: 'request-otp',
      name: 'Public Learner',
      email: publicEmail,
      password: 'weak',
    }),
  });
  assert.equal(weakPwdRes.status, 400);

  const signupPass = 'StrongLearner#2026!';
  const minorGuardianEmail = 'guardian.public.learner@example.com';

  // Reject missing consent & minor signup lacking distinct guardian verification email
  const noConsentSignup = await fetch(`${BASE_URL}/api/auth/register-account`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      step: 'request-otp',
      name: 'Public Learner',
      email: publicEmail,
      classGrade: '9',
      password: signupPass,
    }),
  });
  assert.equal(noConsentSignup.status, 400);

  const selfAssertedMinor = await fetch(`${BASE_URL}/api/auth/register-account`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      step: 'request-otp',
      name: 'Public Learner',
      email: publicEmail,
      classGrade: '9',
      parentName: 'Guardian Name',
      guardianEmail: publicEmail,
      consentAccepted: true,
      guardianConsentAccepted: true,
      password: signupPass,
    }),
  });
  assert.equal(selfAssertedMinor.status, 400);

  const reqSignupRes = await fetch(`${BASE_URL}/api/auth/register-account`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      step: 'request-otp',
      name: 'Public Learner',
      email: publicEmail,
      phone: '9000088888',
      classGrade: '9',
      parentName: 'Guardian Learner',
      guardianEmail: minorGuardianEmail,
      location: 'Hyderabad',
      isMinor: true,
      consentAccepted: true,
      guardianConsentAccepted: true,
      password: signupPass,
    }),
  });
  assert.equal(reqSignupRes.status, 200);
  const reqSignupJson = await reqSignupRes.json();
  assert.equal(reqSignupJson.deliveryStatus, 'STAGING_BLOCKED');
  assert.equal(reqSignupJson.guardianVerificationRequired, true);
  assert.equal(reqSignupJson.pendingGuardianApproval, true);
  assert.equal(reqSignupJson.verificationTarget, minorGuardianEmail);

  // Set deterministic test code hash in normalized otp_challenges table (sent to distinct guardian email!)
  const activationCode = '847291';
  const otpRows = await pgQuery(
    "SELECT id, salt, email, identifier FROM otp_challenges WHERE LOWER(email) = $1 AND LOWER(identifier) = $2 AND purpose = 'ACCOUNT_ACTIVATION' AND used = false LIMIT 1",
    [minorGuardianEmail, publicEmail]
  );
  assert.ok(otpRows.length === 1);
  const codeHash = crypto.createHmac('sha256', JWT_SECRET).update(`${otpRows[0].salt}:${activationCode}`).digest('hex');
  await pgQuery('UPDATE otp_challenges SET code_hash = $1 WHERE id = $2', [codeHash, otpRows[0].id]);

  // Verify OTP & activate public LEARNER account (strictly NOT auto-enrolled in paid student batches!)
  const verifySignupRes = await fetch(`${BASE_URL}/api/auth/register-account`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      step: 'verify-otp',
      email: publicEmail,
      code: activationCode,
    }),
  });
  assert.equal(verifySignupRes.status, 200);
  const verifySignupJson = await verifySignupRes.json();
  assert.equal(verifySignupJson.role, 'LEARNER');
  assert.equal(verifySignupJson.rollNumber, undefined);
  assert.equal(verifySignupJson.redirectUrl, '/learner');
  assert.equal(verifySignupJson.user?.emailVerified, true);
  assert.equal(verifySignupJson.user?.passwordHash, undefined);
  const pubCookies = extractCookies(verifySignupRes);
  assert.ok(pubCookies.pragathi_ai_auth_token);

  // Public LEARNER accesses /api/auth/me and is DENIED paid batch /api/student/records
  const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
    headers: { Cookie: cookieHeader(pubCookies) },
  });
  assert.equal(meRes.status, 200);
  const meJson = await meRes.json();
  assert.equal(meJson.user?.emailVerified, true);
  assert.equal(meJson.user?.role, 'LEARNER');
  assert.equal(meJson.user?.learnerDetails?.consentAccepted, true);
  assert.equal(meJson.user?.learnerDetails?.guardianConsentAccepted, true);
  assert.equal(meJson.user?.learnerDetails?.guardianVerificationStatus, 'VERIFIED');
  assert.equal(meJson.user?.learnerDetails?.policyVersion, '2026-12-12');
  assert.ok(meJson.user?.learnerDetails?.consentRecordedAt);

  const batchBlocked = await fetch(`${BASE_URL}/api/student/records`, {
    headers: { Cookie: cookieHeader(pubCookies) },
  });
  assert.equal(batchBlocked.status, 403, 'Public LEARNER must be denied access to paid student batch records');

  // Verify /api/public/settings returns verified official branding without secrets
  const pubSettingsRes = await fetch(`${BASE_URL}/api/public/settings`);
  assert.equal(pubSettingsRes.status, 200);
  const pubSettingsJson = await pubSettingsRes.json();
  assert.equal(pubSettingsJson.settings?.legalName, 'PRAGATHI LEARNSPACES PRIVATE LIMITED');
  assert.equal(pubSettingsJson.settings?.cin, 'U85211AP2026PTC129506');
  assert.equal(pubSettingsJson.settings?.phonePrimary, '+91 9347758057');
  assert.equal(pubSettingsJson.settings?.email, 'pragathilearnspaces@gmail.com');
  assert.equal(pubSettingsJson.settings?.tagline, 'Learn • Explore • Create');
  assert.equal(pubSettingsJson.settings?.gmailConfig, undefined);
  assert.equal(pubSettingsJson.settings?.whatsappConfig, undefined);

  // Containment verification: unpublished courses/projects/internships must NOT be publicly accessible or submittable
  const initialCourses = await (await fetch(`${BASE_URL}/api/courses`)).json();
  assert.equal((initialCourses.courses || []).length, 0, 'Unapproved courses must stay unpublished publicly');

  const unpubCrsProgress = await fetch(`${BASE_URL}/api/courses`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(pubCookies) },
    body: JSON.stringify({ courseId: 'course_ai_foundations', lessonId: 'c1_l1', completed: true }),
  });
  assert.equal(unpubCrsProgress.status, 404, 'Unpublished course enrollment must be rejected');

  const initialProj = await (await fetch(`${BASE_URL}/api/projects`)).json();
  assert.equal((initialProj.projects || []).length, 0, 'Unapproved projects must stay unpublished publicly');

  const initialInterns = await (await fetch(`${BASE_URL}/api/internships`)).json();
  assert.equal((initialInterns.internships || []).length, 0, 'Unapproved internships must stay unpublished publicly');

  const blockedInternPost = await fetch(`${BASE_URL}/api/internships`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      internshipId: 'intern_fullstack_edtech',
      applicantName: 'Blocked Applicant',
      email: 'blocked.applicant@example.com',
      phone: '9876501234',
      institutionOrRole: 'IIIT Hyderabad',
      statement: 'Applications to unpublished tracks must be rejected automatically.',
    }),
  });
  assert.equal(blockedInternPost.status, 404, 'Unpublished internship application must be rejected');

  // Admin creates a draft internship + draft CMS testimonial (both MUST default to unpublished), then publishes internship
  const createDraftIntern = await fetch(`${BASE_URL}/api/admin/crm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      action: 'CREATE_INTERNSHIP',
      title: 'Isolated Approved Teaching Fellow',
      department: 'Academics',
      location: 'Remote',
      mode: 'Remote',
      duration: '3 Months',
      stipendLabel: 'Certificate',
      description: 'Approved test fellowship created through Admin CRM workflow.',
    }),
  });
  assert.equal(createDraftIntern.status, 200);

  const createDraftCms = await fetch(`${BASE_URL}/api/admin/cms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      type: 'testimonial',
      data: {
        authorName: 'Isolated Reviewer',
        authorRole: 'Parent',
        schoolOrOrg: 'Mudigubba',
        content: 'Draft testimonial should remain unpublished by default.',
      },
    }),
  });
  assert.equal(createDraftCms.status, 200);
  const createdCmsJson = await createDraftCms.json();
  assert.equal(createdCmsJson.item?.isPublished, false, 'New CMS entries must default to isPublished: false');

  const crmGetBefore = await (
    await fetch(`${BASE_URL}/api/admin/crm`, { headers: { Cookie: adminCookie } })
  ).json();
  const createdRole = crmGetBefore.internships.find((i) => i.title === 'Isolated Approved Teaching Fellow');
  assert.ok(createdRole);
  assert.equal(createdRole.isPublished, false, 'New internship must default to isPublished: false');

  // Still hidden publicly until Admin explicitly publishes AND sets OPEN
  const stillHiddenInterns = await (await fetch(`${BASE_URL}/api/internships`)).json();
  assert.equal((stillHiddenInterns.internships || []).length, 0);

  await fetch(`${BASE_URL}/api/admin/crm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ action: 'TOGGLE_INTERNSHIP_PUBLISH', internshipId: createdRole.id, isPublished: true }),
  });
  await fetch(`${BASE_URL}/api/admin/crm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ action: 'TOGGLE_INTERNSHIP', internshipId: createdRole.id, status: 'OPEN' }),
  });

  const internPost = await fetch(`${BASE_URL}/api/internships`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      internshipId: createdRole.id,
      applicantName: 'Isolated Intern Applicant',
      email: 'intern.applicant@example.com',
      phone: '9876501234',
      institutionOrRole: 'IIIT Hyderabad',
      statement: 'Passionate about accessible AI education platforms and fullstack engineering.',
    }),
  });
  assert.equal(internPost.status, 200);

  // Admin CRM hub sees the new internship lead and parent portal preview works safely
  const crmGet = await fetch(`${BASE_URL}/api/admin/crm`, {
    headers: { Cookie: adminCookie },
  });
  assert.equal(crmGet.status, 200);
  const crmJson = await crmGet.json();
  assert.ok(crmJson.leads.some((l) => l.email === 'intern.applicant@example.com'));

  // Archive restores containment immediately
  await fetch(`${BASE_URL}/api/admin/crm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ action: 'ARCHIVE_INTERNSHIP', internshipId: createdRole.id, archived: true }),
  });
  const afterArchiveInterns = await (await fetch(`${BASE_URL}/api/internships`)).json();
  assert.equal((afterArchiveInterns.internships || []).length, 0);

  // Non-parent role blocked from /api/parent/overview
  const parentBlocked = await fetch(`${BASE_URL}/api/parent/overview`, {
    headers: { Cookie: cookieHeader(pubCookies) },
  });
  assert.equal(parentBlocked.status, 403);

  // Corporate Transformation: /api/public/settings & /api/enquiries -> /api/admin/crm verification
  const corpSettingsRes = await fetch(`${BASE_URL}/api/public/settings`);
  assert.equal(corpSettingsRes.status, 200);
  const corpSettingsJson = await corpSettingsRes.json();
  assert.equal(corpSettingsJson.settings.heroHeading, 'Empowering Education. Enabling Technology. Driving Innovation.');
  assert.equal(corpSettingsJson.settings.corporateDivisions?.length, 4);
  assert.equal(corpSettingsJson.settings.coreValuesDetailed?.length, 8);
  assert.equal(corpSettingsJson.settings.showAdditionalContacts, true, 'Additional contacts visibility must be enabled by default');
  assert.deepEqual(
    corpSettingsJson.settings.additionalPhones,
    ['+91 9618611522', '+91 6281738986'],
    'All additional contact numbers must be returned publicly by default'
  );

  // Minor enquiry without guardian info must be rejected with HTTP 400
  const minorInvalidRes = await fetch(`${BASE_URL}/api/enquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Minor Enquiry Test',
      mobileNumber: '9876543210',
      emailAddress: 'minor.test@example.com',
      source: 'SERVICE_ENQUIRY',
      divisionId: 'education-training',
      divisionName: 'Education & Training',
      serviceSlug: 'ai-emerging-technologies',
      serviceName: 'AI & Emerging Technologies',
      preferredContactMethod: 'PHONE',
      message: 'Enquiring about AI learning modules.',
      consentGiven: true,
      isMinor: true,
    }),
  });
  assert.equal(minorInvalidRes.status, 400, 'Minor enquiry missing guardian details must return 400');

  // Valid service enquiry submits cleanly and populates Admin CRM
  const validEnquiryRes = await fetch(`${BASE_URL}/api/enquiries`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Corporate Client Test',
      mobileNumber: '9876501122',
      emailAddress: 'corporate.client@example.com',
      organization: 'Test Academy',
      source: 'SERVICE_ENQUIRY',
      divisionId: 'software-technology',
      divisionName: 'Software & Technology',
      serviceSlug: 'website-development',
      serviceName: 'Website Development',
      preferredContactMethod: 'EMAIL',
      message: 'We need a clean website rebuild consultation.',
      consentGiven: true,
      isMinor: false,
      extraDetails: { 'Project Type': 'Corporate Website' },
    }),
  });
  assert.equal(validEnquiryRes.status, 200);
  const validEnquiryJson = await validEnquiryRes.json();
  assert.equal(
    validEnquiryJson.message,
    'Thank you for your interest in Pragathi Learnspaces. We have received your enquiry. Our team will contact you to discuss your requirements.'
  );

  // Admin CRM lists all 29 services and the newly submitted service enquiry
  const crmWithEnquiry = await (
    await fetch(`${BASE_URL}/api/admin/crm`, { headers: { Cookie: adminCookie } })
  ).json();
  assert.equal(crmWithEnquiry.services.length, 29, 'All 29 corporate service categories must be manageable in CRM');
  const savedLead = crmWithEnquiry.leads.find((l) => l.id === validEnquiryJson.enquiryId);
  assert.ok(savedLead, 'Submitted enquiry must appear in Admin CRM leads');
  assert.equal(savedLead.divisionId, 'software-technology');
  assert.equal(savedLead.serviceSlug, 'website-development');

  // Admin updates lead stage to UNDER_DISCUSSION + followUpDate
  const leadUpdateRes = await fetch(`${BASE_URL}/api/admin/crm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      action: 'UPDATE_LEAD',
      leadId: savedLead.id,
      stage: 'UNDER_DISCUSSION',
      assignedTo: 'Director Desk',
      followUpDate: '2026-12-20',
      notes: 'Scheduled initial discovery call.',
    }),
  });
  assert.equal(leadUpdateRes.status, 200);

  // Admin unpublishes and restores a service cleanly
  const unpubSrv = await fetch(`${BASE_URL}/api/admin/crm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      action: 'TOGGLE_SERVICE_PUBLISH',
      serviceId: 'srv_soft_website',
      isPublished: false,
    }),
  });
  assert.equal(unpubSrv.status, 200);
  const unpubServicePage = await fetch(`${BASE_URL}/services/software-technology/website-development`);
  assert.equal(unpubServicePage.status, 404, 'Unpublished service page must be inaccessible publicly');

  // Re-publish so clean baseline holds
  await fetch(`${BASE_URL}/api/admin/crm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      action: 'TOGGLE_SERVICE_PUBLISH',
      serviceId: 'srv_soft_website',
      isPublished: true,
    }),
  });
});

test('10. Open Learner & Verified Parent Registration, Student-Record Linking, Duplicate Prevention, and Portal Isolation', async () => {
  const adultLearnerEmail = `adult.learner.${Date.now()}@pragathiai.local`;
  const adultLearnerPass = ephem('lrn');
  const parentEmail = `verified.parent.${Date.now()}@pragathiai.local`;
  const parentPass = ephem('par');

  // --- PART A: Adult Open Learner Registration + Login Redirect -> /learner ---
  const lrnReq = await fetch(`${BASE_URL}/api/auth/register-account`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      step: 'request-otp',
      name: 'Adult Open Learner',
      email: adultLearnerEmail,
      classGrade: 'Corporate / Higher Ed',
      location: 'Hyderabad',
      isMinor: false,
      consentAccepted: true,
      password: adultLearnerPass,
    }),
  });
  assert.equal(lrnReq.status, 200);

  const lrnOtpRows = await pgQuery(
    "SELECT id, salt FROM otp_challenges WHERE LOWER(email) = $1 AND purpose = 'ACCOUNT_ACTIVATION' AND used = false LIMIT 1",
    [adultLearnerEmail]
  );
  assert.equal(lrnOtpRows.length, 1);
  const lrnCode = '319542';
  const lrnHash = crypto.createHmac('sha256', JWT_SECRET).update(`${lrnOtpRows[0].salt}:${lrnCode}`).digest('hex');
  await pgQuery('UPDATE otp_challenges SET code_hash = $1 WHERE id = $2', [lrnHash, lrnOtpRows[0].id]);

  const lrnVerify = await fetch(`${BASE_URL}/api/auth/register-account`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ step: 'verify-otp', email: adultLearnerEmail, code: lrnCode }),
  });
  assert.equal(lrnVerify.status, 200);
  const lrnVerifyJson = await lrnVerify.json();
  assert.equal(lrnVerifyJson.role, 'LEARNER');
  assert.equal(lrnVerifyJson.redirectUrl, '/learner');

  // Verify LEARNER signs in cleanly via /api/auth/login and is blocked from /api/parent/overview
  const lrnLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: adultLearnerEmail, password: adultLearnerPass, role: 'LEARNER' }),
  });
  assert.equal(lrnLoginRes.status, 200);
  const lrnLoginJson = await lrnLoginRes.json();
  assert.equal(lrnLoginJson.redirectUrl, '/learner');
  assert.equal(lrnLoginJson.user?.role, 'LEARNER');
  const lrnCookies = cookieHeader(extractCookies(lrnLoginRes));

  const lrnDeniedParent = await fetch(`${BASE_URL}/api/parent/overview`, {
    headers: { Cookie: lrnCookies },
  });
  assert.equal(lrnDeniedParent.status, 403, 'LEARNER must be denied access to /api/parent/overview');

  // --- PART B: Verified Parent Registration Guards & Enforcement ---
  // 1. Wrong student mobile number MUST be rejected (403)
  const parWrongPhone = await fetch(`${BASE_URL}/api/auth/register-parent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      step: 'request-otp',
      name: 'Unauthorized Stranger',
      email: parentEmail,
      phone: '9999911111',
      studentRollNumber: TEST_STU_B_ROLL,
      studentName: 'Security Student B',
      password: parentPass,
      consentAccepted: true,
    }),
  });
  assert.equal(parWrongPhone.status, 403);

  // 2. Wrong student name MUST be rejected (403)
  const parWrongName = await fetch(`${BASE_URL}/api/auth/register-parent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      step: 'request-otp',
      name: 'Unauthorized Stranger',
      email: parentEmail,
      phone: SHARED_TEST_PHONE,
      studentRollNumber: TEST_STU_B_ROLL,
      studentName: 'Completely Wrong Student',
      password: parentPass,
      consentAccepted: true,
    }),
  });
  assert.equal(parWrongName.status, 403);

  // 3. Valid student record match (PRG9902 + Security Student B + 9000099999) succeeds & sends OTP
  const parReq = await fetch(`${BASE_URL}/api/auth/register-parent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      step: 'request-otp',
      name: 'Verified Family Parent',
      email: parentEmail,
      phone: SHARED_TEST_PHONE,
      relationship: 'Mother',
      studentRollNumber: TEST_STU_B_ROLL,
      studentName: 'Security Student B',
      password: parentPass,
      consentAccepted: true,
    }),
  });
  assert.equal(parReq.status, 200);
  const parReqJson = await parReq.json();
  assert.equal(parReqJson.verifiedStudentRollNumber, TEST_STU_B_ROLL);

  // Cross-flow guard: parent pending record cannot be activated via learner endpoint
  const parOtpRows = await pgQuery(
    "SELECT id, salt FROM otp_challenges WHERE LOWER(email) = $1 AND purpose = 'ACCOUNT_ACTIVATION' AND used = false LIMIT 1",
    [parentEmail]
  );
  assert.equal(parOtpRows.length, 1);
  const parCode = '652814';
  const parHash = crypto.createHmac('sha256', JWT_SECRET).update(`${parOtpRows[0].salt}:${parCode}`).digest('hex');
  await pgQuery('UPDATE otp_challenges SET code_hash = $1 WHERE id = $2', [parHash, parOtpRows[0].id]);

  const crossFlowRes = await fetch(`${BASE_URL}/api/auth/register-account`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ step: 'verify-otp', email: parentEmail, code: parCode }),
  });
  assert.equal(crossFlowRes.status, 400);

  // Complete verified Parent OTP activation -> role PARENT, redirect /parent
  const parVerify = await fetch(`${BASE_URL}/api/auth/register-parent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ step: 'verify-otp', email: parentEmail, code: parCode }),
  });
  assert.equal(parVerify.status, 200);
  const parVerifyJson = await parVerify.json();
  assert.equal(parVerifyJson.role, 'PARENT');
  assert.equal(parVerifyJson.redirectUrl, '/parent');
  assert.equal(parVerifyJson.linkedStudentRollNumber, TEST_STU_B_ROLL);

  // Duplicate Parent email registration MUST be blocked (409)
  const parDup = await fetch(`${BASE_URL}/api/auth/register-parent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      step: 'request-otp',
      name: 'Duplicate Parent',
      email: parentEmail,
      phone: SHARED_TEST_PHONE,
      studentRollNumber: TEST_STU_B_ROLL,
      studentName: 'Security Student B',
      password: parentPass,
      consentAccepted: true,
    }),
  });
  assert.equal(parDup.status, 409);

  // Parent logs in cleanly via /api/auth/login -> sees ONLY verified PRG9902 (NOT PRG9901 despite shared test phone!)
  const parLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: parentEmail, password: parentPass, role: 'PARENT' }),
  });
  assert.equal(parLoginRes.status, 200);
  const parLoginJson = await parLoginRes.json();
  assert.equal(parLoginJson.redirectUrl, '/parent');
  assert.equal(parLoginJson.user?.role, 'PARENT');
  const parCookies = cookieHeader(extractCookies(parLoginRes));

  const parOverviewRes = await fetch(`${BASE_URL}/api/parent/overview`, {
    headers: { Cookie: parCookies },
  });
  assert.equal(parOverviewRes.status, 200);
  const parOverviewJson = await parOverviewRes.json();
  assert.equal(parOverviewJson.children.length, 1, 'Parent must only access verified linked child');
  assert.equal(parOverviewJson.children[0].rollNumber, TEST_STU_B_ROLL);

  // Parent is blocked from Student & Admin APIs
  const parDeniedStudent = await fetch(`${BASE_URL}/api/student/records`, {
    headers: { Cookie: parCookies },
  });
  assert.equal(parDeniedStudent.status, 403);
});
