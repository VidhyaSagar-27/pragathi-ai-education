import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth/session';
import { getDb, updateDb, noCacheHeaders, recordSecurityAuditLog } from '@/lib/db';
import {
  INBUILT_COURSES,
  INBUILT_INTERNSHIPS,
  INBUILT_PROJECTS,
  INBUILT_SERVICES,
} from '@/lib/db/initialContent';
import { CrmLeadRecord, CourseTrack, InternshipPosting } from '@/lib/db/types';
import { triggerAutomationEvent } from '@/lib/automation/engine';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN'], { skipCsrf: true });
  if (!auth.ok) return auth.response;

  const db = await getDb();

  // Merge stored CRM leads cleanly with any un-synced partnerships or messages
  const leads = [...(db.crmLeads || [])];
  const refIds = new Set(leads.map((l) => l.referenceId).filter(Boolean));

  for (const p of db.partnerships || []) {
    if (!refIds.has(p.id)) {
      leads.push({
        id: `crm_part_${p.id}`,
        source: 'PARTNERSHIP',
        referenceId: p.id,
        name: p.contactPerson,
        organization: p.schoolName,
        email: p.email,
        phone: p.mobileNumber,
        subject: `School Partnership (${p.schoolLocation})`,
        notes: p.message,
        stage: p.status === 'CONFIRMED' ? 'CONVERTED' : p.status === 'IN_DISCUSSION' ? 'PROPOSAL_SENT' : p.status === 'CONTACTED' ? 'QUALIFIED' : 'NEW',
        priority: 'HIGH',
        createdAt: p.createdAt,
        updatedAt: p.createdAt,
      });
    }
  }

  for (const m of db.messages || []) {
    if (!refIds.has(m.id)) {
      leads.push({
        id: `crm_msg_${m.id}`,
        source: 'CONTACT',
        referenceId: m.id,
        name: m.name,
        email: m.email,
        phone: m.phone,
        subject: m.subject,
        notes: m.message,
        stage: m.isRead ? 'QUALIFIED' : 'NEW',
        priority: 'MEDIUM',
        createdAt: m.createdAt,
        updatedAt: m.createdAt,
      });
    }
  }

  leads.sort((a, b) => (b.updatedAt > a.updatedAt ? 1 : -1));

  const courses = db.courses && db.courses.length > 0 ? db.courses : INBUILT_COURSES;
  const internships = db.internships && db.internships.length > 0 ? db.internships : INBUILT_INTERNSHIPS;
  const projects = db.studentProjects && db.studentProjects.length > 0 ? db.studentProjects : INBUILT_PROJECTS;
  const services = db.serviceCatalog && db.serviceCatalog.length > 0 ? db.serviceCatalog : INBUILT_SERVICES;
  const learnerCount = (db.users || []).filter((u) => u.role === 'LEARNER').length;
  const parentCount = (db.users || []).filter((u) => u.role === 'PARENT').length;

  return NextResponse.json(
    {
      leads,
      internshipApplications: db.internshipApplications || [],
      courses,
      internships,
      projects,
      services,
      metrics: {
        totalLeads: leads.length,
        newLeads: leads.filter((l) => l.stage === 'NEW').length,
        convertedLeads: leads.filter((l) => l.stage === 'CONVERTED').length,
        internshipApps: (db.internshipApplications || []).length,
        publicLearners: learnerCount,
        parentAccounts: parentCount,
        courseEnrollments: (db.courseEnrollments || []).length,
      },
    },
    { headers: noCacheHeaders }
  );
}

const CrmActionSchema = z.discriminatedUnion('action', [
  z.object({
    action: z.literal('UPDATE_LEAD'),
    leadId: z.string().min(1),
    stage: z.enum(['NEW', 'QUALIFIED', 'PROPOSAL_SENT', 'CONVERTED', 'ARCHIVED']),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
    notes: z.string().max(1500).optional(),
  }),
  z.object({
    action: z.literal('ADD_LEAD'),
    name: z.string().min(2).max(120),
    organization: z.string().max(150).optional(),
    email: z.string().email().optional().or(z.literal('')),
    phone: z.string().max(20).optional(),
    subject: z.string().min(3).max(200),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).default('MEDIUM'),
    notes: z.string().max(1500).optional(),
  }),
  z.object({
    action: z.literal('SEND_FOLLOWUP'),
    leadId: z.string().min(1),
    channel: z.enum(['EMAIL', 'WHATSAPP', 'BOTH']),
    subject: z.string().min(2).max(180),
    message: z.string().min(5).max(2000),
  }),
  z.object({
    action: z.literal('TOGGLE_INTERNSHIP'),
    internshipId: z.string().min(1),
    status: z.enum(['OPEN', 'CLOSED']),
  }),
  z.object({
    action: z.literal('TOGGLE_PROJECT_PUBLISH'),
    projectId: z.string().min(1),
    isPublished: z.boolean(),
  }),
  z.object({
    action: z.literal('TOGGLE_COURSE_PUBLISH'),
    courseId: z.string().min(1),
    isPublished: z.boolean(),
  }),
]);

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = CrmActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid CRM operation.' },
        { status: 400 }
      );
    }

    const payload = parsed.data;
    const nowIso = new Date().toISOString();

    if (payload.action === 'SEND_FOLLOWUP') {
      const db = await getDb();
      const lead = (db.crmLeads || []).find((l) => l.id === payload.leadId);
      const email = lead?.email;
      const phone = lead?.phone;

      const channels: Array<'EMAIL' | 'WHATSAPP'> = [];
      if ((payload.channel === 'EMAIL' || payload.channel === 'BOTH') && email) channels.push('EMAIL');
      if ((payload.channel === 'WHATSAPP' || payload.channel === 'BOTH') && phone) channels.push('WHATSAPP');

      if (channels.length === 0) {
        return NextResponse.json(
          { error: 'Lead does not have a valid email or mobile number for the selected channel.' },
          { status: 400 }
        );
      }

      const result = await triggerAutomationEvent({
        event: 'CUSTOM_MESSAGE',
        studentId: lead?.id || 'CRM_LEAD',
        studentName: lead?.name || 'Partner',
        recipientEmail: email,
        recipientMobile: phone,
        performedBy: auth.user.name,
        channels,
        metadata: {
          subject: payload.subject,
          customMessage: payload.message,
        },
      });

      await recordSecurityAuditLog({
        action: 'CRM_FOLLOWUP_DISPATCHED',
        performedBy: auth.user.name,
        targetId: payload.leadId,
        targetType: 'CRM',
        details: { channels, success: result?.success },
      });

      return NextResponse.json({
        success: true,
        overallStatus: result?.success ? 'DISPATCHED' : 'PARTIAL',
        automationResult: result,
      });
    }

    await updateDb((dbState) => {
      if (!dbState.crmLeads) dbState.crmLeads = [];
      if (!dbState.courses || dbState.courses.length === 0) dbState.courses = [...INBUILT_COURSES];
      if (!dbState.internships || dbState.internships.length === 0) dbState.internships = [...INBUILT_INTERNSHIPS];
      if (!dbState.studentProjects || dbState.studentProjects.length === 0) {
        dbState.studentProjects = [...INBUILT_PROJECTS];
      }
      if (!dbState.serviceCatalog || dbState.serviceCatalog.length === 0) {
        dbState.serviceCatalog = [...INBUILT_SERVICES];
      }

      if (payload.action === 'ADD_LEAD') {
        const entry: CrmLeadRecord = {
          id: `crm_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          source: 'DIRECT_ENQUIRY',
          name: payload.name,
          organization: payload.organization,
          email: payload.email || undefined,
          phone: payload.phone,
          subject: payload.subject,
          notes: payload.notes,
          stage: 'NEW',
          priority: payload.priority,
          assignedTo: auth.user.name,
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        dbState.crmLeads.unshift(entry);
      } else if (payload.action === 'UPDATE_LEAD') {
        let target = dbState.crmLeads.find((l) => l.id === payload.leadId);
        if (!target && payload.leadId.startsWith('crm_part_')) {
          const pId = payload.leadId.replace('crm_part_', '');
          const p = (dbState.partnerships || []).find((x) => x.id === pId);
          if (p) {
            target = {
              id: payload.leadId,
              source: 'PARTNERSHIP',
              referenceId: p.id,
              name: p.contactPerson,
              organization: p.schoolName,
              email: p.email,
              phone: p.mobileNumber,
              subject: `School Partnership (${p.schoolLocation})`,
              notes: p.message,
              stage: payload.stage,
              priority: payload.priority || 'HIGH',
              createdAt: p.createdAt,
              updatedAt: nowIso,
            };
            dbState.crmLeads.unshift(target);
          }
        } else if (!target && payload.leadId.startsWith('crm_msg_')) {
          const mId = payload.leadId.replace('crm_msg_', '');
          const m = (dbState.messages || []).find((x) => x.id === mId);
          if (m) {
            target = {
              id: payload.leadId,
              source: 'CONTACT',
              referenceId: m.id,
              name: m.name,
              email: m.email,
              phone: m.phone,
              subject: m.subject,
              notes: m.message,
              stage: payload.stage,
              priority: payload.priority || 'MEDIUM',
              createdAt: m.createdAt,
              updatedAt: nowIso,
            };
            dbState.crmLeads.unshift(target);
          }
        }
        if (target) {
          target.stage = payload.stage;
          if (payload.priority) target.priority = payload.priority;
          if (payload.notes !== undefined) target.notes = payload.notes;
          target.updatedAt = nowIso;
        }
      } else if (payload.action === 'TOGGLE_INTERNSHIP') {
        const i = dbState.internships.find((x: InternshipPosting) => x.id === payload.internshipId);
        if (i) i.status = payload.status;
      } else if (payload.action === 'TOGGLE_PROJECT_PUBLISH') {
        const p = dbState.studentProjects.find((x) => x.id === payload.projectId);
        if (p) p.isPublished = payload.isPublished;
      } else if (payload.action === 'TOGGLE_COURSE_PUBLISH') {
        const c = dbState.courses.find((x: CourseTrack) => x.id === payload.courseId);
        if (c) c.isPublished = payload.isPublished;
      }
    });

    await recordSecurityAuditLog({
      action: `CRM_${payload.action}`,
      performedBy: auth.user.name,
      targetId: 'leadId' in payload ? payload.leadId : 'courseId' in payload ? payload.courseId : 'CRM',
      targetType: 'CRM',
      details: { action: payload.action },
    });

    return NextResponse.json({ success: true, message: 'CRM & catalog state updated successfully.' });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'CRM update failed' }, { status: 500 });
  }
}
