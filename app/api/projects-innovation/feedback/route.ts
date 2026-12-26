import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { recordSecurityAuditLog } from '@/lib/db';
import { addFeedbackEntry, removeFeedbackEntry } from '@/lib/projects/repository';
import { clampProjectText, parseFeedbackType } from '@/lib/projects/validation';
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

    const feedbackType = parseFeedbackType(body.feedbackType) || 'GENERAL';
    const comment = clampProjectText(body.comment, 2000);
    if (comment.length < 3) {
      return NextResponse.json(
        { error: 'Feedback comment must be at least 3 characters.' },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const feedback = await addFeedbackEntry(auth.user, projectId, feedbackType, comment);
    await recordSecurityAuditLog({
      action: 'PROJECT_FEEDBACK_ADDED',
      performedBy: auth.user.name,
      targetId: projectId,
      targetType: 'PROJECTS_INNOVATION',
      details: { feedbackId: feedback.id, feedbackType },
    });

    return NextResponse.json({ success: true, feedback }, { status: 201, headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleProjectApiError(error, 'Failed to post teacher feedback.');
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN', 'INSTRUCTOR']);
  if (!auth.ok) return auth.response;

  try {
    const url = new URL(req.url);
    const id = url.searchParams.get('id') || '';
    if (!id) {
      return NextResponse.json({ error: 'Feedback id is required.' }, { status: 400, headers: NO_STORE_HEADERS });
    }
    const ok = await removeFeedbackEntry(auth.user, id);
    if (!ok) {
      return NextResponse.json({ error: 'Feedback entry not found.' }, { status: 404, headers: NO_STORE_HEADERS });
    }
    return NextResponse.json({ success: true }, { headers: NO_STORE_HEADERS });
  } catch (error) {
    return handleProjectApiError(error, 'Failed to remove feedback.');
  }
}
