import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth } from '@/lib/auth/session';
import { getDb, updateDb, noCacheHeaders } from '@/lib/db';
import { normalizePhone, normalizeEmail } from '@/lib/family/normalization';
import { ContactMessage, CrmLeadRecord, User } from '@/lib/db/types';
import { escapeHtml } from '@/lib/security/sanitize';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

function findLinkedChildren(parent: User, allUsers: User[]): User[] {
  const students = allUsers.filter((u) => u.role === 'STUDENT' && u.status === 'ACTIVE');
  if (parent.role === 'ADMIN') {
    return students.slice(0, 5); // Admin preview subset
  }

  const linkedIds = new Set(parent.parentDetails?.linkedStudentIds || []);
  const verifiedOnly = Boolean(parent.parentDetails?.verifiedStudentLinkOnly);
  const parentPhones = new Set(
    [parent.phone, ...(parent.parentDetails?.linkedPhones || [])]
      .map((p) => normalizePhone(p))
      .filter(Boolean)
  );
  const parentEmail = normalizeEmail(parent.email || parent.verifiedEmail);

  return students.filter((s) => {
    if (linkedIds.has(s.id) || (s.rollNumber && linkedIds.has(s.rollNumber))) return true;
    if (verifiedOnly) return false;
    const sPhones = [normalizePhone(s.phone), normalizePhone(s.studentDetails?.parentPhone)].filter(Boolean);
    if (sPhones.some((p) => parentPhones.has(p))) return true;
    const sParentEmail = normalizeEmail(s.studentDetails?.parentEmail);
    if (parentEmail && sParentEmail && parentEmail === sParentEmail) return true;
    return false;
  });
}

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ['PARENT', 'ADMIN'], { skipCsrf: true });
  if (!auth.ok) return auth.response;

  const db = await getDb();
  const linkedStudents = findLinkedChildren(auth.user, db.users || []);
  const attendanceAll = db.attendance || [];
  const paymentsAll = db.payments || [];
  const submissionsAll = db.quizSubmissions || [];
  const certsAll = db.certificates || [];

  const childrenOverview = linkedStudents.map((stu) => {
    const stuAtt = attendanceAll.filter((a) => a.studentId === stu.id);
    const presentCount = stuAtt.filter((a) => a.status === 'PRESENT' || a.status === 'LATE').length;
    const totalClasses = stuAtt.length;
    const attendancePercent = totalClasses > 0 ? Math.round((presentCount / totalClasses) * 100) : null;

    const stuPays = paymentsAll
      .filter((p) => p.studentId === stu.id)
      .sort((a, b) => (a.paymentDate > b.paymentDate ? -1 : 1));
    const amountPaid = stuPays.reduce((s, p) => s + Number(p.amount || 0), 0);
    const totalFee = stu.studentDetails?.feeRecord?.totalFee ?? 1350;
    const concessionAmount = stu.studentDetails?.feeRecord?.concessionAmount ?? 0;
    const netFee = Math.max(0, totalFee - concessionAmount);
    const amountPending = Math.max(0, netFee - amountPaid);

    const stuSubs = submissionsAll.filter((s) => s.studentId === stu.id);
    const avgScore =
      stuSubs.length > 0
        ? Math.round(stuSubs.reduce((sum, s) => sum + Number(s.percentage || 0), 0) / stuSubs.length)
        : null;

    const stuCerts = certsAll.filter(
      (c) => c.studentId === stu.id || (stu.rollNumber && c.studentId === stu.rollNumber)
    );

    return {
      id: stu.id,
      name: stu.name,
      rollNumber: stu.rollNumber || stu.studentDetails?.rollNumber || '',
      classGrade: stu.studentDetails?.classGrade || '',
      schoolName: stu.studentDetails?.schoolName || '',
      attendance: {
        totalClasses,
        presentCount,
        absentCount: stuAtt.filter((a) => a.status === 'ABSENT').length,
        percentage: attendancePercent,
        recent: stuAtt.slice(0, 6),
      },
      fees: {
        totalFee,
        concessionAmount,
        netFee,
        amountPaid,
        amountPending,
        status: amountPending <= 0 ? 'PAID' : amountPaid > 0 ? 'PARTIALLY_PAID' : 'PENDING',
        payments: stuPays,
      },
      academics: {
        quizzesTaken: stuSubs.length,
        averageScore: avgScore,
        certificatesCount: stuCerts.length,
      },
    };
  });

  return NextResponse.json(
    {
      parent: {
        id: auth.user.id,
        name: auth.user.name,
        email: auth.user.email,
        phone: auth.user.phone,
        role: auth.user.role,
      },
      children: childrenOverview,
      announcements: (db.announcements || []).slice(0, 5),
      supportContacts: {
        phonePrimary: db.settings?.phonePrimary || '+91 9347758057',
        phoneSecondary: db.settings?.phoneSecondary || '',
        email: db.settings?.email || 'pragathilearnspaces@gmail.com',
      },
    },
    { headers: noCacheHeaders }
  );
}

const ParentInquirySchema = z.object({
  subject: z.string().trim().min(3).max(160),
  message: z.string().trim().min(10).max(2000),
});

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, ['PARENT', 'ADMIN']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const parsed = ParentInquirySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Valid subject and message required.' }, { status: 400 });
    }

    const nowIso = new Date().toISOString();
    await updateDb((dbState) => {
      if (!dbState.messages) dbState.messages = [];
      const msg: ContactMessage = {
        id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        name: auth.user.name,
        email: auth.user.email || '',
        phone: auth.user.phone || '',
        subject: `[Parent Portal] ${escapeHtml(parsed.data.subject)}`,
        message: escapeHtml(parsed.data.message),
        isRead: false,
        createdAt: nowIso,
      };
      dbState.messages.unshift(msg);

      if (!dbState.crmLeads) dbState.crmLeads = [];
      const lead: CrmLeadRecord = {
        id: `crm_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        source: 'DIRECT_ENQUIRY',
        referenceId: msg.id,
        name: auth.user.name,
        email: auth.user.email,
        phone: auth.user.phone,
        subject: msg.subject,
        notes: msg.message,
        stage: 'NEW',
        priority: 'HIGH',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      dbState.crmLeads.unshift(lead);
    });

    return NextResponse.json({
      success: true,
      message: 'Your guardian message has been prioritized in the Pragathi Learnspaces CRM Desk.',
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to submit request' }, { status: 500 });
  }
}
