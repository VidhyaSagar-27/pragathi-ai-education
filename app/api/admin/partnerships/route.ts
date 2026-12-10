import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { getDb, updateDb } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN'], { skipCsrf: true });
  if (!auth.ok) return auth.response;

  const db = await getDb();
  return NextResponse.json({ partnerships: db.partnerships });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const { id, status, adminNotes } = body;

    if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 });

    await updateDb((dbState) => {
      const item = dbState.partnerships.find((p) => p.id === id);
      if (item) {
        if (status) item.status = status;
        if (adminNotes !== undefined) item.adminNotes = adminNotes;
      }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update partnership' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN']);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 });

  await updateDb((dbState) => {
    dbState.partnerships = dbState.partnerships.filter((p) => p.id !== id);
  });

  return NextResponse.json({ success: true });
}
