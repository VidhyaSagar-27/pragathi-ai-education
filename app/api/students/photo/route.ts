import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import {
  getDb,
  updateDb,
  getStudentPhoto,
  saveStudentPhoto,
  deleteStudentPhoto,
  noCacheHeaders,
} from '@/lib/db';
import { validateBase64Image } from '@/lib/security/sanitize';

export const dynamic = 'force-dynamic';

/**
 * GET /api/students/photo?id=... (or studentId=...)
 * Authenticated photo retrieval:
 * - ADMIN / INSTRUCTOR may access enrolled student photos
 * - STUDENT may access ONLY their own photo
 */
export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN', 'INSTRUCTOR', 'STUDENT'], { skipCsrf: true });
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const id = (searchParams.get('id') || searchParams.get('studentId') || '').trim();

  if (!id) {
    return NextResponse.json({ error: 'Student ID is required' }, { status: 400 });
  }

  // Enforce student self-isolation (IDOR protection)
  if (auth.user.role === 'STUDENT') {
    const allowedIds = [
      auth.user.id,
      auth.user.studentDetails?.studentId,
      auth.user.studentDetails?.rollNumber,
    ]
      .filter(Boolean)
      .map((s) => String(s));
    if (!allowedIds.includes(id)) {
      return NextResponse.json({ error: 'Forbidden: cannot access another student photo.' }, { status: 403 });
    }
  }

  try {
    let dataUrl = await getStudentPhoto(id);
    if (!dataUrl) {
      const db = await getDb();
      const matchedUser = (db.users || []).find(
        (u) =>
          u.id === id ||
          u.studentDetails?.studentId === id ||
          u.studentDetails?.rollNumber === id
      );
      if (matchedUser?.studentDetails?.studentId && matchedUser.studentDetails.studentId !== id) {
        dataUrl = await getStudentPhoto(matchedUser.studentDetails.studentId);
      }
      if (!dataUrl && matchedUser?.id && matchedUser.id !== id) {
        dataUrl = await getStudentPhoto(matchedUser.id);
      }
    }

    if (!dataUrl || !dataUrl.startsWith('data:image/')) {
      return NextResponse.json({ error: 'Photo not found' }, { status: 404 });
    }

    const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/i);
    if (!match) {
      return NextResponse.json({ error: 'Invalid stored photo format' }, { status: 404 });
    }

    const contentType = match[1].toLowerCase();
    const buffer = Buffer.from(match[2], 'base64');

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'private, max-age=3600',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('Error serving student photo:', error);
    return NextResponse.json({ error: 'Failed to retrieve photo' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN', 'INSTRUCTOR']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const studentId = String(body.studentId || '').trim();
    const photoUrl = String(body.photoUrl || '').trim();

    if (!studentId) {
      return NextResponse.json({ error: 'Student ID is required.' }, { status: 400 });
    }

    const validation = validateBase64Image(photoUrl, 3 * 1024 * 1024);
    if (!validation.valid) {
      return NextResponse.json({ error: validation.error || 'Invalid image payload.' }, { status: 400 });
    }

    await saveStudentPhoto(studentId, photoUrl);
    const savedUrl = `/api/students/photo?id=${encodeURIComponent(studentId)}&v=${Date.now()}`;

    await updateDb((dbState) => {
      const targetUser = (dbState.users || []).find(
        (u) => u.id === studentId || u.studentDetails?.studentId === studentId
      );
      if (targetUser) {
        if (targetUser.studentDetails) {
          targetUser.studentDetails.photoUrl = savedUrl;
        } else if (targetUser.instructorDetails) {
          targetUser.instructorDetails.photoUrl = savedUrl;
        }
        targetUser.updatedAt = new Date().toISOString();
      }
      const targetReg = (dbState.registrations || []).find(
        (r) => r.studentId === studentId || r.id === studentId
      );
      if (targetReg) {
        targetReg.photoUrl = savedUrl;
      }
    });

    return NextResponse.json({ success: true, photoUrl: savedUrl }, { headers: noCacheHeaders });
  } catch (error) {
    console.error('Save student photo error:', error);
    return NextResponse.json({ error: 'Failed to save student photo' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN']);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const studentId = (searchParams.get('studentId') || searchParams.get('id') || '').trim();
    if (!studentId) {
      return NextResponse.json({ error: 'Student ID is required.' }, { status: 400 });
    }

    await deleteStudentPhoto(studentId);
    await updateDb((dbState) => {
      const targetUser = (dbState.users || []).find(
        (u) => u.id === studentId || u.studentDetails?.studentId === studentId
      );
      if (targetUser?.studentDetails) {
        targetUser.studentDetails.photoUrl = undefined;
      }
      if (targetUser?.instructorDetails) {
        targetUser.instructorDetails.photoUrl = undefined;
      }
      const targetReg = (dbState.registrations || []).find(
        (r) => r.studentId === studentId || r.id === studentId
      );
      if (targetReg) {
        targetReg.photoUrl = undefined;
      }
    });

    return NextResponse.json({ success: true }, { headers: noCacheHeaders });
  } catch (error) {
    console.error('Delete student photo error:', error);
    return NextResponse.json({ error: 'Failed to delete student photo' }, { status: 500 });
  }
}
