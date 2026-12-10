import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { getDb, updateDb, noCacheHeaders } from '@/lib/db';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN'], { skipCsrf: true });
  if (!auth.ok) return auth.response;

  const db = await getDb();
  return NextResponse.json({ messages: db.messages || [] }, { headers: noCacheHeaders });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const { id, isRead } = body;

    if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400 });

    await updateDb((dbState) => {
      const msg = dbState.messages.find((m) => m.id === id);
      if (msg && isRead !== undefined) {
        msg.isRead = Boolean(isRead);
      }
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to update message' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN']);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'ID required' }, { status: 400, headers: noCacheHeaders });

  await updateDb((dbState) => {
    dbState.messages = (dbState.messages || []).filter((m) => m.id !== id);
  });

  return NextResponse.json({ success: true }, { headers: noCacheHeaders });
}
