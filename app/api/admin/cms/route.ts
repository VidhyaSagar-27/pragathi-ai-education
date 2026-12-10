import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { getDb, updateDb, noCacheHeaders } from '@/lib/db';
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
        isPublished: data.isPublished !== undefined ? Boolean(data.isPublished) : true,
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
        isPublished: data.isPublished !== undefined ? Boolean(data.isPublished) : true,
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
        isPublished: data.isPublished !== undefined ? Boolean(data.isPublished) : true,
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
        isPublished: data.isPublished !== undefined ? Boolean(data.isPublished) : true,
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
