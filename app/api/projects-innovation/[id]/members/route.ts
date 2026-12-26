import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { recordSecurityAuditLog } from '@/lib/db';
import { addTeamMembers, removeTeamMember } from '@/lib/projects/repository';
import { handleProjectApiError, NO_STORE_HEADERS } from '@/lib/projects/http';

export const dynamic = 'force-dynamic';

export async function POST(
  req: NextRequest,
  context: { params: { id: string } }
) {
  const auth = await requireAuth(req, ['ADMIN', 'INSTRUCTOR']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const rawIds = Array.isArray(body.studentIds)
      ? body.studentIds
      : typeof body.studentId === 'string'
        ? [body.studentId]
        : [];
    const studentIds = rawIds.filter(
      (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0
    );

    const result = await addTeamMembers(auth.user, context.params.id, {
      studentIds,
      allowTransfer: Boolean(body.allowTransfer),
    });

    await recordSecurityAuditLog({
      action: 'PROJECT_TEAM_MEMBERS_ADDED',
      performedBy: auth.user.name,
      targetId: context.params.id,
      targetType: 'PROJECTS_INNOVATION',
      details: { addedCount: result.addedStudentIds.length },
    });

    return NextResponse.json(
      { success: true, ...result },
      { status: 201, headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return handleProjectApiError(error, 'Failed to add student(s) to team.');
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: { id: string } }
) {
  const auth = await requireAuth(req, ['ADMIN', 'INSTRUCTOR']);
  if (!auth.ok) return auth.response;

  try {
    const url = new URL(req.url);
    const body = await req.json().catch(() => ({}));
    const studentId =
      (typeof body?.studentId === 'string' ? body.studentId.trim() : '') ||
      url.searchParams.get('studentId')?.trim() ||
      '';
    const newLeaderStudentId =
      typeof body?.newLeaderStudentId === 'string' && body.newLeaderStudentId.trim()
        ? body.newLeaderStudentId.trim()
        : url.searchParams.get('newLeaderStudentId')?.trim() || null;

    if (!studentId) {
      return NextResponse.json(
        { error: 'studentId is required.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const result = await removeTeamMember(auth.user, context.params.id, {
      studentId,
      newLeaderStudentId,
    });

    await recordSecurityAuditLog({
      action: 'PROJECT_TEAM_MEMBER_REMOVED',
      performedBy: auth.user.name,
      targetId: context.params.id,
      targetType: 'PROJECTS_INNOVATION',
      details: {
        removedStudentId: result.removedStudentId,
        newLeaderStudentId: result.newLeaderStudentId,
      },
    });

    return NextResponse.json(
      { success: true, ...result },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return handleProjectApiError(error, 'Failed to remove student from team.');
  }
}
