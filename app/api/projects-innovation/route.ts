import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { recordSecurityAuditLog } from '@/lib/db';
import { createProjectAndTeam, hasProjectsInnovationSchema, listProjectsForActor } from '@/lib/projects/repository';
import {
  PREDEFINED_INNOVATION_SKILLS,
  PROJECT_STATUS_LABELS,
} from '@/lib/projects/school';
import {
  clampProjectText,
  normalizeCustomCode,
  parseProjectStatus,
} from '@/lib/projects/validation';
import { handleProjectApiError, NO_STORE_HEADERS } from '@/lib/projects/http';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN', 'INSTRUCTOR']);
  if (!auth.ok) return auth.response;

  try {
    const url = new URL(req.url);
    const school = url.searchParams.get('school') || undefined;
    const academicYear = url.searchParams.get('academicYear') || undefined;

    const data = await listProjectsForActor(auth.user, { school, academicYear });
    return NextResponse.json(
      {
        ...data,
        predefinedSkills: PREDEFINED_INNOVATION_SKILLS,
        statusLabels: PROJECT_STATUS_LABELS,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return handleProjectApiError(error, 'Failed to load Projects & Innovation records.');
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN', 'INSTRUCTOR']);
  if (!auth.ok) return auth.response;

  try {
    if (!(await hasProjectsInnovationSchema())) {
      return NextResponse.json(
        { error: 'Projects & Innovation database tables have not been migrated yet.' },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }

    const body = await req.json();
    const title = clampProjectText(body.title, 200);
    if (title.length < 3) {
      return NextResponse.json(
        { error: 'Project title must be at least 3 characters.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    let projectCode: string | null = null;
    if (body.projectCode !== undefined && String(body.projectCode).trim()) {
      projectCode = normalizeCustomCode(body.projectCode);
      if (!projectCode) {
        return NextResponse.json(
          { error: 'Project ID must contain 3-32 alphanumeric characters or hyphens (e.g., PRG-P001).' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
    }

    let teamCode: string | null = null;
    if (body.teamCode !== undefined && String(body.teamCode).trim()) {
      teamCode = normalizeCustomCode(body.teamCode);
      if (!teamCode) {
        return NextResponse.json(
          { error: 'Team ID must contain 3-32 alphanumeric characters or hyphens (e.g., PRG-T001).' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
    }

    const status = body.status !== undefined ? parseProjectStatus(body.status) : 'NOT_STARTED';
    if (!status) {
      return NextResponse.json(
        { error: 'Invalid project status. Use Not Started, In Progress, or Completed.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const memberIds: string[] = Array.isArray(body.memberIds)
      ? body.memberIds.filter((v: unknown): v is string => typeof v === 'string' && v.trim().length > 0)
      : [];
    const leaderStudentId =
      typeof body.leaderStudentId === 'string' && body.leaderStudentId.trim()
        ? body.leaderStudentId.trim()
        : null;
    const assignedTeacherIds: string[] | undefined = Array.isArray(body.assignedTeacherIds)
      ? body.assignedTeacherIds.filter((v: unknown): v is string => typeof v === 'string')
      : undefined;

    const created = await createProjectAndTeam(auth.user, {
      projectCode,
      teamCode,
      teamName: clampProjectText(body.teamName, 120),
      schoolName: clampProjectText(body.schoolName, 200),
      academicYear: clampProjectText(body.academicYear, 24),
      title,
      overview: clampProjectText(body.overview, 3000),
      problemStatement: clampProjectText(body.problemStatement, 3000),
      proposedSolution: clampProjectText(body.proposedSolution, 3000),
      objectives: clampProjectText(body.objectives, 3000),
      expectedOutcome: clampProjectText(body.expectedOutcome, 3000),
      status,
      memberIds,
      leaderStudentId,
      assignedTeacherIds,
    });

    await recordSecurityAuditLog({
      action: 'PROJECT_TEAM_CREATED',
      performedBy: auth.user.name,
      targetId: created.projectId,
      targetType: 'PROJECTS_INNOVATION',
      details: {
        projectCode: created.projectCode,
        teamCode: created.teamCode,
        memberCount: memberIds.length,
        role: auth.user.role,
      },
    });

    return NextResponse.json({ success: true, ...created }, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleProjectApiError(error, 'Failed to create project and team.');
  }
}
