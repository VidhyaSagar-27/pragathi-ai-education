import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { recordSecurityAuditLog } from '@/lib/db';
import { changeTeamLeader } from '@/lib/projects/repository';
import { handleProjectApiError, NO_STORE_HEADERS } from '@/lib/projects/http';

export const dynamic = 'force-dynamic';

export async function PATCH(
  req: NextRequest,
  context: { params: { id: string } }
) {
  const auth = await requireAuth(req, ['ADMIN', 'INSTRUCTOR']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const leaderStudentId =
      typeof body?.leaderStudentId === 'string' ? body.leaderStudentId.trim() : '';

    if (!leaderStudentId) {
      return NextResponse.json(
        { error: 'leaderStudentId is required.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const result = await changeTeamLeader(auth.user, context.params.id, leaderStudentId);

    await recordSecurityAuditLog({
      action: 'PROJECT_TEAM_LEADER_CHANGED',
      performedBy: auth.user.name,
      targetId: context.params.id,
      targetType: 'PROJECTS_INNOVATION',
      details: {
        previousLeaderId: result.previousLeaderId,
        newLeaderId: result.leaderStudentId,
      },
    });

    return NextResponse.json(
      { success: true, ...result },
      { headers: NO_STORE_HEADERS }
    );
  } catch (error) {
    return handleProjectApiError(error, 'Failed to change team leader.');
  }
}
