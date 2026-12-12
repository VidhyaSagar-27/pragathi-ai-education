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
import {
  resolveCorporateCatalog,
  resolveCorporateDivisions,
  sanitizeCorporateCatalogForSave,
} from '@/lib/company/identity';
import {
  CrmLeadRecord,
  CourseTrack,
  InternshipPosting,
  StudentProjectShowcase,
  CorporateServiceItem,
} from '@/lib/db/types';
import { triggerAutomationEvent } from '@/lib/automation/engine';
import { escapeHtml } from '@/lib/security/sanitize';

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

  const courses = db.courses || [];
  const internships = db.internships || [];
  const projects = db.studentProjects || [];
  const services = resolveCorporateCatalog(db.serviceCatalog);
  const divisions = resolveCorporateDivisions(db.settings?.corporateDivisions);
  const draftTemplates = {
    courses: db.courses && db.courses.length > 0 ? [] : INBUILT_COURSES,
    internships: db.internships && db.internships.length > 0 ? [] : INBUILT_INTERNSHIPS,
    projects: db.studentProjects && db.studentProjects.length > 0 ? [] : INBUILT_PROJECTS,
    services: INBUILT_SERVICES,
  };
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
      divisions,
      draftTemplates,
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
    stage: z.enum([
      'NEW',
      'CONTACTED',
      'UNDER_DISCUSSION',
      'FOLLOW_UP',
      'QUALIFIED',
      'PROPOSAL_SENT',
      'CONVERTED',
      'CLOSED',
      'ARCHIVED',
    ]),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
    notes: z.string().max(1500).optional(),
    assignedTo: z.string().max(120).optional(),
    followUpDate: z.string().max(40).optional(),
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
    action: z.literal('TOGGLE_INTERNSHIP_PUBLISH'),
    internshipId: z.string().min(1),
    isPublished: z.boolean(),
  }),
  z.object({
    action: z.literal('ARCHIVE_INTERNSHIP'),
    internshipId: z.string().min(1),
    archived: z.boolean(),
  }),
  z.object({
    action: z.literal('CREATE_INTERNSHIP'),
    title: z.string().min(2).max(160),
    department: z.string().min(2).max(100),
    location: z.string().min(2).max(120),
    mode: z.enum(['Remote', 'Hybrid', 'On-Site']).default('Remote'),
    duration: z.string().min(2).max(80),
    stipendLabel: z.string().min(2).max(120),
    description: z.string().min(10).max(2000),
    skills: z.array(z.string()).default([]),
  }),
  z.object({
    action: z.literal('TOGGLE_PROJECT_PUBLISH'),
    projectId: z.string().min(1),
    isPublished: z.boolean(),
  }),
  z.object({
    action: z.literal('ARCHIVE_PROJECT'),
    projectId: z.string().min(1),
    archived: z.boolean(),
  }),
  z.object({
    action: z.literal('CREATE_PROJECT'),
    title: z.string().min(2).max(160),
    category: z.string().min(2).max(80),
    summary: z.string().min(10).max(1500),
    techStack: z.array(z.string()).default([]),
    cohortLabel: z.string().max(120).optional(),
    authorLabel: z.string().max(120).optional(),
  }),
  z.object({
    action: z.literal('TOGGLE_COURSE_PUBLISH'),
    courseId: z.string().min(1),
    isPublished: z.boolean(),
  }),
  z.object({
    action: z.literal('ARCHIVE_COURSE'),
    courseId: z.string().min(1),
    archived: z.boolean(),
  }),
  z.object({
    action: z.literal('CREATE_COURSE'),
    title: z.string().min(2).max(160),
    subtitle: z.string().min(5).max(300),
    level: z.enum(['Beginner', 'Intermediate', 'Advanced', 'Executive']).default('Beginner'),
    durationLabel: z.string().min(2).max(80),
    category: z.string().min(2).max(80),
    accessType: z.enum(['OPEN', 'INSTITUTIONAL', 'COHORT']).default('OPEN'),
  }),
  z.object({
    action: z.literal('TOGGLE_SERVICE_PUBLISH'),
    serviceId: z.string().min(1),
    isPublished: z.boolean(),
  }),
  z.object({
    action: z.literal('ARCHIVE_SERVICE'),
    serviceId: z.string().min(1),
    archived: z.boolean(),
  }),
  z.object({
    action: z.literal('CREATE_SERVICE'),
    divisionId: z
      .enum([
        'education-training',
        'software-technology',
        'digital-creative',
        'research-innovation',
      ])
      .default('education-training'),
    title: z.string().min(2).max(160),
    audience: z.string().min(2).max(200),
    summary: z.string().min(10).max(1200),
    whatItInvolves: z.string().max(1600).optional(),
    focusAreas: z.array(z.string()).default([]),
    benefits: z.array(z.string()).default([]),
    deliverables: z.array(z.string()).default([]),
    ctaLabel: z.string().min(2).max(80).default('Discuss Your Requirements'),
    ctaHref: z.string().min(1).max(200).optional(),
  }),
  z.object({
    action: z.literal('UPDATE_SERVICE'),
    serviceId: z.string().min(1),
    title: z.string().min(2).max(160).optional(),
    divisionId: z
      .enum([
        'education-training',
        'software-technology',
        'digital-creative',
        'research-innovation',
      ])
      .optional(),
    audience: z.string().min(2).max(200).optional(),
    summary: z.string().min(10).max(1200).optional(),
    whatItInvolves: z.string().max(1600).optional(),
    focusAreas: z.array(z.string()).optional(),
    benefits: z.array(z.string()).optional(),
    deliverables: z.array(z.string()).optional(),
    ctaLabel: z.string().min(2).max(80).optional(),
  }),
  z.object({
    action: z.literal('UPDATE_DIVISION'),
    divisionId: z.enum([
      'education-training',
      'software-technology',
      'digital-creative',
      'research-innovation',
    ]),
    name: z.string().min(2).max(120),
    introduction: z.string().min(10).max(1200),
  }),
  z.object({
    action: z.literal('UPDATE_APPLICATION_STATUS'),
    applicationId: z.string().min(1),
    status: z.enum(['SUBMITTED', 'SHORTLISTED', 'INTERVIEW', 'OFFERED', 'ARCHIVED']),
    adminNotes: z.string().max(1000).optional(),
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
      if (!dbState.courses) dbState.courses = [];
      if (!dbState.internships) dbState.internships = [];
      if (!dbState.studentProjects) dbState.studentProjects = [];
      if (!dbState.serviceCatalog) dbState.serviceCatalog = [];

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
          if (payload.assignedTo !== undefined) target.assignedTo = payload.assignedTo.trim();
          if (payload.followUpDate !== undefined) target.followUpDate = payload.followUpDate.trim();
          target.history = [
            ...(Array.isArray(target.history) ? target.history : []),
            {
              id: `hist_${Date.now()}`,
              timestamp: nowIso,
              action: `STAGE_${payload.stage}`,
              actor: auth.user.name,
              note: payload.notes ? payload.notes.slice(0, 200) : `Updated status to ${payload.stage}`,
            },
          ].slice(-30);
          target.updatedAt = nowIso;
        }
      } else if (payload.action === 'TOGGLE_INTERNSHIP') {
        const i = dbState.internships.find((x: InternshipPosting) => x.id === payload.internshipId);
        if (i) i.status = payload.status;
      } else if (payload.action === 'TOGGLE_INTERNSHIP_PUBLISH') {
        const i = dbState.internships.find((x: InternshipPosting) => x.id === payload.internshipId);
        if (i) {
          i.isPublished = payload.isPublished;
          if (payload.isPublished) i.archived = false;
        }
      } else if (payload.action === 'ARCHIVE_INTERNSHIP') {
        const i = dbState.internships.find((x: InternshipPosting) => x.id === payload.internshipId);
        if (i) {
          i.archived = payload.archived;
          if (payload.archived) i.isPublished = false;
        }
      } else if (payload.action === 'CREATE_INTERNSHIP') {
        const created: InternshipPosting = {
          id: `intern_${Date.now()}`,
          title: escapeHtml(payload.title),
          department: escapeHtml(payload.department),
          location: escapeHtml(payload.location),
          mode: payload.mode,
          duration: escapeHtml(payload.duration),
          stipendLabel: escapeHtml(payload.stipendLabel),
          skills: payload.skills.map((s) => escapeHtml(s)),
          description: escapeHtml(payload.description),
          status: 'CLOSED',
          isPublished: false,
          archived: false,
          createdAt: nowIso,
        };
        dbState.internships.unshift(created);
      } else if (payload.action === 'TOGGLE_PROJECT_PUBLISH') {
        const p = dbState.studentProjects.find((x) => x.id === payload.projectId);
        if (p) {
          p.isPublished = payload.isPublished;
          if (payload.isPublished) p.archived = false;
        }
      } else if (payload.action === 'ARCHIVE_PROJECT') {
        const p = dbState.studentProjects.find((x) => x.id === payload.projectId);
        if (p) {
          p.archived = payload.archived;
          if (payload.archived) p.isPublished = false;
        }
      } else if (payload.action === 'CREATE_PROJECT') {
        const created: StudentProjectShowcase = {
          id: `proj_${Date.now()}`,
          title: escapeHtml(payload.title),
          category: escapeHtml(payload.category),
          summary: escapeHtml(payload.summary),
          techStack: payload.techStack.map((s) => escapeHtml(s)),
          cohortLabel: escapeHtml(payload.cohortLabel || 'Pragathi Learnspaces'),
          authorLabel: escapeHtml(payload.authorLabel || auth.user.name),
          isPublished: false,
          archived: false,
          createdAt: nowIso,
        };
        dbState.studentProjects.unshift(created);
      } else if (payload.action === 'TOGGLE_COURSE_PUBLISH') {
        const c = dbState.courses.find((x: CourseTrack) => x.id === payload.courseId);
        if (c) {
          c.isPublished = payload.isPublished;
          if (payload.isPublished) c.archived = false;
        }
      } else if (payload.action === 'ARCHIVE_COURSE') {
        const c = dbState.courses.find((x: CourseTrack) => x.id === payload.courseId);
        if (c) {
          c.archived = payload.archived;
          if (payload.archived) c.isPublished = false;
        }
      } else if (payload.action === 'CREATE_COURSE') {
        const slug = payload.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 60);
        const created: CourseTrack = {
          id: `course_${Date.now()}`,
          slug: slug || `course-${Date.now()}`,
          title: escapeHtml(payload.title),
          subtitle: escapeHtml(payload.subtitle),
          level: payload.level,
          durationLabel: escapeHtml(payload.durationLabel),
          category: escapeHtml(payload.category),
          accessType: payload.accessType,
          isPublished: false,
          archived: false,
          sortOrder: (dbState.courses || []).length + 1,
          lessons: [],
          createdAt: nowIso,
        };
        dbState.courses.unshift(created);
      } else if (payload.action === 'TOGGLE_SERVICE_PUBLISH') {
        const merged = resolveCorporateCatalog(dbState.serviceCatalog);
        dbState.serviceCatalog = sanitizeCorporateCatalogForSave(
          merged.map((s) =>
            s.id === payload.serviceId || s.slug === payload.serviceId
              ? {
                  ...s,
                  isPublished: payload.isPublished,
                  archived: payload.isPublished ? false : s.archived,
                }
              : s
          )
        );
      } else if (payload.action === 'ARCHIVE_SERVICE') {
        const merged = resolveCorporateCatalog(dbState.serviceCatalog);
        dbState.serviceCatalog = sanitizeCorporateCatalogForSave(
          merged.map((s) =>
            s.id === payload.serviceId || s.slug === payload.serviceId
              ? {
                  ...s,
                  archived: payload.archived,
                  isPublished: payload.archived ? false : s.isPublished,
                }
              : s
          )
        );
      } else if (payload.action === 'CREATE_SERVICE') {
        const slug = payload.title
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
          .slice(0, 60);
        const existingMerged = resolveCorporateCatalog(dbState.serviceCatalog);
        const created: CorporateServiceItem = {
          id: `srv_${Date.now()}`,
          slug: slug || `service-${Date.now()}`,
          divisionId: payload.divisionId,
          title: payload.title.trim(),
          audience: payload.audience.trim(),
          summary: payload.summary.trim(),
          whatItInvolves: payload.whatItInvolves?.trim() || payload.summary.trim(),
          focusAreas: payload.focusAreas.map((f) => f.trim()).filter(Boolean),
          benefits: payload.benefits.map((b) => b.trim()).filter(Boolean),
          deliverables:
            payload.deliverables.length > 0
              ? payload.deliverables.map((d) => d.trim()).filter(Boolean)
              : payload.focusAreas.slice(0, 4),
          ctaLabel: payload.ctaLabel.trim(),
          ctaHref:
            payload.ctaHref && payload.ctaHref.startsWith('/')
              ? payload.ctaHref
              : `/services/${payload.divisionId}/${slug || 'enquiry'}`,
          sortOrder: existingMerged.length + 1,
          isPublished: false,
          archived: false,
          updatedAt: nowIso,
        };
        dbState.serviceCatalog = sanitizeCorporateCatalogForSave([created, ...existingMerged]);
      } else if (payload.action === 'UPDATE_SERVICE') {
        const existingMerged = resolveCorporateCatalog(dbState.serviceCatalog);
        dbState.serviceCatalog = sanitizeCorporateCatalogForSave(
          existingMerged.map((s) => {
            if (s.id !== payload.serviceId && s.slug !== payload.serviceId) return s;
            return {
              ...s,
              ...(payload.title ? { title: payload.title.trim() } : {}),
              ...(payload.divisionId ? { divisionId: payload.divisionId } : {}),
              ...(payload.audience ? { audience: payload.audience.trim() } : {}),
              ...(payload.summary ? { summary: payload.summary.trim() } : {}),
              ...(payload.whatItInvolves !== undefined
                ? { whatItInvolves: payload.whatItInvolves.trim() }
                : {}),
              ...(payload.focusAreas
                ? { focusAreas: payload.focusAreas.map((f) => f.trim()).filter(Boolean) }
                : {}),
              ...(payload.benefits
                ? { benefits: payload.benefits.map((b) => b.trim()).filter(Boolean) }
                : {}),
              ...(payload.deliverables
                ? { deliverables: payload.deliverables.map((d) => d.trim()).filter(Boolean) }
                : {}),
              ...(payload.ctaLabel ? { ctaLabel: payload.ctaLabel.trim() } : {}),
              updatedAt: nowIso,
            };
          })
        );
      } else if (payload.action === 'UPDATE_DIVISION') {
        const divisions = resolveCorporateDivisions(dbState.settings?.corporateDivisions);
        dbState.settings.corporateDivisions = divisions.map((d) =>
          d.id === payload.divisionId
            ? {
                ...d,
                name: payload.name.trim(),
                introduction: payload.introduction.trim(),
              }
            : d
        );
      } else if (payload.action === 'UPDATE_APPLICATION_STATUS') {
        const app = (dbState.internshipApplications || []).find((a) => a.id === payload.applicationId);
        if (app) {
          app.status = payload.status;
          if (payload.adminNotes !== undefined) app.adminNotes = escapeHtml(payload.adminNotes);
          app.updatedAt = nowIso;
        }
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
