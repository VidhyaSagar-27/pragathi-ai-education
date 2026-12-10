import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { getDb, noCacheHeaders } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN', 'INSTRUCTOR', 'STUDENT'], { skipCsrf: true });
  if (!auth.ok) return auth.response;
  const session = auth.session;

  const db = await getDb();
  let submissions = db.quizSubmissions || [];

  if (session.role === 'STUDENT') {
    submissions = submissions.filter((s) => s.studentId === session.userId);
  }

  return NextResponse.json({ submissions }, { headers: noCacheHeaders });
}
