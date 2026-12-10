import { NextRequest, NextResponse } from 'next/server';
import { getDb, noCacheHeaders } from '@/lib/db';
import { requireAuth } from '@/lib/auth/session';
import { sanitizeUser } from '@/lib/security/sanitize';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ['INSTRUCTOR', 'ADMIN'], { skipCsrf: true });
  if (!auth.ok) return auth.response;

  const db = await getDb();
  const students = (db.users || [])
    .filter((u) => u.role === 'STUDENT' && u.status === 'ACTIVE')
    .map(sanitizeUser);

  return NextResponse.json({ students }, { headers: noCacheHeaders });
}
