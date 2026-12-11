import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { getDb, updateDb, noCacheHeaders, recordSecurityAuditLog } from '@/lib/db';
import { sanitizeExternalOrRelativeUrl } from '@/lib/security/sanitize';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN', 'INSTRUCTOR'], { skipCsrf: true });
  if (!auth.ok) return auth.response;

  const db = await getDb();
  return NextResponse.json(
    {
      activities: db.activities || [],
      gallery: db.gallery || [],
      achievements: db.achievements || [],
      testimonials: db.testimonials || [],
      announcements: db.announcements || [],
    },
    { headers: noCacheHeaders }
  );
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN', 'INSTRUCTOR']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const { type, data } = body;

    if (!type || !data) {
      return NextResponse.json({ error: 'Type and data are required' }, { status: 400 });
    }

    if (auth.user.role !== 'ADMIN' && type !== 'activity') {
      return NextResponse.json({ error: 'Forbidden: Admin access required.' }, { status: 403 });
    }

    if (type === 'activity') {
      const newActivity = {
        id: 'act_' + Date.now(),
        title: String(data.title || '').trim(),
        category: String(data.category || 'Workshop'),
        description: String(data.description || ''),
        learningOutcomes: String(data.learningOutcomes || ''),
        isPublished: false,
        archived: false,
        createdAt: new Date().toISOString(),
      };
      await updateDb((dbState) => {
        dbState.activities.unshift(newActivity);
      });
      return NextResponse.json({ success: true, item: newActivity });
    }

    if (type === 'gallery') {
      const safeMediaUrl = sanitizeExternalOrRelativeUrl(data.url || data.imageUrl);
      const newGalleryItem = {
        id: 'gal_' + Date.now(),
        title: String(data.title || '').trim(),
        category: String(data.category || 'Campus'),
        mediaType: (data.mediaType === 'VIDEO' ? 'VIDEO' : 'IMAGE') as 'IMAGE' | 'VIDEO',
        url: safeMediaUrl,
        caption: String(data.caption || ''),
        isPublished: false,
        archived: false,
        createdAt: new Date().toISOString(),
      };
      await updateDb((dbState) => {
        dbState.gallery.unshift(newGalleryItem);
      });
      return NextResponse.json({ success: true, item: newGalleryItem });
    }

    if (type === 'achievement') {
      const newAchievement = {
        id: 'ach_' + Date.now(),
        title: String(data.title || '').trim(),
        category: String(data.category || 'Excellence'),
        description: String(data.description || ''),
        date: String(data.date || new Date().toISOString().split('T')[0]),
        isPublished: false,
        archived: false,
        createdAt: new Date().toISOString(),
      };
      await updateDb((dbState) => {
        dbState.achievements.unshift(newAchievement);
      });
      return NextResponse.json({ success: true, item: newAchievement });
    }

    if (type === 'testimonial') {
      const newTestimonial = {
        id: 'test_' + Date.now(),
        authorName: String(data.authorName || '').trim(),
        authorRole: String(data.authorRole || ''),
        schoolOrOrg: String(data.schoolOrOrg || data.schoolName || ''),
        content: String(data.content || data.quote || ''),
        isPublished: false,
        archived: false,
        createdAt: new Date().toISOString(),
      };
      await updateDb((dbState) => {
        dbState.testimonials.unshift(newTestimonial);
      });
      return NextResponse.json({ success: true, item: newTestimonial });
    }

    return NextResponse.json({ error: 'Unknown CMS item type' }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to create item' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN', 'INSTRUCTOR']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const { type, id, data } = body || {};
    if (!type || !id || !data) {
      return NextResponse.json({ error: 'Type, id, and data are required.' }, { status: 400 });
    }
    if (auth.user.role !== 'ADMIN' && type !== 'activity') {
      return NextResponse.json({ error: 'Forbidden: Admin access required.' }, { status: 403 });
    }

    await updateDb((dbState) => {
      const list =
        type === 'activity'
          ? dbState.activities
          : type === 'gallery'
          ? dbState.gallery
          : type === 'achievement'
          ? dbState.achievements
          : type === 'testimonial'
          ? dbState.testimonials
          : null;
      if (!list) throw new Error('Invalid CMS collection type.');
      const target: any = list.find((item: any) => item.id === id);
      if (!target) throw new Error('CMS item not found.');

      if (data.title !== undefined) target.title = String(data.title).trim();
      if (data.category !== undefined) target.category = String(data.category).trim();
      if (data.description !== undefined) target.description = String(data.description);
      if (data.learningOutcomes !== undefined) target.learningOutcomes = String(data.learningOutcomes);
      if (data.caption !== undefined) target.caption = String(data.caption);
      if (data.url !== undefined) target.url = sanitizeExternalOrRelativeUrl(data.url) || target.url;
      if (data.date !== undefined) target.date = String(data.date);
      if (data.authorName !== undefined) target.authorName = String(data.authorName).trim();
      if (data.authorRole !== undefined) target.authorRole = String(data.authorRole).trim();
      if (data.schoolOrOrg !== undefined) target.schoolOrOrg = String(data.schoolOrOrg).trim();
      if (data.content !== undefined) target.content = String(data.content);
      if (typeof data.isPublished === 'boolean') target.isPublished = data.isPublished;
      if (typeof data.archived === 'boolean') {
        target.archived = data.archived;
        if (data.archived) target.isPublished = false;
      }
    });

    await recordSecurityAuditLog({
      action: `CMS_${String(type).toUpperCase()}_UPDATED`,
      performedBy: auth.user.name,
      targetId: String(id),
      targetType: 'CMS',
      details: { type, fields: Object.keys(data || {}) },
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update CMS item' }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN', 'INSTRUCTOR']);
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(req.url);
  const type = searchParams.get('type');
  const id = searchParams.get('id');

  if (!type || !id) {
    return NextResponse.json({ error: 'Type and ID required' }, { status: 400 });
  }

  if (auth.user.role !== 'ADMIN' && type !== 'activity') {
    return NextResponse.json({ error: 'Forbidden: Admin access required.' }, { status: 403 });
  }

  await updateDb((dbState) => {
    if (type === 'activity') dbState.activities = dbState.activities.filter((i) => i.id !== id);
    if (type === 'gallery') dbState.gallery = dbState.gallery.filter((i) => i.id !== id);
    if (type === 'achievement') dbState.achievements = dbState.achievements.filter((i) => i.id !== id);
    if (type === 'testimonial') dbState.testimonials = dbState.testimonials.filter((i) => i.id !== id);
  });

  return NextResponse.json({ success: true });
}
