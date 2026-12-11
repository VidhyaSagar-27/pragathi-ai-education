import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb, updateDb, noCacheHeaders, recordSecurityAuditLog } from '@/lib/db';
import { INBUILT_INTERNSHIPS } from '@/lib/db/initialContent';
import { InternshipApplication, CrmLeadRecord } from '@/lib/db/types';
import { checkRateLimitDistributed, getClientIp } from '@/lib/security/rateLimit';
import { verifySameOriginRequest } from '@/lib/security/csrf';
import { escapeHtml } from '@/lib/security/sanitize';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET() {
  const db = await getDb();
  const raw = db.internships && db.internships.length > 0 ? db.internships : INBUILT_INTERNSHIPS;
  const internships = raw.filter((i) => i.isPublished);
  return NextResponse.json({ internships }, { headers: noCacheHeaders });
}

const ApplicationSchema = z.object({
  internshipId: z.string().trim().min(1),
  applicantName: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email address is required').max(160),
  phone: z.string().trim().min(10, 'Valid 10-digit phone number is required').max(20),
  institutionOrRole: z.string().trim().min(2, 'College / current organization is required').max(160),
  portfolioUrl: z.string().trim().max(300).optional(),
  statement: z.string().trim().min(20, 'Please include a short statement (min 20 characters)').max(2000),
});

export async function POST(req: NextRequest) {
  if (!verifySameOriginRequest(req)) {
    return NextResponse.json({ error: 'Cross-site request rejected.' }, { status: 403 });
  }

  const limit = await checkRateLimitDistributed(`internships:ip:${getClientIp(req)}`, {
    maxAttempts: 10,
    windowMs: 15 * 60 * 1000,
    lockDurationMs: 15 * 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many submissions. Retry in ${limit.retryAfterSeconds}s.` },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    );
  }

  try {
    const body = await req.json();
    const parsed = ApplicationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Please complete all application fields.' },
        { status: 400 }
      );
    }

    const { internshipId, applicantName, email, phone, institutionOrRole, portfolioUrl, statement } =
      parsed.data;

    let cleanPortfolio: string | undefined;
    if (portfolioUrl && portfolioUrl.trim()) {
      const p = portfolioUrl.trim();
      if (!/^https?:\/\//i.test(p)) {
        return NextResponse.json(
          { error: 'Portfolio URL must start with http:// or https://' },
          { status: 400 }
        );
      }
      cleanPortfolio = p;
    }

    const nowIso = new Date().toISOString();
    let createdAppId = '';

    await updateDb((dbState) => {
      if (!dbState.internships || dbState.internships.length === 0) {
        dbState.internships = [...INBUILT_INTERNSHIPS];
      }
      const role = dbState.internships.find((i) => i.id === internshipId && i.status === 'OPEN');
      if (!role) throw new Error('Selected internship opening is unavailable.');

      if (!dbState.internshipApplications) dbState.internshipApplications = [];
      const createdApp: InternshipApplication = {
        id: `intapp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        internshipId,
        internshipTitle: role.title,
        applicantName: escapeHtml(applicantName),
        email: email.toLowerCase(),
        phone: phone.replace(/\D/g, '').slice(-10),
        institutionOrRole: escapeHtml(institutionOrRole),
        portfolioUrl: cleanPortfolio,
        statement: escapeHtml(statement),
        status: 'SUBMITTED',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      createdAppId = createdApp.id;
      dbState.internshipApplications.unshift(createdApp);

      if (!dbState.crmLeads) dbState.crmLeads = [];
      const lead: CrmLeadRecord = {
        id: `crm_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        source: 'INTERNSHIP',
        referenceId: createdApp.id,
        name: applicantName,
        organization: institutionOrRole,
        email: email.toLowerCase(),
        phone: createdApp.phone,
        subject: `Internship Application: ${role.title}`,
        notes: statement.slice(0, 300),
        stage: 'NEW',
        priority: 'MEDIUM',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      dbState.crmLeads.unshift(lead);
    });

    await recordSecurityAuditLog({
      action: 'INTERNSHIP_APPLICATION_SUBMITTED',
      performedBy: applicantName,
      targetId: createdAppId || internshipId,
      targetType: 'CAREERS',
      details: { internshipId, email: email.toLowerCase() },
    });

    return NextResponse.json({
      success: true,
      message: 'Your internship application has been received by Pragathi Learnspaces Career Team.',
      applicationId: createdAppId,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to submit internship application.' },
      { status: err.message?.includes('unavailable') ? 404 : 500 }
    );
  }
}
