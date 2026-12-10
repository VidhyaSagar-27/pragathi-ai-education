import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { checkRateLimit, getClientIp } from '@/lib/security/rateLimit';

export const dynamic = 'force-dynamic';

/**
 * Public Application Status Tracker (Hardened)
 * Lookup by Registration ID (REG-...) returns ONLY high-level review status without
 * exposing plaintext passwords, mobile numbers, fees, attendance percentages, or photographs.
 */
export async function GET(req: NextRequest) {
  const clientIp = getClientIp(req);
  const limit = checkRateLimit(`appstatus:ip:${clientIp}`, {
    maxAttempts: 25,
    windowMs: 15 * 60 * 1000,
    lockDurationMs: 10 * 60 * 1000,
  });

  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many status checks. Retry in ${limit.retryAfterSeconds}s.` },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    );
  }

  try {
    const { searchParams } = new URL(req.url);
    const identifier = searchParams.get('identifier')?.trim();

    if (!identifier || identifier.length < 4) {
      return NextResponse.json(
        { error: 'Please enter a valid Registration ID (e.g. REG-2026-0001).' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const upperId = identifier.toUpperCase();

    const matchedReg = (db.registrations || []).find(
      (r) => r.id.toUpperCase() === upperId || (r.studentId && r.studentId.toUpperCase() === upperId)
    );

    if (matchedReg) {
      const assignedRoll = matchedReg.rollNumber || matchedReg.studentId || '';
      const firstName = (matchedReg.studentName || 'Applicant').split(' ')[0];
      return NextResponse.json({
        found: true,
        status: matchedReg.status,
        application: {
          id: matchedReg.id,
          applicantLabel: `${firstName}`,
          classGrade: matchedReg.classGrade,
          submittedAt: matchedReg.createdAt,
          reviewedAt: matchedReg.approvedAt || matchedReg.acceptedAt,
          status: matchedReg.status,
          accountActivated: matchedReg.status === 'ACCEPTED' && Boolean(assignedRoll),
          rollNumberHint: assignedRoll ? `${assignedRoll.slice(0, 3)}***${assignedRoll.slice(-2)}` : null,
        },
      });
    }

    const matchedStudent = (db.users || []).find(
      (u) =>
        u.role === 'STUDENT' &&
        ((u.studentDetails?.rollNumber && u.studentDetails.rollNumber.toUpperCase() === upperId) ||
          (u.studentDetails?.studentId && u.studentDetails.studentId.toUpperCase() === upperId))
    );

    if (matchedStudent) {
      const firstName = (matchedStudent.name || 'Student').split(' ')[0];
      return NextResponse.json({
        found: true,
        status: 'ACCEPTED',
        application: {
          id: matchedStudent.studentDetails?.rollNumber || 'ENROLLED',
          applicantLabel: firstName,
          classGrade: matchedStudent.studentDetails?.classGrade || 'N/A',
          status: 'ACCEPTED',
          accountActivated: true,
        },
      });
    }

    return NextResponse.json({
      found: false,
      message: 'No application matched that Registration ID. Double-check your reference ID or contact admissions.',
    });
  } catch (error) {
    console.error('Application status error:', error);
    return NextResponse.json({ error: 'Unable to check application status right now.' }, { status: 500 });
  }
}
