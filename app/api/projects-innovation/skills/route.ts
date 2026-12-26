import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { recordSecurityAuditLog } from '@/lib/db';
import {
  awardIndividualStudentSkill,
  revokeIndividualStudentSkill,
} from '@/lib/projects/repository';
import { clampProjectText } from '@/lib/projects/validation';
import { handleProjectApiError, NO_STORE_HEADERS } from '@/lib/projects/http';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN', 'INSTRUCTOR']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const projectId = typeof body.projectId === 'string' ? body.projectId.trim() : '';
    const studentId = typeof body.studentId === 'string' ? body.studentId.trim() : '';
    const skillName = clampProjectText(body.skillName, 80);
    const notes = clampProjectText(body.notes, 400);

    if (!projectId || !studentId || skillName.length < 2) {
      return NextResponse.json(
        { error: 'projectId, studentId, and skillName (min 2 chars) are required.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const award = await awardIndividualStudentSkill(
      auth.user,
      projectId,
      studentId,
      skillName,
      notes
    );

    await recordSecurityAuditLog({
      action: 'PROJECT_SKILL_AWARDED',
      performedBy: auth.user.name,
      targetId: studentId,
      targetType: 'PROJECTS_INNOVATION',
      details: { projectId, skillName },
    });

    return NextResponse.json({ success: true, skill: award }, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleProjectApiError(error, 'Failed to award individual student skill.');
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN', 'INSTRUCTOR']);
  if (!auth.ok) return auth.response;

  try {
    const url = new URL(req.url);
    const id = url.searchParams.get('id') || '';
    if (!id) {
      return NextResponse.json({ error: 'Skill award id is required.' }, { status: 400, headers: NO_STORE_HEADERS });
    }
    const ok = await revokeIndividualStudentSkill(auth.user, id);
    if (!ok) {
      return NextResponse.json({ error: 'Skill award not found.' }, { status: 404, headers: NO_STORE_HEADERS });
    }
    return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleProjectApiError(error, 'Failed to revoke skill award.');
  }
}
