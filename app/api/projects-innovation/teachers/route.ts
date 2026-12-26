import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { getDb, recordSecurityAuditLog, updateDb } from '@/lib/db';
import { canonicalizeSchoolName, toProjectTeacherSummary } from '@/lib/projects/school';
import { handleProjectApiError, NO_STORE_HEADERS } from '@/lib/projects/http';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN']);
  if (!auth.ok) return auth.response;

  try {
    const db = await getDb();
    const teachers = (db.users || [])
      .filter((u) => u.role === 'INSTRUCTOR' && u.status === 'ACTIVE')
      .map(toProjectTeacherSummary);
    return NextResponse.json({ teachers }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleProjectApiError(error, 'Failed to load teachers.');
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const teacherId = typeof body.teacherId === 'string' ? body.teacherId.trim() : '';
    const rawSchools: string[] = Array.isArray(body.assignedSchools)
      ? body.assignedSchools
          .filter((v: unknown): v is string => typeof v === 'string' && v.trim().length > 0)
          .map((s: string) => canonicalizeSchoolName(s))
      : [];
    const assignedSchools: string[] | null = Array.isArray(body.assignedSchools)
      ? Array.from(new Set(rawSchools))
      : null;

    if (!teacherId || !assignedSchools) {
      return NextResponse.json(
        { error: 'teacherId and assignedSchools array are required.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    let updatedTeacher: ReturnType<typeof toProjectTeacherSummary> | null = null;
    await updateDb((db) => {
      const target = (db.users || []).find((u) => u.id === teacherId && u.role === 'INSTRUCTOR');
      if (!target) return;
      target.instructorDetails = {
        designation: target.instructorDetails?.designation || 'Faculty Mentor',
        assignedModules: target.instructorDetails?.assignedModules || [1, 2, 3, 4, 5, 6, 7],
        assignedGroups: target.instructorDetails?.assignedGroups || ['All'],
        ...target.instructorDetails,
        assignedSchools,
      };
      target.updatedAt = new Date().toISOString();
      updatedTeacher = toProjectTeacherSummary(target);
    });

    if (!updatedTeacher) {
      return NextResponse.json({ error: 'Instructor not found.' }, { status: 404, headers: NO_STORE_HEADERS });
    }

    await recordSecurityAuditLog({
      action: 'PROJECT_TEACHER_SCHOOLS_UPDATED',
      performedBy: auth.user.name,
      targetId: teacherId,
      targetType: 'PROJECTS_INNOVATION',
      details: { assignedSchools },
    });

    return NextResponse.json({ success: true, teacher: updatedTeacher }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleProjectApiError(error, 'Failed to update teacher school permissions.');
  }
}
