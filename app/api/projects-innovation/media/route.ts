import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { getAuthorizedProjectMedia } from '@/lib/projects/repository';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN', 'INSTRUCTOR', 'STUDENT'], { skipCsrf: true });
  if (!auth.ok) return auth.response;

  const mediaId = req.nextUrl.searchParams.get('id')?.trim() || '';
  if (!mediaId) {
    return NextResponse.json({ error: 'Media ID is required.' }, { status: 400 });
  }

  const res = await getAuthorizedProjectMedia(auth.user, mediaId);
  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }

  const match = res.dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) {
    return NextResponse.json({ error: 'Corrupt stored media.' }, { status: 500 });
  }

  const contentType = match[1] || res.mimeType || 'application/octet-stream';
  const buffer = Buffer.from(match[2], 'base64');

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Content-Disposition': contentType === 'application/pdf' ? 'inline' : 'inline',
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store',
    },
  });
}
