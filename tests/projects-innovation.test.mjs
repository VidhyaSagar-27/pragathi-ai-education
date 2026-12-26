import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';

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

function extractCookies(res) {
  const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  const map = {};
  for (const line of raw) {
    const [pair] = line.split(';');
    const eq = pair.indexOf('=');
    if (eq > 0) map[pair.slice(0, eq).trim()] = pair.slice(eq + 1).trim();
  }
  return map;
}

function cookieHeader(map) {
  return Object.entries(map)
    .filter(([, v]) => Boolean(v))
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

const ephem = (tag) => `Ephem-${tag}-${crypto.randomBytes(6).toString('hex')}!`;
const TEST_ADMIN_EMAIL = 'proj.admin.test@pragathi.local';
const TEST_ADMIN_CRED = ephem('adm');
const TEST_T1_EMAIL = 'proj.t1.test@pragathi.local';
const TEST_T1_CRED = ephem('t1');
const TEST_T2_EMAIL = 'proj.t2.test@pragathi.local';
const TEST_T2_CRED = ephem('t2');
const TEST_STU_CRED = ephem('stu');

let adminCookies = {};
let t1Cookies = {};
let t2Cookies = {};
let stu1Cookies = {}; // PRG001 (Team 1)
let stu2Cookies = {}; // PRG002 (Team 1)
let stu3Cookies = {}; // PRG006 (Team 2)
let stuUnassignedCookies = {}; // PRG078 (no team)

let realStudentIds = [];
let stu1Id = '';
let stu2Id = '';
let stu3Id = '';
let stuUnassignedId = '';
let baselineUserCount = 0;

test.before(async () => {
  // Fetch baseline student accounts from normalized users table (migrated from backup)
  const stuRows = await pgQuery(
    `SELECT id, roll_number, student_details FROM users WHERE role = 'STUDENT' AND status = 'ACTIVE' ORDER BY roll_number ASC`
  );
  assert.ok(stuRows.length >= 78, `Expected >= 78 production students in isolated DB, found ${stuRows.length}`);
  realStudentIds = stuRows.map((r) => r.id);
  stu1Id = stuRows[0].id;
  stu2Id = stuRows[1].id;
  stu3Id = stuRows[5].id;
  stuUnassignedId = stuRows[stuRows.length - 1].id;

  const now = new Date().toISOString();
  const stuHash = bcrypt.hashSync(TEST_STU_CRED, 10);

  // Temporarily set known synthetic test password hashes on ONLY the 4 isolated test-exercised student IDs (isolated WASM DB only)
  for (const sid of [stu1Id, stu2Id, stu3Id, stuUnassignedId]) {
    await pgQuery(`UPDATE users SET password_hash = $1 WHERE id = $2`, [stuHash, sid]);
  }

  // Seed test Admin + T1 (authorized on School) + T2 (initially zero school permissions)
  await pgQuery(`DELETE FROM users WHERE id IN ('usr_proj_adm', 'usr_proj_t1', 'usr_proj_t2')`);
  await pgQuery(
    `INSERT INTO users (id, name, email, password_hash, role, status, is_super_admin, session_version, created_at, updated_at)
     VALUES ($1,$2,$3,$4,'ADMIN','ACTIVE',TRUE,1,$5,$5)`,
    ['usr_proj_adm', 'Projects Admin', TEST_ADMIN_EMAIL, bcrypt.hashSync(TEST_ADMIN_CRED, 10), now]
  );
  await pgQuery(
    `INSERT INTO users (id, name, email, password_hash, role, status, session_version, instructor_details, created_at, updated_at)
     VALUES ($1,$2,$3,$4,'INSTRUCTOR','ACTIVE',1,$5::jsonb,$6,$6)`,
    [
      'usr_proj_t1',
      'Authorized Mentor T1',
      TEST_T1_EMAIL,
      bcrypt.hashSync(TEST_T1_CRED, 10),
      JSON.stringify({ designation: 'AI Mentor', assignedModules: [1, 2, 3], assignedGroups: ['All'], assignedSchools: [] }),
      now,
    ]
  );
  await pgQuery(
    `INSERT INTO users (id, name, email, password_hash, role, status, session_version, instructor_details, created_at, updated_at)
     VALUES ($1,$2,$3,$4,'INSTRUCTOR','ACTIVE',1,$5::jsonb,$6,$6)`,
    [
      'usr_proj_t2',
      'Unscoped Mentor T2',
      TEST_T2_EMAIL,
      bcrypt.hashSync(TEST_T2_CRED, 10),
      JSON.stringify({ designation: 'Visiting Mentor', assignedModules: [1], assignedGroups: ['All'], assignedSchools: [] }),
      now,
    ]
  );

  const cntRows = await pgQuery(`SELECT COUNT(*)::int AS cnt FROM users`);
  baselineUserCount = cntRows[0].cnt;

  // Wait past Next.js 3000ms memoryCache TTL warmed by /api/health
  await new Promise((r) => setTimeout(r, 3300));

  // Admin Login + MFA Enrollment
  const admLogin = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: TEST_ADMIN_EMAIL, password: TEST_ADMIN_CRED, roleTab: 'ADMIN' }),
  });
  assert.equal(admLogin.status, 200);
  adminCookies = extractCookies(admLogin);
  const enrollGet = await fetch(`${BASE_URL}/api/auth/mfa/enroll`, { headers: { Cookie: cookieHeader(adminCookies) } });
  const enrollJson = await enrollGet.json();
  const enrollPost = await fetch(`${BASE_URL}/api/auth/mfa/enroll`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(adminCookies) },
    body: JSON.stringify({ totpCode: generateTotp(enrollJson.manualSecret) }),
  });
  assert.equal(enrollPost.status, 200);
  adminCookies = extractCookies(enrollPost);

  // T1, T2, and Student logins
  const loginAs = async (identifier, password, roleTab) => {
    const res = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier, password, roleTab }),
    });
    assert.equal(res.status, 200, `Login failed for ${identifier}`);
    return extractCookies(res);
  };

  t1Cookies = await loginAs(TEST_T1_EMAIL, TEST_T1_CRED, 'INSTRUCTOR');
  t2Cookies = await loginAs(TEST_T2_EMAIL, TEST_T2_CRED, 'INSTRUCTOR');
  stu1Cookies = await loginAs(stuRows[0].roll_number, TEST_STU_CRED, 'STUDENT');
  stu2Cookies = await loginAs(stuRows[1].roll_number, TEST_STU_CRED, 'STUDENT');
  stu3Cookies = await loginAs(stuRows[5].roll_number, TEST_STU_CRED, 'STUDENT');
  stuUnassignedCookies = await loginAs(stuRows[stuRows.length - 1].roll_number, TEST_STU_CRED, 'STUDENT');
});

let team1ProjectId = '';
let team2ProjectId = '';
let team1ApprovedMediaId = '';
let team1DraftMediaId = '';

test('1. Unauthenticated & Student role RBAC enforcement on Projects & Innovation APIs', async () => {
  for (const ep of ['/api/projects-innovation', '/api/student/projects-innovation', '/api/projects-innovation/teachers']) {
    const res = await fetch(`${BASE_URL}${ep}`);
    assert.equal(res.status, 401, `Expected 401 unauthenticated for ${ep}`);
  }

  // Student blocked from manager endpoints
  const stuMgr = await fetch(`${BASE_URL}/api/projects-innovation`, {
    headers: { Cookie: cookieHeader(stu1Cookies) },
  });
  assert.equal(stuMgr.status, 403);

  const stuCreate = await fetch(`${BASE_URL}/api/projects-innovation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(stu1Cookies) },
    body: JSON.stringify({ title: 'Unauthorized Student Project', memberIds: [stu1Id] }),
  });
  assert.equal(stuCreate.status, 403);
});

test('2. Teacher without school/project permission sees 0 projects/students and cannot create projects', async () => {
  const res = await fetch(`${BASE_URL}/api/projects-innovation`, {
    headers: { Cookie: cookieHeader(t2Cookies) },
  });
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.schemaReady, true);
  assert.equal(json.projects.length, 0);
  assert.equal(json.eligibleStudents.length, 0);
  assert.equal(json.authorizedSchools.length, 0);

  const createRes = await fetch(`${BASE_URL}/api/projects-innovation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(t2Cookies) },
    body: JSON.stringify({
      title: 'Unauthorized Teacher Attempt',
      schoolName: 'Sree Ramakrishna Vidyalayam E.M. High School',
      memberIds: [stu1Id],
    }),
  });
  assert.equal(createRes.status, 403);
});

test('3. Admin grants school access to Teacher T1 and verifies school-variant normalization without duplicating students', async () => {
  const permRes = await fetch(`${BASE_URL}/api/projects-innovation/teachers`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(adminCookies) },
    body: JSON.stringify({
      teacherId: 'usr_proj_t1',
      assignedSchools: ['Sree Ramakrishna Vidyalayam E.M. High School'],
    }),
  });
  assert.equal(permRes.status, 200);

  // T1 now sees all existing Sree/Sri Rama Krishna Vidyalayam students WITHOUT PII fields
  const t1View = await fetch(`${BASE_URL}/api/projects-innovation`, {
    headers: { Cookie: cookieHeader(t1Cookies) },
  });
  assert.equal(t1View.status, 200);
  const t1Json = await t1View.json();
  assert.ok(t1Json.eligibleStudents.length >= 78, 'Expected all school-name variants matched to Sree Ramakrishna Vidyalayam');
  const sampleStu = t1Json.eligibleStudents[0];
  assert.equal(sampleStu.email, undefined);
  assert.equal(sampleStu.phone, undefined);
  assert.equal(sampleStu.passwordHash, undefined);
  assert.equal(sampleStu.faceDescriptor, undefined);
  assert.equal(sampleStu.feeRecord, undefined);
});

test('4. Create 10 school teams & projects (PRG-T001/PRG-P001 .. PRG-T010/PRG-P010), validate leader & school constraints', async () => {
  // Reject team leader not included in memberIds
  const badLeaderRes = await fetch(`${BASE_URL}/api/projects-innovation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(t1Cookies) },
    body: JSON.stringify({
      title: 'Invalid Leader Project',
      schoolName: 'Sree Ramakrishna Vidyalayam E.M. High School',
      academicYear: '2026-27',
      memberIds: [stu1Id],
      leaderStudentId: stu2Id,
    }),
  });
  assert.equal(badLeaderRes.status, 400);

  // Create 10 teams using existing students cleanly
  for (let i = 0; i < 10; i++) {
    const startIdx = i * 5;
    const teamMembers = realStudentIds.slice(startIdx, startIdx + 5);
    const leader = teamMembers[0];
    const codeNum = String(i + 1).padStart(3, '0');
    // Project 1 created by Admin assigning T1 + T2; Project 2 created by T1 (school-authorized instructor)
    const actorCookies = i === 1 ? t1Cookies : adminCookies;
    const res = await fetch(`${BASE_URL}/api/projects-innovation`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(actorCookies) },
      body: JSON.stringify({
        projectCode: `PRG-P${codeNum}`,
        teamCode: `PRG-T${codeNum}`,
        teamName: `Innovation Team ${i + 1}`,
        schoolName: 'Sree Ramakrishna Vidyalayam E.M. High School',
        academicYear: '2026-27',
        title: `Smart Innovation Prototype ${i + 1}`,
        overview: `Overview for team ${i + 1}`,
        problemStatement: `Problem statement ${i + 1}`,
        proposedSolution: `Proposed AI/IoT solution ${i + 1}`,
        objectives: `Objectives for team ${i + 1}`,
        expectedOutcome: `Working model & report ${i + 1}`,
        status: i % 3 === 0 ? 'IN_PROGRESS' : 'NOT_STARTED',
        memberIds: teamMembers,
        leaderStudentId: leader,
        assignedTeacherIds: i === 0 ? ['usr_proj_t1', 'usr_proj_t2'] : ['usr_proj_t1'],
      }),
    });
    assert.equal(res.status, 201, `Failed creating team ${i + 1}`);
    const created = await res.json();
    if (i === 0) team1ProjectId = created.projectId;
    if (i === 1) team2ProjectId = created.projectId;
  }

  // Verify T2 (assigned ONLY to project 1, zero school auth) sees ONLY project 1 and gets 403 on project 2!
  const t2ListRes = await fetch(`${BASE_URL}/api/projects-innovation`, {
    headers: { Cookie: cookieHeader(t2Cookies) },
  });
  const t2List = await t2ListRes.json();
  assert.equal(t2List.projects.length, 1);
  assert.equal(t2List.projects[0].id, team1ProjectId);

  const t2Forbidden = await fetch(`${BASE_URL}/api/projects-innovation/${team2ProjectId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(t2Cookies) },
    body: JSON.stringify({ status: 'COMPLETED' }),
  });
  assert.equal(t2Forbidden.status, 403);

  // Confirm ZERO duplicate student/user accounts were created
  const cntRows = await pgQuery(`SELECT COUNT(*)::int AS cnt FROM users`);
  assert.equal(cntRows[0].cnt, baselineUserCount);
});

test('5. Team reassignment moves student without duplicating account/project; progress & descriptions update properly', async () => {
  // Move stu3 (originally in team 2 index 5) into team 1 and promote Team 1 to COMPLETED, then back to IN_PROGRESS
  const team1Res = await fetch(`${BASE_URL}/api/projects-innovation/${team1ProjectId}`, {
    headers: { Cookie: cookieHeader(adminCookies) },
  });
  const team1Json = await team1Res.json();
  const origMembers = team1Json.project.members.map((m) => m.id);
  const updatedMembers = [...origMembers, stu3Id];

  const moveRes = await fetch(`${BASE_URL}/api/projects-innovation/${team1ProjectId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(t1Cookies) },
    body: JSON.stringify({
      status: 'COMPLETED',
      objectives: 'Updated measurable objectives',
      memberIds: updatedMembers,
      leaderStudentId: stu1Id,
    }),
  });
  assert.equal(moveRes.status, 200);

  // Verify stu3 is no longer in team 2 and now in team 1
  const team2After = await (
    await fetch(`${BASE_URL}/api/projects-innovation/${team2ProjectId}`, {
      headers: { Cookie: cookieHeader(adminCookies) },
    })
  ).json();
  assert.equal(team2After.project.members.some((m) => m.id === stu3Id), false);

  const cntRows = await pgQuery(`SELECT COUNT(*)::int AS cnt FROM users`);
  assert.equal(cntRows[0].cnt, baselineUserCount);
});

test('6. Gallery magic-byte validation, private-by-default media access, feedback & individual-only skills', async () => {
  // Reject spoofed HTML masquerading as PNG
  const spoofGallery = await fetch(`${BASE_URL}/api/projects-innovation/gallery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(t1Cookies) },
    body: JSON.stringify({
      projectId: team1ProjectId,
      mediaType: 'PROJECT_PHOTO',
      title: 'Spoofed Image',
      dataUrl: 'data:image/png;base64,' + Buffer.from('<html>alert(1)</html>').toString('base64'),
    }),
  });
  assert.equal(spoofGallery.status, 400);

  // Valid 1x1 PNG (real PNG header + chunks)
  const validPngBase64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const okPhotoRes = await fetch(`${BASE_URL}/api/projects-innovation/gallery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(t1Cookies) },
    body: JSON.stringify({
      projectId: team1ProjectId,
      mediaType: 'PROTOTYPE_PHOTO',
      title: 'Approved Prototype Photo',
      dataUrl: `data:image/png;base64,${validPngBase64}`,
      isApprovedForTeam: true,
    }),
  });
  assert.equal(okPhotoRes.status, 201);
  const okPhotoJson = await okPhotoRes.json();
  assert.equal(okPhotoJson.item.isPublic, false);
  team1ApprovedMediaId = okPhotoJson.item.mediaId;

  // Draft unapproved PDF (%PDF-1.4 header)
  const pdfBuf = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n');
  const draftDocRes = await fetch(`${BASE_URL}/api/projects-innovation/gallery`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(t1Cookies) },
    body: JSON.stringify({
      projectId: team1ProjectId,
      mediaType: 'FINAL_DOCUMENT',
      title: 'Draft Teacher Report',
      dataUrl: `data:application/pdf;base64,${pdfBuf.toString('base64')}`,
      isApprovedForTeam: false,
    }),
  });
  assert.equal(draftDocRes.status, 201);
  team1DraftMediaId = (await draftDocRes.json()).item.mediaId;

  // Add teacher feedback
  const fbRes = await fetch(`${BASE_URL}/api/projects-innovation/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(t1Cookies) },
    body: JSON.stringify({
      projectId: team1ProjectId,
      feedbackType: 'OBSERVATION',
      comment: 'Strong sensor calibration; add waterproof housing next.',
    }),
  });
  assert.equal(fbRes.status, 201);

  // Student CANNOT add feedback or award own skill
  const stuFb = await fetch(`${BASE_URL}/api/projects-innovation/feedback`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(stu1Cookies) },
    body: JSON.stringify({ projectId: team1ProjectId, feedbackType: 'GENERAL', comment: 'Self praise' }),
  });
  assert.equal(stuFb.status, 403);

  const stuSkill = await fetch(`${BASE_URL}/api/projects-innovation/skills`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(stu1Cookies) },
    body: JSON.stringify({ projectId: team1ProjectId, studentId: stu1Id, skillName: 'Creativity' }),
  });
  assert.equal(stuSkill.status, 403);

  // Reject awarding skill to student NOT in team 1
  const nonMemberSkill = await fetch(`${BASE_URL}/api/projects-innovation/skills`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(t1Cookies) },
    body: JSON.stringify({ projectId: team1ProjectId, studentId: stuUnassignedId, skillName: 'Teamwork' }),
  });
  assert.equal(nonMemberSkill.status, 400);

  // Award "Practical Innovation" INDIVIDUALLY to stu1Id ONLY (NOT stu2Id!)
  const awardRes = await fetch(`${BASE_URL}/api/projects-innovation/skills`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(t1Cookies) },
    body: JSON.stringify({
      projectId: team1ProjectId,
      studentId: stu1Id,
      skillName: 'Practical Innovation',
      notes: 'Designed hardware circuit assembly.',
    }),
  });
  assert.equal(awardRes.status, 201);
});

test('7. Student portal isolation, media privacy, individual skill privacy, and unassigned state', async () => {
  // Team 1 Member 1 sees project, approved gallery only, feedback, and OWN skill
  const s1Res = await fetch(`${BASE_URL}/api/student/projects-innovation`, {
    headers: { Cookie: cookieHeader(stu1Cookies) },
  });
  assert.equal(s1Res.status, 200);
  const s1 = await s1Res.json();
  assert.equal(s1.assigned, true);
  assert.equal(s1.project.id, team1ProjectId);
  assert.equal(s1.project.status, 'COMPLETED');
  assert.equal(s1.project.gallery.length, 1, 'Only approved item visible to student');
  assert.equal(s1.project.gallery[0].mediaId, team1ApprovedMediaId);
  assert.equal(s1.project.feedback.length, 1);
  assert.equal(s1.project.mySkills.length, 1);
  assert.equal(s1.project.mySkills[0].skillName, 'Practical Innovation');
  // No PII leaked in teammate objects
  for (const m of s1.project.members) {
    assert.equal(m.email, undefined);
    assert.equal(m.phone, undefined);
    assert.equal(m.faceDescriptor, undefined);
  }

  // Team 1 Member 2 (stu2Id) sees the same team project, but ZERO skills (not auto-awarded to team!)
  const s2Res = await fetch(`${BASE_URL}/api/student/projects-innovation`, {
    headers: { Cookie: cookieHeader(stu2Cookies) },
  });
  const s2 = await s2Res.json();
  assert.equal(s2.assigned, true);
  assert.equal(s2.project.id, team1ProjectId);
  assert.equal(s2.project.mySkills.length, 0);

  // Media authorization: stu1 can fetch approved photo (200), blocked from draft PDF (403); unassigned student blocked from BOTH (403)!
  const okMedia = await fetch(`${BASE_URL}/api/projects-innovation/media?id=${team1ApprovedMediaId}`, {
    headers: { Cookie: cookieHeader(stu1Cookies) },
  });
  assert.equal(okMedia.status, 200);
  assert.equal(okMedia.headers.get('x-content-type-options'), 'nosniff');

  const blockedDraft = await fetch(`${BASE_URL}/api/projects-innovation/media?id=${team1DraftMediaId}`, {
    headers: { Cookie: cookieHeader(stu1Cookies) },
  });
  assert.equal(blockedDraft.status, 403);

  const blockedCrossTeam = await fetch(`${BASE_URL}/api/projects-innovation/media?id=${team1ApprovedMediaId}`, {
    headers: { Cookie: cookieHeader(stuUnassignedCookies) },
  });
  assert.equal(blockedCrossTeam.status, 403);

  // Unassigned student receives clean assigned=false state
  const unRes = await fetch(`${BASE_URL}/api/student/projects-innovation`, {
    headers: { Cookie: cookieHeader(stuUnassignedCookies) },
  });
  const unJson = await unRes.json();
  assert.equal(unJson.assigned, false);
});

test('8. Dynamic Team Member Management: Add, Prevent Duplicate, Change Leader, Remove Leader, Access Revocation, Preserve History, & RBAC', async () => {
  // Unauthorized student & unscoped teacher T2 cannot add/remove members or change leader on Team 2
  const stuAddRes = await fetch(`${BASE_URL}/api/projects-innovation/${team1ProjectId}/members`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(stu1Cookies) },
    body: JSON.stringify({ studentIds: [stuUnassignedId] }),
  });
  assert.equal(stuAddRes.status, 403);

  const t2AddRes = await fetch(`${BASE_URL}/api/projects-innovation/${team2ProjectId}/members`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(t2Cookies) },
    body: JSON.stringify({ studentIds: [stuUnassignedId] }),
  });
  assert.equal(t2AddRes.status, 403);

  const t2LeaderRes = await fetch(`${BASE_URL}/api/projects-innovation/${team2ProjectId}/leader`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(t2Cookies) },
    body: JSON.stringify({ leaderStudentId: realStudentIds[6] }),
  });
  assert.equal(t2LeaderRes.status, 403);

  const stuRemoveRes = await fetch(`${BASE_URL}/api/projects-innovation/${team1ProjectId}/members`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(stu1Cookies) },
    body: JSON.stringify({ studentId: stu2Id }),
  });
  assert.equal(stuRemoveRes.status, 403);

  // Snapshot Team 3 (index 2) to verify other teams remain unaffected
  const t3Before = await pgQuery(
    `SELECT pt.id, pt.leader_student_id, COUNT(ptm.id)::int AS cnt
     FROM project_teams pt
     LEFT JOIN project_team_members ptm ON ptm.team_id = pt.id
     WHERE pt.team_code = 'PRG-T003'
     GROUP BY pt.id, pt.leader_student_id`
  );

  // 1) Add unassigned student to existing Team 1
  const addOk = await fetch(`${BASE_URL}/api/projects-innovation/${team1ProjectId}/members`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(t1Cookies) },
    body: JSON.stringify({ studentIds: [stuUnassignedId] }),
  });
  assert.equal(addOk.status, 201);
  const addOkJson = await addOk.json();
  assert.ok(addOkJson.project.members.some((m) => m.id === stuUnassignedId));

  // Unassigned student now sees Team 1 project cleanly
  const addedStuView = await (
    await fetch(`${BASE_URL}/api/student/projects-innovation`, {
      headers: { Cookie: cookieHeader(stuUnassignedCookies) },
    })
  ).json();
  assert.equal(addedStuView.assigned, true);
  assert.equal(addedStuView.project.id, team1ProjectId);

  // 3) Adding the same student again MUST be prevented (409 Conflict, 1 DB row only)
  const addDup = await fetch(`${BASE_URL}/api/projects-innovation/${team1ProjectId}/members`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(t1Cookies) },
    body: JSON.stringify({ studentIds: [stuUnassignedId] }),
  });
  assert.equal(addDup.status, 409);

  // 4) Change team leader: non-member rejected (400), existing member stu2Id accepted (200)
  const badLeaderChange = await fetch(`${BASE_URL}/api/projects-innovation/${team1ProjectId}/leader`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(t1Cookies) },
    body: JSON.stringify({ leaderStudentId: realStudentIds[12] }),
  });
  assert.equal(badLeaderChange.status, 400);

  const okLeaderChange = await fetch(`${BASE_URL}/api/projects-innovation/${team1ProjectId}/leader`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(t1Cookies) },
    body: JSON.stringify({ leaderStudentId: stu2Id }),
  });
  assert.equal(okLeaderChange.status, 200);
  const okLeaderJson = await okLeaderChange.json();
  assert.equal(okLeaderJson.leaderStudentId, stu2Id);
  assert.equal(okLeaderJson.project.leaderStudentId, stu2Id);

  // 5) Removing the CURRENT team leader (stu2Id) without selecting a valid new leader MUST be blocked (400)
  const remLeaderNoReplacement = await fetch(`${BASE_URL}/api/projects-innovation/${team1ProjectId}/members`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(t1Cookies) },
    body: JSON.stringify({ studentId: stu2Id }),
  });
  assert.equal(remLeaderNoReplacement.status, 400);

  // Removing current leader WITH valid newLeaderStudentId (stu1Id) succeeds atomically & updates leader
  const remLeaderOk = await fetch(`${BASE_URL}/api/projects-innovation/${team1ProjectId}/members`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(t1Cookies) },
    body: JSON.stringify({ studentId: stu2Id, newLeaderStudentId: stu1Id }),
  });
  assert.equal(remLeaderOk.status, 200);
  const remLeaderJson = await remLeaderOk.json();
  assert.equal(remLeaderJson.newLeaderStudentId, stu1Id);
  assert.equal(remLeaderJson.project.members.some((m) => m.id === stu2Id), false);

  // Re-add stu2Id and remove stuUnassignedId (non-leader) to test access revocation & history preservation
  const readdStu2 = await fetch(`${BASE_URL}/api/projects-innovation/${team1ProjectId}/members`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(adminCookies) },
    body: JSON.stringify({ studentIds: [stu2Id] }),
  });
  assert.equal(readdStu2.status, 201);

  const remUnassigned = await fetch(`${BASE_URL}/api/projects-innovation/${team1ProjectId}/members`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Cookie: cookieHeader(adminCookies) },
    body: JSON.stringify({ studentId: stuUnassignedId }),
  });
  assert.equal(remUnassigned.status, 200);

  // 6) Verify removed students (stuUnassignedId) immediately lose access to private project info & media
  const postRemStuView = await (
    await fetch(`${BASE_URL}/api/student/projects-innovation`, {
      headers: { Cookie: cookieHeader(stuUnassignedCookies) },
    })
  ).json();
  assert.equal(postRemStuView.assigned, false);

  const postRemMedia = await fetch(`${BASE_URL}/api/projects-innovation/media?id=${team1ApprovedMediaId}`, {
    headers: { Cookie: cookieHeader(stuUnassignedCookies) },
  });
  assert.equal(postRemMedia.status, 403);

  // Verify student accounts, historical feedback, earned skills, & Team 3 are preserved untouched
  const cntUsers = await pgQuery(`SELECT COUNT(*)::int AS cnt FROM users`);
  assert.equal(cntUsers[0].cnt, baselineUserCount);

  const fbRows = await pgQuery(`SELECT COUNT(*)::int AS cnt FROM project_feedback WHERE project_id = $1`, [team1ProjectId]);
  assert.equal(fbRows[0].cnt, 1);

  const skillRows = await pgQuery(
    `SELECT COUNT(*)::int AS cnt FROM student_project_skills WHERE student_id = $1 AND project_id = $2`,
    [stu1Id, team1ProjectId]
  );
  assert.equal(skillRows[0].cnt, 1);

  const t3After = await pgQuery(
    `SELECT pt.id, pt.leader_student_id, COUNT(ptm.id)::int AS cnt
     FROM project_teams pt
     LEFT JOIN project_team_members ptm ON ptm.team_id = pt.id
     WHERE pt.team_code = 'PRG-T003'
     GROUP BY pt.id, pt.leader_student_id`
  );
  assert.deepEqual(t3After, t3Before);
});

test('9. Public /api/projects showcase never leaks private innovation_projects, and codebase has 0 myskillwallet references', async () => {
  const pubRes = await fetch(`${BASE_URL}/api/projects`);
  assert.equal(pubRes.status, 200);
  const pubJson = await pubRes.json();
  assert.equal(pubJson.projects.some((p) => p.id === team1ProjectId), false);

  const walk = (dir) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (/\.(ts|tsx|js|mjs|sql)$/.test(ent.name)) {
        const text = fs.readFileSync(full, 'utf8').toLowerCase();
        assert.equal(text.includes('myskillwallet'), false, `Found forbidden myskillwallet ref in ${full}`);
      }
    }
  };
  walk(path.join(process.cwd(), 'app'));
  walk(path.join(process.cwd(), 'lib'));
  walk(path.join(process.cwd(), 'components'));
});
