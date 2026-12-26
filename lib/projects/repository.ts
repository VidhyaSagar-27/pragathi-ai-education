import crypto from 'node:crypto';
import { getDb, getSqlClient, runSqlTransaction, type SqlStatementSpec } from '@/lib/db';
import type { User } from '@/lib/db/types';
import {
  canonicalizeSchoolName,
  DEFAULT_ACADEMIC_YEAR,
  DEFAULT_SCHOOL_NAME,
  normalizeAcademicYear,
  normalizeSchoolKey,
  toProjectStudentSummary,
  toProjectTeacherSummary,
} from './school';
import type {
  InnovationProjectBundle,
  ProjectFeedbackEntry,
  ProjectFeedbackType,
  ProjectGalleryEntry,
  ProjectGalleryMediaType,
  ProjectProgressStatus,
  ProjectStudentSummary,
  ProjectTeacherSummary,
  StudentEarnedSkill,
  StudentPortalProjectResponse,
} from './types';
import type { ValidatedGalleryUpload } from './validation';

function genId(prefix: string): string {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
}

export async function hasProjectsInnovationSchema(): Promise<boolean> {
  try {
    const sql = getSqlClient();
    const rows = await sql`
      SELECT
        to_regclass('public.innovation_projects') IS NOT NULL AS projects_ok,
        to_regclass('public.project_teams') IS NOT NULL AS teams_ok,
        to_regclass('public.project_team_members') IS NOT NULL AS members_ok,
        to_regclass('public.project_teacher_assignments') IS NOT NULL AS teachers_ok,
        to_regclass('public.project_gallery_items') IS NOT NULL AS gallery_ok,
        to_regclass('public.project_media') IS NOT NULL AS media_ok,
        to_regclass('public.project_feedback') IS NOT NULL AS feedback_ok,
        to_regclass('public.student_project_skills') IS NOT NULL AS skills_ok
    `;
    const r = rows?.[0];
    return Boolean(
      r?.projects_ok &&
        r?.teams_ok &&
        r?.members_ok &&
        r?.teachers_ok &&
        r?.gallery_ok &&
        r?.media_ok &&
        r?.feedback_ok &&
        r?.skills_ok
    );
  } catch {
    return false;
  }
}

async function allocateSequentialCode(kind: 'PROJECT' | 'TEAM'): Promise<string> {
  const sql = getSqlClient();
  const seqName = kind === 'PROJECT' ? 'innovation_project_code' : 'innovation_team_code';
  const prefix = kind === 'PROJECT' ? 'PRG-P' : 'PRG-T';

  for (let attempt = 0; attempt < 25; attempt++) {
    const seqRows = await sql`
      INSERT INTO app_sequences (name, last_value)
      VALUES (${seqName}, 1)
      ON CONFLICT (name) DO UPDATE
      SET last_value = app_sequences.last_value + 1
      RETURNING last_value
    `;
    const num = Number(seqRows?.[0]?.last_value || 1);
    const candidate = `${prefix}${String(num).padStart(3, '0')}`;
    const existing =
      kind === 'PROJECT'
        ? await sql`SELECT 1 FROM innovation_projects WHERE project_code = ${candidate} LIMIT 1`
        : await sql`SELECT 1 FROM project_teams WHERE team_code = ${candidate} LIMIT 1`;
    if (!existing || existing.length === 0) {
      return candidate;
    }
  }
  return `${prefix}${Date.now().toString().slice(-4)}`;
}

export function getTeacherAssignedSchoolKeys(teacher: User): Set<string> {
  const keys = new Set<string>();
  const schools = teacher.instructorDetails?.assignedSchools || [];
  for (const s of schools) {
    const k = normalizeSchoolKey(s);
    if (k) keys.add(k);
  }
  return keys;
}

export function canActorManageSchool(actor: User, schoolKey: string): boolean {
  if (actor.role === 'ADMIN') return true;
  if (actor.role !== 'INSTRUCTOR') return false;
  const allowed = getTeacherAssignedSchoolKeys(actor);
  return allowed.has(schoolKey);
}

export function canActorManageProject(
  actor: User,
  project: { schoolKey: string; assignedTeacherIds: string[] }
): boolean {
  if (actor.role === 'ADMIN') return true;
  if (actor.role !== 'INSTRUCTOR') return false;
  if (project.assignedTeacherIds.includes(actor.id)) return true;
  return getTeacherAssignedSchoolKeys(actor).has(project.schoolKey);
}

function buildStudentUserMap(users: User[]): Map<string, User> {
  const map = new Map<string, User>();
  for (const u of users) {
    if (u.role === 'STUDENT') map.set(u.id, u);
  }
  return map;
}

function buildTeacherUserMap(users: User[]): Map<string, User> {
  const map = new Map<string, User>();
  for (const u of users) {
    if (u.role === 'INSTRUCTOR' || u.role === 'ADMIN') map.set(u.id, u);
  }
  return map;
}

function mapGalleryRow(r: any): ProjectGalleryEntry {
  return {
    id: r.id,
    projectId: r.project_id,
    mediaType: r.media_type as ProjectGalleryMediaType,
    title: r.title,
    caption: r.caption || '',
    mediaId: r.media_id || undefined,
    mediaUrl: r.media_id
      ? `/api/projects-innovation/media?id=${encodeURIComponent(r.media_id)}`
      : r.external_url || '',
    mimeType: r.mime_type || '',
    fileSize: Number(r.file_size || 0),
    isApprovedForTeam: Boolean(r.is_approved_for_team),
    isPublic: Boolean(r.is_public),
    uploadedBy: r.uploaded_by || '',
    uploadedByName: r.uploaded_by_name || '',
    createdAt: r.created_at,
  };
}

function mapFeedbackRow(r: any): ProjectFeedbackEntry {
  return {
    id: r.id,
    projectId: r.project_id,
    feedbackType: r.feedback_type as ProjectFeedbackType,
    comment: r.comment,
    authorId: r.author_id || '',
    authorName: r.author_name || '',
    authorRole: r.author_role || '',
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapSkillRow(r: any, studentMap: Map<string, User>): StudentEarnedSkill {
  const stu = studentMap.get(r.student_id);
  return {
    id: r.id,
    studentId: r.student_id,
    studentName: stu?.name || '',
    studentRollNumber:
      stu?.rollNumber || stu?.studentDetails?.rollNumber || stu?.studentDetails?.studentId || '',
    projectId: r.project_id,
    skillName: r.skill_name,
    notes: r.notes || '',
    awardedBy: r.awarded_by || '',
    awardedByName: r.awarded_by_name || '',
    awardedAt: r.awarded_at,
  };
}

export async function listProjectsForActor(
  actor: User,
  filters?: { school?: string; academicYear?: string }
): Promise<{
  schemaReady: boolean;
  projects: InnovationProjectBundle[];
  eligibleStudents: ProjectStudentSummary[];
  teachers: ProjectTeacherSummary[];
  authorizedSchools: string[];
  availableSchools: string[];
  academicYears: string[];
}> {
  const db = await getDb();
  const users = db.users || [];
  const allStudents = users.filter((u) => u.role === 'STUDENT' && u.status === 'ACTIVE');
  const allInstructors = users.filter((u) => u.role === 'INSTRUCTOR' && u.status === 'ACTIVE');
  const studentMap = buildStudentUserMap(users);
  const teacherMap = buildTeacherUserMap(users);

  const schemaReady = await hasProjectsInnovationSchema();
  const allSchoolNamesSet = new Set<string>([DEFAULT_SCHOOL_NAME]);
  for (const s of allStudents) {
    allSchoolNamesSet.add(canonicalizeSchoolName(s.studentDetails?.schoolName));
  }

  if (!schemaReady) {
    const teacherKeys = actor.role === 'ADMIN' ? null : getTeacherAssignedSchoolKeys(actor);
    const eligible = allStudents
      .filter((s) => {
        if (!teacherKeys) return true;
        return teacherKeys.has(normalizeSchoolKey(s.studentDetails?.schoolName) || '');
      })
      .map((s) => toProjectStudentSummary(s));

    return {
      schemaReady: false,
      projects: [],
      eligibleStudents: eligible,
      teachers: actor.role === 'ADMIN' ? allInstructors.map(toProjectTeacherSummary) : [],
      authorizedSchools:
        actor.role === 'ADMIN'
          ? Array.from(allSchoolNamesSet)
          : allInstructors.find((t) => t.id === actor.id)?.instructorDetails?.assignedSchools || [],
      availableSchools: Array.from(allSchoolNamesSet),
      academicYears: [DEFAULT_ACADEMIC_YEAR],
    };
  }

  const sql = getSqlClient();
  const [projectRows, teamRows, memberRows, assignRows, galleryRows, feedbackRows, skillRows] =
    await Promise.all([
      sql`SELECT * FROM innovation_projects ORDER BY project_code ASC, created_at ASC`,
      sql`SELECT * FROM project_teams ORDER BY team_code ASC, created_at ASC`,
      sql`SELECT * FROM project_team_members ORDER BY joined_at ASC`,
      sql`SELECT * FROM project_teacher_assignments ORDER BY assigned_at ASC`,
      sql`SELECT * FROM project_gallery_items ORDER BY created_at DESC`,
      sql`SELECT * FROM project_feedback ORDER BY created_at DESC`,
      sql`SELECT * FROM student_project_skills ORDER BY awarded_at DESC`,
    ]);

  const teamByProject = new Map<string, any>();
  for (const t of teamRows || []) {
    allSchoolNamesSet.add(canonicalizeSchoolName(t.school_name));
    teamByProject.set(t.project_id, t);
  }

  const membersByTeam = new Map<string, any[]>();
  for (const m of memberRows || []) {
    if (!membersByTeam.has(m.team_id)) membersByTeam.set(m.team_id, []);
    membersByTeam.get(m.team_id)!.push(m);
  }

  const teachersByProject = new Map<string, any[]>();
  for (const a of assignRows || []) {
    if (!teachersByProject.has(a.project_id)) teachersByProject.set(a.project_id, []);
    teachersByProject.get(a.project_id)!.push(a);
  }

  const galleryByProject = new Map<string, ProjectGalleryEntry[]>();
  for (const g of galleryRows || []) {
    if (!galleryByProject.has(g.project_id)) galleryByProject.set(g.project_id, []);
    galleryByProject.get(g.project_id)!.push(mapGalleryRow(g));
  }

  const feedbackByProject = new Map<string, ProjectFeedbackEntry[]>();
  for (const f of feedbackRows || []) {
    if (!feedbackByProject.has(f.project_id)) feedbackByProject.set(f.project_id, []);
    feedbackByProject.get(f.project_id)!.push(mapFeedbackRow(f));
  }

  const skillsByProject = new Map<string, StudentEarnedSkill[]>();
  for (const s of skillRows || []) {
    if (!skillsByProject.has(s.project_id)) skillsByProject.set(s.project_id, []);
    skillsByProject.get(s.project_id)!.push(mapSkillRow(s, studentMap));
  }

  const yearsSet = new Set<string>([DEFAULT_ACADEMIC_YEAR]);
  const filterSchoolKey = filters?.school ? normalizeSchoolKey(filters.school) : '';
  const filterYear = filters?.academicYear ? normalizeAcademicYear(filters.academicYear) : '';

  const visibleSchoolKeysForTeacher = getTeacherAssignedSchoolKeys(actor);
  const bundles: InnovationProjectBundle[] = [];

  for (const p of projectRows || []) {
    yearsSet.add(p.academic_year);
    const team = teamByProject.get(p.id);
    const assignList = teachersByProject.get(p.id) || [];
    const assignedTeacherIds = assignList.map((a: any) => a.teacher_id);

    if (!canActorManageProject(actor, { schoolKey: p.school_key, assignedTeacherIds })) {
      continue;
    }

    if (actor.role === 'INSTRUCTOR') {
      visibleSchoolKeysForTeacher.add(p.school_key);
    }

    if (filterSchoolKey && p.school_key !== filterSchoolKey) continue;
    if (filterYear && normalizeAcademicYear(p.academic_year) !== filterYear) continue;

    const teamMembersRaw = team ? membersByTeam.get(team.id) || [] : [];
    const leaderId = team?.leader_student_id || null;
    const members: ProjectStudentSummary[] = [];
    for (const mr of teamMembersRaw) {
      const stu = studentMap.get(mr.student_id);
      if (stu) {
        members.push(
          toProjectStudentSummary(stu, {
            joinedAt: mr.joined_at,
            isLeader: leaderId === stu.id,
          })
        );
      }
    }

    const assignedTeachers = assignList.map((a: any) => {
      const tUser = teacherMap.get(a.teacher_id);
      return {
        id: a.teacher_id,
        name: tUser?.name || 'Faculty Mentor',
        designation: tUser?.instructorDetails?.designation || 'Faculty Mentor',
        assignedAt: a.assigned_at,
      };
    });

    bundles.push({
      id: p.id,
      projectCode: p.project_code,
      teamId: team?.id || '',
      teamCode: team?.team_code || '',
      teamName: team?.team_name || '',
      schoolName: p.school_name,
      schoolKey: p.school_key,
      academicYear: p.academic_year,
      title: p.title,
      overview: p.overview || '',
      problemStatement: p.problem_statement || '',
      proposedSolution: p.proposed_solution || '',
      objectives: p.objectives || '',
      expectedOutcome: p.expected_outcome || '',
      status: (p.status || 'NOT_STARTED') as ProjectProgressStatus,
      isPublic: Boolean(p.is_public),
      leaderStudentId: leaderId,
      members,
      assignedTeachers,
      gallery: galleryByProject.get(p.id) || [],
      feedback: feedbackByProject.get(p.id) || [],
      skills: skillsByProject.get(p.id) || [],
      createdBy: p.created_by || '',
      createdAt: p.created_at,
      updatedAt: p.updated_at,
    });
  }

  const eligibleStudents = allStudents
    .filter((s) => {
      const stuSchoolKey = normalizeSchoolKey(s.studentDetails?.schoolName);
      if (actor.role === 'INSTRUCTOR' && !visibleSchoolKeysForTeacher.has(stuSchoolKey)) {
        return false;
      }
      if (filterSchoolKey && stuSchoolKey !== filterSchoolKey) {
        return false;
      }
      return true;
    })
    .sort((a, b) => (a.rollNumber || '').localeCompare(b.rollNumber || ''))
    .map((s) => toProjectStudentSummary(s));

  const authorizedSchools =
    actor.role === 'ADMIN'
      ? Array.from(allSchoolNamesSet)
      : Array.from(allSchoolNamesSet).filter((name) =>
          visibleSchoolKeysForTeacher.has(normalizeSchoolKey(name))
        );

  return {
    schemaReady: true,
    projects: bundles,
    eligibleStudents,
    teachers: actor.role === 'ADMIN' ? allInstructors.map(toProjectTeacherSummary) : [],
    authorizedSchools,
    availableSchools: Array.from(allSchoolNamesSet),
    academicYears: Array.from(yearsSet).sort(),
  };
}

export async function getProjectBundleById(
  actor: User,
  projectId: string
): Promise<{ bundle: InnovationProjectBundle | null; forbidden: boolean }> {
  const result = await listProjectsForActor(actor);
  const found = result.projects.find((p) => p.id === projectId);
  if (found) return { bundle: found, forbidden: false };

  const sql = getSqlClient();
  const existsRows = await sql`SELECT id FROM innovation_projects WHERE id = ${projectId} LIMIT 1`;
  if (existsRows && existsRows.length > 0) {
    return { bundle: null, forbidden: true };
  }
  return { bundle: null, forbidden: false };
}

export async function createProjectAndTeam(
  actor: User,
  input: {
    projectCode?: string | null;
    teamCode?: string | null;
    teamName?: string;
    schoolName?: string;
    academicYear?: string;
    title: string;
    overview?: string;
    problemStatement?: string;
    proposedSolution?: string;
    objectives?: string;
    expectedOutcome?: string;
    status?: ProjectProgressStatus;
    memberIds: string[];
    leaderStudentId?: string | null;
    assignedTeacherIds?: string[];
  }
): Promise<{ projectId: string; projectCode: string; teamId: string; teamCode: string }> {
  const db = await getDb();
  const users = db.users || [];
  const studentMap = buildStudentUserMap(users);

  const schoolName = canonicalizeSchoolName(input.schoolName);
  const schoolKey = normalizeSchoolKey(schoolName);
  const academicYear = normalizeAcademicYear(input.academicYear);

  if (!canActorManageSchool(actor, schoolKey)) {
    throw new Error('FORBIDDEN_SCHOOL: You are not authorized to manage projects for this school.');
  }

  const uniqueMemberIds = Array.from(new Set(input.memberIds || [])).filter(Boolean);
  for (const sid of uniqueMemberIds) {
    if (!studentMap.has(sid)) {
      throw new Error(`INVALID_STUDENT: Student account ${sid} was not found.`);
    }
  }

  const leaderId = input.leaderStudentId || null;
  if (leaderId && !uniqueMemberIds.includes(leaderId)) {
    throw new Error('INVALID_LEADER: Team leader must be selected from assigned team members.');
  }

  const projectCode = input.projectCode || (await allocateSequentialCode('PROJECT'));
  const teamCode = input.teamCode || (await allocateSequentialCode('TEAM'));
  const projectId = genId('prj');
  const teamId = genId('team');
  const now = new Date().toISOString();

  const teacherIds =
    actor.role === 'ADMIN'
      ? Array.from(new Set(input.assignedTeacherIds || [])).filter(Boolean)
      : [actor.id];

  const statements: SqlStatementSpec[] = [
    {
      text: `
        INSERT INTO innovation_projects (
          id, project_code, school_name, school_key, academic_year,
          title, overview, problem_statement, proposed_solution, objectives, expected_outcome,
          status, is_public, created_by, created_at, updated_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,FALSE,$13,$14,$15)
      `,
      params: [
        projectId,
        projectCode,
        schoolName,
        schoolKey,
        academicYear,
        input.title,
        input.overview || '',
        input.problemStatement || '',
        input.proposedSolution || '',
        input.objectives || '',
        input.expectedOutcome || '',
        input.status || 'NOT_STARTED',
        actor.id,
        now,
        now,
      ],
    },
    {
      text: `
        INSERT INTO project_teams (
          id, team_code, team_name, project_id, school_name, school_key, academic_year,
          leader_student_id, created_by, created_at, updated_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
      `,
      params: [
        teamId,
        teamCode,
        input.teamName || teamCode,
        projectId,
        schoolName,
        schoolKey,
        academicYear,
        leaderId,
        actor.id,
        now,
        now,
      ],
    },
  ];

  // Cleanly reassign students if they were previously in another team for the same school & academic year
  for (const sid of uniqueMemberIds) {
    statements.push({
      text: `
        UPDATE project_teams
        SET leader_student_id = NULL, updated_at = $1
        WHERE leader_student_id = $2 AND school_key = $3 AND academic_year = $4
      `,
      params: [now, sid, schoolKey, academicYear],
    });
    statements.push({
      text: `
        DELETE FROM project_team_members
        WHERE student_id = $1 AND school_key = $2 AND academic_year = $3
      `,
      params: [sid, schoolKey, academicYear],
    });
    statements.push({
      text: `
        INSERT INTO project_team_members (id, team_id, student_id, school_key, academic_year, joined_at)
        VALUES ($1, $2, $3, $4, $5, $6)
      `,
      params: [genId('ptm'), teamId, sid, schoolKey, academicYear, now],
    });
  }

  for (const tid of teacherIds) {
    statements.push({
      text: `
        INSERT INTO project_teacher_assignments (id, project_id, teacher_id, assigned_by, assigned_at)
        VALUES ($1, $2, $3, $4, $5)
        ON CONFLICT (project_id, teacher_id) DO NOTHING
      `,
      params: [genId('pta'), projectId, tid, actor.id, now],
    });
  }

  await runSqlTransaction(statements);
  return { projectId, projectCode, teamId, teamCode };
}

export async function updateProjectAndTeam(
  actor: User,
  projectId: string,
  input: {
    title?: string;
    teamName?: string;
    overview?: string;
    problemStatement?: string;
    proposedSolution?: string;
    objectives?: string;
    expectedOutcome?: string;
    status?: ProjectProgressStatus;
    memberIds?: string[];
    leaderStudentId?: string | null;
    assignedTeacherIds?: string[];
  }
): Promise<{ updated: boolean }> {
  const { bundle, forbidden } = await getProjectBundleById(actor, projectId);
  if (forbidden) {
    throw new Error('FORBIDDEN_PROJECT: You do not have permission to edit this project.');
  }
  if (!bundle) {
    throw new Error('NOT_FOUND: Project not found.');
  }

  const now = new Date().toISOString();
  const statements: SqlStatementSpec[] = [];

  statements.push({
    text: `
      UPDATE innovation_projects
      SET
        title = $1,
        overview = $2,
        problem_statement = $3,
        proposed_solution = $4,
        objectives = $5,
        expected_outcome = $6,
        status = $7,
        updated_at = $8
      WHERE id = $9
    `,
    params: [
      input.title !== undefined ? input.title : bundle.title,
      input.overview !== undefined ? input.overview : bundle.overview,
      input.problemStatement !== undefined ? input.problemStatement : bundle.problemStatement,
      input.proposedSolution !== undefined ? input.proposedSolution : bundle.proposedSolution,
      input.objectives !== undefined ? input.objectives : bundle.objectives,
      input.expectedOutcome !== undefined ? input.expectedOutcome : bundle.expectedOutcome,
      input.status !== undefined ? input.status : bundle.status,
      now,
      projectId,
    ],
  });

  const db = await getDb();
  const studentMap = buildStudentUserMap(db.users || []);

  const targetMemberIds =
    input.memberIds !== undefined
      ? Array.from(new Set(input.memberIds)).filter(Boolean)
      : bundle.members.map((m) => m.id);

  if (input.memberIds !== undefined) {
    for (const sid of targetMemberIds) {
      if (!studentMap.has(sid)) {
        throw new Error(`INVALID_STUDENT: Student account ${sid} was not found.`);
      }
    }
  }

  const nextLeaderId =
    input.leaderStudentId !== undefined ? input.leaderStudentId : bundle.leaderStudentId;

  if (nextLeaderId && !targetMemberIds.includes(nextLeaderId)) {
    throw new Error('INVALID_LEADER: Team leader must belong to the current team members list.');
  }
  if (
    input.memberIds !== undefined &&
    bundle.leaderStudentId &&
    !targetMemberIds.includes(bundle.leaderStudentId) &&
    targetMemberIds.length > 0 &&
    !nextLeaderId
  ) {
    throw new Error(
      'INVALID_LEADER: Select a new team leader from the remaining members when removing the current team leader.'
    );
  }

  statements.push({
    text: `
      UPDATE project_teams
      SET team_name = $1, leader_student_id = $2, updated_at = $3
      WHERE id = $4
    `,
    params: [
      input.teamName !== undefined ? input.teamName : bundle.teamName,
      nextLeaderId || null,
      now,
      bundle.teamId,
    ],
  });

  if (input.memberIds !== undefined) {
    statements.push({
      text: `DELETE FROM project_team_members WHERE team_id = $1`,
      params: [bundle.teamId],
    });
    for (const sid of targetMemberIds) {
      statements.push({
        text: `
          UPDATE project_teams
          SET leader_student_id = NULL, updated_at = $1
          WHERE leader_student_id = $2 AND school_key = $3 AND academic_year = $4 AND id <> $5
        `,
        params: [now, sid, bundle.schoolKey, bundle.academicYear, bundle.teamId],
      });
      statements.push({
        text: `
          DELETE FROM project_team_members
          WHERE student_id = $1 AND school_key = $2 AND academic_year = $3
        `,
        params: [sid, bundle.schoolKey, bundle.academicYear],
      });
      statements.push({
        text: `
          INSERT INTO project_team_members (id, team_id, student_id, school_key, academic_year, joined_at)
          VALUES ($1, $2, $3, $4, $5, $6)
        `,
        params: [genId('ptm'), bundle.teamId, sid, bundle.schoolKey, bundle.academicYear, now],
      });
    }
  }

  if (input.assignedTeacherIds !== undefined) {
    if (actor.role !== 'ADMIN') {
      throw new Error('FORBIDDEN_TEACHER_ASSIGNMENT: Only administrators can assign teachers to projects.');
    }
    const teacherMap = buildTeacherUserMap(db.users || []);
    const validTeachers = Array.from(new Set(input.assignedTeacherIds)).filter((tid) =>
      teacherMap.has(tid)
    );
    statements.push({
      text: `DELETE FROM project_teacher_assignments WHERE project_id = $1`,
      params: [projectId],
    });
    for (const tid of validTeachers) {
      statements.push({
        text: `
          INSERT INTO project_teacher_assignments (id, project_id, teacher_id, assigned_by, assigned_at)
          VALUES ($1, $2, $3, $4, $5)
        `,
        params: [genId('pta'), projectId, tid, actor.id, now],
      });
    }
  }

  await runSqlTransaction(statements);
  return { updated: true };
}

export async function deleteProjectAndTeam(actor: User, projectId: string): Promise<boolean> {
  if (actor.role !== 'ADMIN') {
    throw new Error('FORBIDDEN_DELETE: Only administrators can delete projects.');
  }
  const sql = getSqlClient();
  const rows = await sql`DELETE FROM innovation_projects WHERE id = ${projectId} RETURNING id`;
  return Boolean(rows && rows.length > 0);
}

/**
 * Dynamically adds one or more existing ACTIVE students to an existing team
 * without duplicating student accounts or overwriting existing team members.
 */
export async function addTeamMembers(
  actor: User,
  projectId: string,
  input: { studentIds: string[]; allowTransfer?: boolean }
): Promise<{ addedStudentIds: string[]; project: InnovationProjectBundle }> {
  const { bundle, forbidden } = await getProjectBundleById(actor, projectId);
  if (forbidden) {
    throw new Error('FORBIDDEN_PROJECT: You do not have permission to manage this team.');
  }
  if (!bundle) {
    throw new Error('NOT_FOUND: Team project not found.');
  }

  const requestedIds = Array.from(new Set(input.studentIds || [])).filter(Boolean);
  if (requestedIds.length === 0) {
    throw new Error('INVALID_STUDENT: Select at least one student to add.');
  }

  const db = await getDb();
  const studentMap = buildStudentUserMap(db.users || []);
  const currentMemberIds = new Set(bundle.members.map((m) => m.id));

  for (const sid of requestedIds) {
    const stu = studentMap.get(sid);
    if (!stu || stu.status !== 'ACTIVE') {
      throw new Error(`INVALID_STUDENT: Active student account ${sid} was not found.`);
    }
    if (currentMemberIds.has(sid)) {
      throw new Error(
        `DUPLICATE_MEMBER: ${stu.name} (${stu.rollNumber || sid}) is already a member of ${bundle.teamCode}.`
      );
    }
  }

  const sql = getSqlClient();
  const otherRows = await sql`
    SELECT ptm.student_id, pt.team_code, pt.id AS team_id
    FROM project_team_members ptm
    JOIN project_teams pt ON pt.id = ptm.team_id
    WHERE ptm.school_key = ${bundle.schoolKey}
      AND ptm.academic_year = ${bundle.academicYear}
      AND ptm.team_id <> ${bundle.teamId}
  `;
  const otherTeamByStudent = new Map<string, { teamCode: string; teamId: string }>();
  for (const row of otherRows || []) {
    otherTeamByStudent.set(row.student_id, { teamCode: row.team_code, teamId: row.team_id });
  }

  const now = new Date().toISOString();
  const statements: SqlStatementSpec[] = [];

  for (const sid of requestedIds) {
    const stu = studentMap.get(sid)!;
    const otherTeam = otherTeamByStudent.get(sid);
    if (otherTeam && !input.allowTransfer) {
      throw new Error(
        `DUPLICATE_MEMBER: ${stu.name} is already assigned to team ${otherTeam.teamCode} for ${bundle.academicYear}.`
      );
    }
    if (otherTeam && input.allowTransfer) {
      statements.push({
        text: `
          UPDATE project_teams
          SET leader_student_id = NULL, updated_at = $1
          WHERE id = $2 AND leader_student_id = $3
        `,
        params: [now, otherTeam.teamId, sid],
      });
      statements.push({
        text: `
          DELETE FROM project_team_members
          WHERE student_id = $1 AND school_key = $2 AND academic_year = $3
        `,
        params: [sid, bundle.schoolKey, bundle.academicYear],
      });
    }
    statements.push({
      text: `
        INSERT INTO project_team_members (id, team_id, student_id, school_key, academic_year, joined_at)
        VALUES ($1, $2, $3, $4, $5, $6)
      `,
      params: [genId('ptm'), bundle.teamId, sid, bundle.schoolKey, bundle.academicYear, now],
    });
  }

  statements.push({
    text: `UPDATE project_teams SET updated_at = $1 WHERE id = $2`,
    params: [now, bundle.teamId],
  });

  await runSqlTransaction(statements);
  const refreshed = await getProjectBundleById(actor, projectId);
  return { addedStudentIds: requestedIds, project: refreshed.bundle! };
}

/**
 * Removes a student strictly from project_team_members without deleting their account,
 * historical feedback, or earned skills. Requires selecting a replacement leader when
 * removing the current leader while other members remain.
 */
export async function removeTeamMember(
  actor: User,
  projectId: string,
  input: { studentId: string; newLeaderStudentId?: string | null }
): Promise<{
  removedStudentId: string;
  newLeaderStudentId: string | null;
  project: InnovationProjectBundle;
}> {
  const { bundle, forbidden } = await getProjectBundleById(actor, projectId);
  if (forbidden) {
    throw new Error('FORBIDDEN_PROJECT: You do not have permission to manage this team.');
  }
  if (!bundle) {
    throw new Error('NOT_FOUND: Team project not found.');
  }

  const isMember = bundle.members.some((m) => m.id === input.studentId);
  if (!isMember) {
    throw new Error('NOT_FOUND_MEMBER: Student is not a member of this team.');
  }

  const remaining = bundle.members.filter((m) => m.id !== input.studentId);
  const isRemovingLeader = bundle.leaderStudentId === input.studentId;

  let nextLeaderId: string | null = bundle.leaderStudentId;
  if (isRemovingLeader) {
    if (remaining.length > 0) {
      const candidate = input.newLeaderStudentId || '';
      if (!candidate || !remaining.some((m) => m.id === candidate)) {
        throw new Error(
          'INVALID_LEADER: Assign a new team leader from the remaining team members before removing the current leader.'
        );
      }
      nextLeaderId = candidate;
    } else {
      nextLeaderId = null;
    }
  }

  const now = new Date().toISOString();
  const statements: SqlStatementSpec[] = [
    {
      text: `DELETE FROM project_team_members WHERE team_id = $1 AND student_id = $2`,
      params: [bundle.teamId, input.studentId],
    },
    {
      text: `UPDATE project_teams SET leader_student_id = $1, updated_at = $2 WHERE id = $3`,
      params: [nextLeaderId, now, bundle.teamId],
    },
  ];

  await runSqlTransaction(statements);
  const refreshed = await getProjectBundleById(actor, projectId);
  return {
    removedStudentId: input.studentId,
    newLeaderStudentId: nextLeaderId,
    project: refreshed.bundle!,
  };
}

/**
 * Changes the designated team leader to another existing member of that same team.
 */
export async function changeTeamLeader(
  actor: User,
  projectId: string,
  leaderStudentId: string
): Promise<{ previousLeaderId: string | null; leaderStudentId: string; project: InnovationProjectBundle }> {
  const { bundle, forbidden } = await getProjectBundleById(actor, projectId);
  if (forbidden) {
    throw new Error('FORBIDDEN_PROJECT: You do not have permission to change the team leader.');
  }
  if (!bundle) {
    throw new Error('NOT_FOUND: Team project not found.');
  }

  if (!bundle.members.some((m) => m.id === leaderStudentId)) {
    throw new Error('INVALID_LEADER: Only an existing team member can be assigned as team leader.');
  }

  const now = new Date().toISOString();
  const sql = getSqlClient();
  await sql`
    UPDATE project_teams
    SET leader_student_id = ${leaderStudentId}, updated_at = ${now}
    WHERE id = ${bundle.teamId}
  `;

  const refreshed = await getProjectBundleById(actor, projectId);
  return {
    previousLeaderId: bundle.leaderStudentId,
    leaderStudentId,
    project: refreshed.bundle!,
  };
}

export async function addGalleryItem(
  actor: User,
  projectId: string,
  validated: ValidatedGalleryUpload,
  isApprovedForTeam = true
): Promise<ProjectGalleryEntry> {
  const { bundle, forbidden } = await getProjectBundleById(actor, projectId);
  if (forbidden) throw new Error('FORBIDDEN_PROJECT: Unauthorized project access.');
  if (!bundle) throw new Error('NOT_FOUND: Project not found.');

  const now = new Date().toISOString();
  const itemId = genId('pgl');
  const mediaId = validated.dataUrl ? genId('pmd') : null;
  const statements: SqlStatementSpec[] = [];

  if (mediaId && validated.dataUrl) {
    statements.push({
      text: `
        INSERT INTO project_media (id, project_id, data_url, mime_type, byte_size, uploaded_by, created_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `,
      params: [
        mediaId,
        projectId,
        validated.dataUrl,
        validated.mimeType,
        validated.byteSize,
        actor.id,
        now,
      ],
    });
  }

  statements.push({
    text: `
      INSERT INTO project_gallery_items (
        id, project_id, media_type, title, caption, media_id, external_url,
        mime_type, file_size, is_approved_for_team, is_public, uploaded_by, uploaded_by_name, created_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,FALSE,$11,$12,$13)
    `,
    params: [
      itemId,
      projectId,
      validated.mediaType,
      validated.title,
      validated.caption,
      mediaId,
      validated.externalUrl || '',
      validated.mimeType,
      validated.byteSize,
      isApprovedForTeam,
      actor.id,
      actor.name,
      now,
    ],
  });

  await runSqlTransaction(statements);

  return {
    id: itemId,
    projectId,
    mediaType: validated.mediaType,
    title: validated.title,
    caption: validated.caption,
    mediaId: mediaId || undefined,
    mediaUrl: mediaId
      ? `/api/projects-innovation/media?id=${encodeURIComponent(mediaId)}`
      : validated.externalUrl || '',
    mimeType: validated.mimeType,
    fileSize: validated.byteSize,
    isApprovedForTeam,
    isPublic: false,
    uploadedBy: actor.id,
    uploadedByName: actor.name,
    createdAt: now,
  };
}

export async function setGalleryApproval(
  actor: User,
  itemId: string,
  isApprovedForTeam: boolean
): Promise<boolean> {
  const sql = getSqlClient();
  const rows = await sql`SELECT project_id FROM project_gallery_items WHERE id = ${itemId} LIMIT 1`;
  const row = rows?.[0];
  if (!row) return false;
  const { bundle, forbidden } = await getProjectBundleById(actor, row.project_id);
  if (forbidden || !bundle) {
    throw new Error('FORBIDDEN_PROJECT: Unauthorized gallery modification.');
  }
  await sql`UPDATE project_gallery_items SET is_approved_for_team = ${isApprovedForTeam} WHERE id = ${itemId}`;
  return true;
}

export async function removeGalleryItem(actor: User, itemId: string): Promise<boolean> {
  const sql = getSqlClient();
  const rows = await sql`SELECT id, project_id, media_id FROM project_gallery_items WHERE id = ${itemId} LIMIT 1`;
  const row = rows?.[0];
  if (!row) return false;
  const { bundle, forbidden } = await getProjectBundleById(actor, row.project_id);
  if (forbidden || !bundle) {
    throw new Error('FORBIDDEN_PROJECT: Unauthorized gallery deletion.');
  }
  const statements: SqlStatementSpec[] = [
    { text: `DELETE FROM project_gallery_items WHERE id = $1`, params: [itemId] },
  ];
  if (row.media_id) {
    statements.push({ text: `DELETE FROM project_media WHERE id = $1`, params: [row.media_id] });
  }
  await runSqlTransaction(statements);
  return true;
}

export async function addFeedbackEntry(
  actor: User,
  projectId: string,
  feedbackType: ProjectFeedbackType,
  comment: string
): Promise<ProjectFeedbackEntry> {
  const { bundle, forbidden } = await getProjectBundleById(actor, projectId);
  if (forbidden) throw new Error('FORBIDDEN_PROJECT: Unauthorized feedback action.');
  if (!bundle) throw new Error('NOT_FOUND: Project not found.');

  const sql = getSqlClient();
  const id = genId('pfb');
  const now = new Date().toISOString();
  await sql`
    INSERT INTO project_feedback (id, project_id, feedback_type, comment, author_id, author_name, author_role, created_at, updated_at)
    VALUES (${id}, ${projectId}, ${feedbackType}, ${comment}, ${actor.id}, ${actor.name}, ${actor.role}, ${now}, ${now})
  `;
  return {
    id,
    projectId,
    feedbackType,
    comment,
    authorId: actor.id,
    authorName: actor.name,
    authorRole: actor.role,
    createdAt: now,
    updatedAt: now,
  };
}

export async function removeFeedbackEntry(actor: User, feedbackId: string): Promise<boolean> {
  const sql = getSqlClient();
  const rows = await sql`SELECT project_id FROM project_feedback WHERE id = ${feedbackId} LIMIT 1`;
  const row = rows?.[0];
  if (!row) return false;
  const { bundle, forbidden } = await getProjectBundleById(actor, row.project_id);
  if (forbidden || !bundle) {
    throw new Error('FORBIDDEN_PROJECT: Unauthorized feedback deletion.');
  }
  await sql`DELETE FROM project_feedback WHERE id = ${feedbackId}`;
  return true;
}

export async function awardIndividualStudentSkill(
  actor: User,
  projectId: string,
  studentId: string,
  skillName: string,
  notes = ''
): Promise<StudentEarnedSkill> {
  const { bundle, forbidden } = await getProjectBundleById(actor, projectId);
  if (forbidden) throw new Error('FORBIDDEN_PROJECT: Unauthorized skill assignment.');
  if (!bundle) throw new Error('NOT_FOUND: Project not found.');

  const member = bundle.members.find((m) => m.id === studentId);
  if (!member) {
    throw new Error('INVALID_MEMBER: Skills can only be awarded individually to members of this team.');
  }

  const sql = getSqlClient();
  const id = genId('skl');
  const now = new Date().toISOString();
  const rows = await sql`
    INSERT INTO student_project_skills (id, student_id, project_id, skill_name, notes, awarded_by, awarded_by_name, awarded_at)
    VALUES (${id}, ${studentId}, ${projectId}, ${skillName}, ${notes}, ${actor.id}, ${actor.name}, ${now})
    ON CONFLICT (student_id, project_id, skill_name) DO UPDATE SET
      notes = EXCLUDED.notes,
      awarded_by = EXCLUDED.awarded_by,
      awarded_by_name = EXCLUDED.awarded_by_name,
      awarded_at = EXCLUDED.awarded_at
    RETURNING *
  `;
  const r = rows?.[0];
  return {
    id: r?.id || id,
    studentId,
    studentName: member.name,
    studentRollNumber: member.rollNumber,
    projectId,
    skillName,
    notes: r?.notes || notes,
    awardedBy: r?.awarded_by || actor.id,
    awardedByName: r?.awarded_by_name || actor.name,
    awardedAt: r?.awarded_at || now,
  };
}

export async function revokeIndividualStudentSkill(actor: User, skillId: string): Promise<boolean> {
  const sql = getSqlClient();
  const rows = await sql`SELECT project_id FROM student_project_skills WHERE id = ${skillId} LIMIT 1`;
  const row = rows?.[0];
  if (!row) return false;
  const { bundle, forbidden } = await getProjectBundleById(actor, row.project_id);
  if (forbidden || !bundle) {
    throw new Error('FORBIDDEN_PROJECT: Unauthorized skill revocation.');
  }
  await sql`DELETE FROM student_project_skills WHERE id = ${skillId}`;
  return true;
}

export async function getStudentPortalProject(
  studentUser: User
): Promise<StudentPortalProjectResponse> {
  const schemaReady = await hasProjectsInnovationSchema();
  const studentSummary = toProjectStudentSummary(studentUser);
  if (!schemaReady) {
    return { assigned: false, schemaReady: false, student: studentSummary };
  }

  const sql = getSqlClient();
  const membershipRows = await sql`
    SELECT ptm.team_id, pt.project_id
    FROM project_team_members ptm
    JOIN project_teams pt ON pt.id = ptm.team_id
    WHERE ptm.student_id = ${studentUser.id}
    ORDER BY pt.academic_year DESC, ptm.joined_at DESC
    LIMIT 1
  `;
  const membership = membershipRows?.[0];
  if (!membership) {
    return { assigned: false, schemaReady: true, student: studentSummary };
  }

  const [projectRows, teamRows, memberRows, assignRows, galleryRows, feedbackRows, mySkillRows] =
    await Promise.all([
      sql`SELECT * FROM innovation_projects WHERE id = ${membership.project_id} LIMIT 1`,
      sql`SELECT * FROM project_teams WHERE id = ${membership.team_id} LIMIT 1`,
      sql`SELECT * FROM project_team_members WHERE team_id = ${membership.team_id} ORDER BY joined_at ASC`,
      sql`SELECT * FROM project_teacher_assignments WHERE project_id = ${membership.project_id}`,
      sql`
        SELECT * FROM project_gallery_items
        WHERE project_id = ${membership.project_id} AND is_approved_for_team = TRUE
        ORDER BY created_at DESC
      `,
      sql`SELECT * FROM project_feedback WHERE project_id = ${membership.project_id} ORDER BY created_at DESC`,
      sql`
        SELECT * FROM student_project_skills
        WHERE project_id = ${membership.project_id} AND student_id = ${studentUser.id}
        ORDER BY awarded_at DESC
      `,
    ]);

  const p = projectRows?.[0];
  const t = teamRows?.[0];
  if (!p || !t) {
    return { assigned: false, schemaReady: true, student: studentSummary };
  }

  const db = await getDb();
  const users = db.users || [];
  const studentMap = buildStudentUserMap(users);
  const teacherMap = buildTeacherUserMap(users);

  const members: ProjectStudentSummary[] = [];
  for (const mr of memberRows || []) {
    const stu = studentMap.get(mr.student_id);
    if (stu) {
      members.push(
        toProjectStudentSummary(stu, {
          joinedAt: mr.joined_at,
          isLeader: t.leader_student_id === stu.id,
        })
      );
    }
  }
  const leader = members.find((m) => m.id === t.leader_student_id) || null;
  const assignedTeachers = (assignRows || []).map((a: any) => {
    const tUser = teacherMap.get(a.teacher_id);
    return {
      id: a.teacher_id,
      name: tUser?.name || 'Faculty Mentor',
      designation: tUser?.instructorDetails?.designation || 'Faculty Mentor',
    };
  });

  return {
    assigned: true,
    schemaReady: true,
    student: studentSummary,
    project: {
      id: p.id,
      projectCode: p.project_code,
      teamId: t.id,
      teamCode: t.team_code,
      teamName: t.team_name || t.team_code,
      schoolName: p.school_name,
      academicYear: p.academic_year,
      title: p.title,
      overview: p.overview || '',
      problemStatement: p.problem_statement || '',
      proposedSolution: p.proposed_solution || '',
      objectives: p.objectives || '',
      expectedOutcome: p.expected_outcome || '',
      status: (p.status || 'NOT_STARTED') as ProjectProgressStatus,
      leader,
      members,
      assignedTeachers,
      gallery: (galleryRows || []).map(mapGalleryRow),
      feedback: (feedbackRows || []).map(mapFeedbackRow),
      mySkills: (mySkillRows || []).map((r: any) => mapSkillRow(r, studentMap)),
    },
  };
}

export async function getAuthorizedProjectMedia(
  actor: User,
  mediaId: string
): Promise<{ ok: true; dataUrl: string; mimeType: string } | { ok: false; status: number; error: string }> {
  if (!(await hasProjectsInnovationSchema())) {
    return { ok: false, status: 404, error: 'Media not found.' };
  }
  const sql = getSqlClient();
  const rows = await sql`
    SELECT pm.id, pm.project_id, pm.data_url, pm.mime_type,
           pgi.is_approved_for_team, ip.school_key
    FROM project_media pm
    JOIN innovation_projects ip ON ip.id = pm.project_id
    LEFT JOIN project_gallery_items pgi ON pgi.media_id = pm.id
    WHERE pm.id = ${mediaId}
    LIMIT 1
  `;
  const row = rows?.[0];
  if (!row) {
    return { ok: false, status: 404, error: 'Media not found.' };
  }

  if (actor.role === 'ADMIN') {
    return { ok: true, dataUrl: row.data_url, mimeType: row.mime_type };
  }

  if (actor.role === 'INSTRUCTOR') {
    const assignRows = await sql`
      SELECT teacher_id FROM project_teacher_assignments WHERE project_id = ${row.project_id}
    `;
    const assignedIds = (assignRows || []).map((r: any) => r.teacher_id);
    if (canActorManageProject(actor, { schoolKey: row.school_key, assignedTeacherIds: assignedIds })) {
      return { ok: true, dataUrl: row.data_url, mimeType: row.mime_type };
    }
    return { ok: false, status: 403, error: 'Forbidden media access.' };
  }

  if (actor.role === 'STUDENT') {
    if (!row.is_approved_for_team) {
      return { ok: false, status: 403, error: 'Media is not approved for student viewing.' };
    }
    const memberCheck = await sql`
      SELECT 1
      FROM project_team_members ptm
      JOIN project_teams pt ON pt.id = ptm.team_id
      WHERE ptm.student_id = ${actor.id} AND pt.project_id = ${row.project_id}
      LIMIT 1
    `;
    if (memberCheck && memberCheck.length > 0) {
      return { ok: true, dataUrl: row.data_url, mimeType: row.mime_type };
    }
    return { ok: false, status: 403, error: 'You are not a member of this project team.' };
  }

  return { ok: false, status: 403, error: 'Forbidden media access.' };
}
