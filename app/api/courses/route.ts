import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb, updateDb, noCacheHeaders } from '@/lib/db';
import { INBUILT_COURSES } from '@/lib/db/initialContent';
import { getCurrentUser, requireAuth } from '@/lib/auth/session';
import { CourseEnrollment } from '@/lib/db/types';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const db = await getDb();
  const courses = (db.courses && db.courses.length > 0 ? db.courses : INBUILT_COURSES).filter(
    (c) => c.isPublished
  );
  const currentUser = await getCurrentUser().catch(() => null);
  const enrollments = currentUser
    ? (db.courseEnrollments || []).filter((e) => e.userId === currentUser.id)
    : [];

  return NextResponse.json({ courses, enrollments }, { headers: noCacheHeaders });
}

const ProgressSchema = z.object({
  courseId: z.string().trim().min(1),
  lessonId: z.string().trim().min(1),
  completed: z.boolean().default(true),
});

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, ['LEARNER', 'STUDENT', 'INSTRUCTOR', 'ADMIN']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = ProgressSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Valid courseId and lessonId required.' },
        { status: 400 }
      );
    }

    const { courseId, lessonId, completed } = parsed.data;
    let updatedEnrollment: CourseEnrollment | null = null;

    await updateDb((dbState) => {
      if (!dbState.courses || dbState.courses.length === 0) {
        dbState.courses = [...INBUILT_COURSES];
      }
      const course = dbState.courses.find((c) => c.id === courseId);
      if (!course) throw new Error('Course not found');

      if (!dbState.courseEnrollments) dbState.courseEnrollments = [];
      let existing = dbState.courseEnrollments.find(
        (e) => e.courseId === courseId && e.userId === auth.user.id
      );

      const nowIso = new Date().toISOString();
      if (!existing) {
        existing = {
          id: `cenr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          courseId,
          userId: auth.user.id,
          userEmail: auth.user.email,
          completedLessonIds: [],
          progressPercent: 0,
          enrolledAt: nowIso,
          updatedAt: nowIso,
        };
        dbState.courseEnrollments.push(existing);
      }

      const lessonSet = new Set(existing.completedLessonIds || []);
      if (completed) lessonSet.add(lessonId);
      else lessonSet.delete(lessonId);

      const validIds = new Set((course.lessons || []).map((l) => l.id));
      const cleanIds = Array.from(lessonSet).filter((id) => validIds.has(id));
      const totalLessons = Math.max(1, course.lessons?.length || 1);

      existing.completedLessonIds = cleanIds;
      existing.progressPercent = Math.min(100, Math.round((cleanIds.length / totalLessons) * 100));
      existing.updatedAt = nowIso;
      updatedEnrollment = { ...existing };
    });

    return NextResponse.json({ success: true, enrollment: updatedEnrollment });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to update course progress' },
      { status: err.message === 'Course not found' ? 404 : 500 }
    );
  }
}
