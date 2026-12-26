import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { getStudentPortalProject } from '@/lib/projects/repository';
import { handleProjectApiError, NO_STORE_HEADERS } from '@/lib/projects/http';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ['STUDENT']);
  if (!auth.ok) return auth.response;

  try {
    const result = await getStudentPortalProject(auth.user);
    return NextResponse.json(result, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleProjectApiError(error, 'Failed to load your project details.');
  }
}
