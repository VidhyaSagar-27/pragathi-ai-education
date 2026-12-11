import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb, updateDb, noCacheHeaders } from '@/lib/db';
import { INBUILT_PROJECTS } from '@/lib/db/initialContent';
import { requireAuth } from '@/lib/auth/session';
import { StudentProjectShowcase } from '@/lib/db/types';
import { escapeHtml } from '@/lib/security/sanitize';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const db = await getDb();
  const raw = db.studentProjects && db.studentProjects.length > 0 ? db.studentProjects : INBUILT_PROJECTS;
  const projects = raw.filter((p) => p.isPublished);
  return NextResponse.json({ projects }, { headers: noCacheHeaders });
}

const ProjectSchema = z.object({
  title: z.string().trim().min(3, 'Project title required').max(120),
  category: z.string().trim().min(2).max(60),
  summary: z.string().trim().min(15, 'Short project summary required').max(1000),
  techStack: z.array(z.string().trim().min(1).max(40)).min(1).max(8),
  demoUrl: z.string().trim().max(300).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, ['STUDENT', 'LEARNER', 'INSTRUCTOR', 'ADMIN']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = ProjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Valid project details required.' },
        { status: 400 }
      );
    }

    let cleanDemo: string | undefined;
    if (parsed.data.demoUrl && parsed.data.demoUrl.trim()) {
      const url = parsed.data.demoUrl.trim();
      if (!/^https?:\/\//i.test(url)) {
        return NextResponse.json({ error: 'Demo URL must start with http:// or https://' }, { status: 400 });
      }
      cleanDemo = url;
    }

    const nowIso = new Date().toISOString();
    const project: StudentProjectShowcase = {
      id: `proj_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      title: escapeHtml(parsed.data.title),
      category: escapeHtml(parsed.data.category),
      summary: escapeHtml(parsed.data.summary),
      techStack: parsed.data.techStack.map((t) => escapeHtml(t)),
      cohortLabel: auth.user.role === 'STUDENT' ? 'Foundation Batch Project' : 'Open Learner Project',
      authorLabel: auth.user.name,
      demoUrl: cleanDemo,
      isPublished: auth.user.role === 'ADMIN' || auth.user.role === 'INSTRUCTOR',
      createdAt: nowIso,
    };

    await updateDb((dbState) => {
      if (!dbState.studentProjects || dbState.studentProjects.length === 0) {
        dbState.studentProjects = [...INBUILT_PROJECTS];
      }
      dbState.studentProjects.unshift(project);
    });

    return NextResponse.json({
      success: true,
      project,
      message: project.isPublished
        ? 'Project published to the Pragathi Showcase.'
        : 'Project submitted for faculty showcase review.',
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to save project' }, { status: 500 });
  }
}
