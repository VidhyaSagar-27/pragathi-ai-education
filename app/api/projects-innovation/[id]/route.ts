import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { recordSecurityAuditLog } from '@/lib/db';
import {
  deleteProjectAndTeam,
  getProjectBundleById,
  hasProjectsInnovationSchema,
  updateProjectAndTeam,
} from '@/lib/projects/repository';
import { clampProjectText, parseProjectStatus } from '@/lib/projects/validation';
import { handleProjectApiError, NO_STORE_HEADERS } from '@/lib/projects/http';

export const dynamic = 'force-dynamic';

export async function GET(
  req: NextRequest,
  context: { params: { id: string } }
) {
  const auth = await requireAuth(req, ['ADMIN', 'INSTRUCTOR']);
  if (!auth.ok) return auth.response;

  try {
    if (!(await hasProjectsInnovationSchema())) {
      return NextResponse.json({ error: 'Projects module schema not ready.' }, { status: 503, headers: NO_STORE_HEADERS });
    }
    const { bundle, forbidden } = await getProjectBundleById(auth.user, context.params.id);
    if (forbidden) {
      return NextResponse.json({ error: 'Forbidden: project outside your authorization scope.' }, { status: 403, headers: NO_STORE_HEADERS });
    }
    if (!bundle) {
      return NextResponse.json({ error: 'Project not found.' }, { status: 404, headers: NO_STORE_HEADERS });
    }
    return NextResponse.json({ project: bundle }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleProjectApiError(error, 'Failed to load project.');
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: { id: string } }
) {
  const auth = await requireAuth(req, ['ADMIN', 'INSTRUCTOR']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const updates: Parameters<typeof updateProjectAndTeam>[2] = {};

    if (body.title !== undefined) {
      const title = clampProjectText(body.title, 200);
      if (title.length < 3) {
        return NextResponse.json(
          { error: 'Project title must be at least 3 characters.' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      updates.title = title;
    }
    if (body.teamName !== undefined) updates.teamName = clampProjectText(body.teamName, 120);
    if (body.overview !== undefined) updates.overview = clampProjectText(body.overview, 3000);
    if (body.problemStatement !== undefined) updates.problemStatement = clampProjectText(body.problemStatement, 3000);
    if (body.proposedSolution !== undefined) updates.proposedSolution = clampProjectText(body.proposedSolution, 3000);
    if (body.objectives !== undefined) updates.objectives = clampProjectText(body.objectives, 3000);
    if (body.expectedOutcome !== undefined) updates.expectedOutcome = clampProjectText(body.expectedOutcome, 3000);

    if (body.status !== undefined) {
      const parsed = parseProjectStatus(body.status);
      if (!parsed) {
        return NextResponse.json(
          { error: 'Invalid project status. Use Not Started, In Progress, or Completed.' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      updates.status = parsed;
    }

    if (body.memberIds !== undefined) {
      if (!Array.isArray(body.memberIds)) {
        return NextResponse.json({ error: 'memberIds must be an array.' }, { status: 400, headers: NO_STORE_HEADERS });
      }
      updates.memberIds = body.memberIds.filter((v: unknown): v is string => typeof v === 'string');
    }

    if (body.leaderStudentId !== undefined) {
      updates.leaderStudentId =
        typeof body.leaderStudentId === 'string' && body.leaderStudentId.trim()
          ? body.leaderStudentId.trim()
          : null;
    }

    if (body.assignedTeacherIds !== undefined) {
      if (!Array.isArray(body.assignedTeacherIds)) {
        return NextResponse.json(
          { error: 'assignedTeacherIds must be an array.' },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      updates.assignedTeacherIds = body.assignedTeacherIds.filter(
        (v: unknown): v is string => typeof v === 'string'
      );
    }

    await updateProjectAndTeam(auth.user, context.params.id, updates);

    await recordSecurityAuditLog({
      action: 'PROJECT_TEAM_UPDATED',
      performedBy: auth.user.name,
      targetId: context.params.id,
      targetType: 'PROJECTS_INNOVATION',
      details: {
        status: updates.status,
        memberCount: updates.memberIds?.length,
      },
    });

    return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleProjectApiError(error, 'Failed to update project and team.');
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: { id: string } }
) {
  const auth = await requireAuth(req, ['ADMIN']);
  if (!auth.ok) return auth.response;

  try {
    const deleted = await deleteProjectAndTeam(auth.user, context.params.id);
    if (!deleted) {
      return NextResponse.json({ error: 'Project not found.' }, { status: 404, headers: NO_STORE_HEADERS });
    }
    await recordSecurityAuditLog({
      action: 'PROJECT_TEAM_DELETED',
      performedBy: auth.user.name,
      targetId: context.params.id,
      targetType: 'PROJECTS_INNOVATION',
    });
    return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleProjectApiError(error, 'Failed to delete project.');
  }
}
