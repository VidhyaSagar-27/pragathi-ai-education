import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { getDb, noCacheHeaders } from '@/lib/db';
import { hasNormalizedTables } from '@/lib/db/normalized';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN'], { skipCsrf: true });
  if (!auth.ok) return auth.response;

  const db = await getDb();
  const normalizedActive = await hasNormalizedTables().catch(() => false);

  const totalStudents = (db.users || []).filter((u) => u.role === 'STUDENT').length;
  const totalInstructors = (db.users || []).filter((u) => u.role === 'INSTRUCTOR').length;
  const totalMaterials = (db.materials || []).length;
  const totalQuizzes = (db.quizzes || []).length;
  const totalAssignments = (db.assignments || []).length;
  const pendingRegistrations = (db.registrations || []).filter((r) => r.status === 'PENDING').length;
  const pendingHelpRequests = (db.helpRequests || []).filter((r) => r.status === 'PENDING').length;
  const newMessages = (db.messages || []).filter((m) => !m.isRead).length;
  const partnershipRequests = (db.partnerships || []).length;

  const currentAdmin = (db.users || []).find((u) => u.id === auth.user.id);
  const legacyBiometricCount = (db.users || []).filter(
    (u: any) => u?.studentDetails?.faceDescriptor || u?.instructorDetails?.faceDescriptor || u?.faceDescriptor
  ).length;
  const verifiedEmailStudents = (db.users || []).filter(
    (u) => u.role === 'STUDENT' && Boolean(u.emailVerified)
  ).length;

  return NextResponse.json(
    {
      stats: {
        totalStudents,
        totalInstructors,
        totalMaterials,
        totalQuizzes,
        totalAssignments,
        pendingRegistrations,
        pendingHelpRequests,
        newMessages,
        partnershipRequests,
      },
      securityOverview: {
        storageEngine: normalizedActive ? 'Normalized PostgreSQL' : 'Legacy JSONB + Compatibility Layer',
        normalizedActive,
        adminMfaEnabled: Boolean(currentAdmin?.mfa?.enabled),
        isSuperAdmin: Boolean(currentAdmin?.isSuperAdmin || currentAdmin?.id === 'usr_admin_master'),
        auditLogCount: (db.auditLogs || []).length,
        verifiedEmailStudents,
        legacyBiometricCount,
        recentSecurityLogs: (db.auditLogs || []).slice(0, 6).map((l) => ({
          id: l.id,
          action: l.action,
          performedBy: l.performedBy,
          targetType: l.targetType,
          timestamp: l.timestamp,
        })),
      },
      recentRegistrations: (db.registrations || []).slice(0, 5),
      recentPartnerships: (db.partnerships || []).slice(0, 5),
      recentMessages: (db.messages || []).slice(0, 5),
    },
    { headers: noCacheHeaders }
  );
}
