import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { recordSecurityAuditLog } from '@/lib/db';
import { addGalleryItem, removeGalleryItem, setGalleryApproval } from '@/lib/projects/repository';
import { validateGalleryUploadInput } from '@/lib/projects/validation';
import { handleProjectApiError, NO_STORE_HEADERS } from '@/lib/projects/http';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN', 'INSTRUCTOR']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const projectId = typeof body.projectId === 'string' ? body.projectId.trim() : '';
    if (!projectId) {
      return NextResponse.json({ error: 'Project ID is required.' }, { status: 400, headers: NO_STORE_HEADERS });
    }

    const validated = validateGalleryUploadInput({
      mediaType: body.mediaType,
      title: body.title,
      caption: body.caption,
      dataUrl: body.dataUrl,
      externalUrl: body.externalUrl,
    });
    if (!validated.valid) {
      return NextResponse.json({ error: validated.error }, { status: 400, headers: NO_STORE_HEADERS });
    }

    const approved = body.isApprovedForTeam === undefined ? true : Boolean(body.isApprovedForTeam);
    const entry = await addGalleryItem(auth.user, projectId, validated, approved);

    await recordSecurityAuditLog({
      action: 'PROJECT_GALLERY_UPLOADED',
      performedBy: auth.user.name,
      targetId: projectId,
      targetType: 'PROJECTS_INNOVATION',
      details: { mediaType: entry.mediaType, galleryItemId: entry.id },
    });

    return NextResponse.json({ success: true, item: entry }, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleProjectApiError(error, 'Failed to upload project gallery material.');
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN', 'INSTRUCTOR']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    if (!id || typeof body.isApprovedForTeam !== 'boolean') {
      return NextResponse.json(
        { error: 'Gallery item id and isApprovedForTeam boolean are required.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const ok = await setGalleryApproval(auth.user, id, body.isApprovedForTeam);
    if (!ok) {
      return NextResponse.json({ error: 'Gallery item not found.' }, { status: 404, headers: NO_STORE_HEADERS });
    }
    return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleProjectApiError(error, 'Failed to update gallery approval.');
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN', 'INSTRUCTOR']);
  if (!auth.ok) return auth.response;

  try {
    const url = new URL(req.url);
    const id = url.searchParams.get('id') || '';
    if (!id) {
      return NextResponse.json({ error: 'Gallery item id is required.' }, { status: 400, headers: NO_STORE_HEADERS });
    }
    const ok = await removeGalleryItem(auth.user, id);
    if (!ok) {
      return NextResponse.json({ error: 'Gallery item not found.' }, { status: 404, headers: NO_STORE_HEADERS });
    }
    return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleProjectApiError(error, 'Failed to delete gallery item.');
  }
}
