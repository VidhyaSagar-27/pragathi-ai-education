import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { getDb, noCacheHeaders } from '@/lib/db';
import { User } from '@/lib/db/types';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN', 'INSTRUCTOR', 'STUDENT'], { skipCsrf: true });
  if (!auth.ok) return auth.response;
  const session = auth.session;

  const { searchParams } = new URL(req.url);
  const requestedId = searchParams.get('studentId');
  // Allow admins/instructors to view any student; students can ONLY view their own records
  let studentId = session.userId;
  if (session.role === 'STUDENT' && requestedId) {
    const allowedSelf = [
      auth.user.id,
      auth.user.studentDetails?.studentId,
      auth.user.rollNumber,
    ].filter(Boolean);
    if (!allowedSelf.includes(requestedId)) {
      return NextResponse.json(
        { error: 'Forbidden: students cannot access another student’s academic or fee records.' },
        { status: 403, headers: noCacheHeaders }
      );
    }
  }
  if (session.role === 'ADMIN' || session.role === 'INSTRUCTOR') {
    if (requestedId) studentId = requestedId;
  }

  const db = await getDb();
  const student = (db.users || []).find((u: User) => u.id === studentId);

  if (!student) {
    return NextResponse.json({ error: 'Student record not found' }, { status: 404, headers: noCacheHeaders });
  }

  // Attendance calculation
  const studentAttendance = (db.attendance || [])
    .filter((a) => a.studentId === studentId)
    .sort((a, b) => (a.date > b.date ? -1 : 1));

  const totalClasses = studentAttendance.length;
  const presentCount = studentAttendance.filter((a) => a.status === 'PRESENT' || a.status === 'LATE').length;
  const absentCount = studentAttendance.filter((a) => a.status === 'ABSENT').length;
  const attendancePercentage = totalClasses > 0 ? Number(((presentCount / totalClasses) * 100).toFixed(1)) : null;

  // Fee calculation
  const studentPayments = (db.payments || [])
    .filter((p) => p.studentId === studentId)
    .sort((a, b) => (a.paymentDate > b.paymentDate ? -1 : 1));

  const totalFee = student.studentDetails?.feeRecord?.totalFee !== undefined
    ? student.studentDetails.feeRecord.totalFee
    : 1350;
  const concessionAmount = student.studentDetails?.feeRecord?.concessionAmount || 0;
  const concessionReason = student.studentDetails?.feeRecord?.concessionReason || '';
  const netFee = Math.max(0, totalFee - concessionAmount);

  const amountPaid = studentPayments.reduce((acc, p) => acc + (p.amount || 0), 0);
  const amountPending = Math.max(0, netFee - amountPaid);

  let feeStatus = 'PENDING';
  if (netFee === 0 || (netFee > 0 && amountPaid >= netFee)) {
    feeStatus = 'PAID';
  } else if (amountPaid > 0) {
    feeStatus = 'PARTIALLY_PAID';
  }

  return NextResponse.json(
    {
      student: {
        id: student.id,
        name: student.name,
        rollNumber: student.rollNumber || student.studentDetails?.rollNumber || '',
        schoolName: student.studentDetails?.schoolName || '',
        classGrade: student.studentDetails?.classGrade || '',
        photoUrl: student.studentDetails?.photoUrl || '',
      },
      attendance: {
        totalClasses,
        presentCount,
        absentCount,
        percentage: attendancePercentage,
        history: studentAttendance,
      },
      fees: {
        totalFee,
        concessionAmount,
        concessionReason,
        netFee,
        amountPaid,
        amountPending,
        status: feeStatus,
        lastPaymentDate: studentPayments[0]?.paymentDate || null,
        payments: studentPayments,
      },
    },
    { headers: noCacheHeaders }
  );
}
