import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { requireAuth } from '@/lib/auth/session';
import {
  getDb,
  updateDb,
  generateNextRollNumber,
  syncRollNumberSequence,
  getRollNumberStatus,
  updateSequenceIfHigher,
  noCacheHeaders,
  recordSecurityAuditLog,
} from '@/lib/db';
import { User, UserRole, UserStatus } from '@/lib/db/types';
import { triggerAutomationEvent } from '@/lib/automation/engine';
import { sanitizeUser } from '@/lib/security/sanitize';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN', 'INSTRUCTOR'], { skipCsrf: true });
  if (!auth.ok) return auth.response;
  const session = auth.session;

  const { searchParams } = new URL(req.url);
  let role = searchParams.get('role');

  // Instructors are scoped to viewing students
  if (session.role === 'INSTRUCTOR') {
    role = 'STUDENT';
  }

  const db = await getDb();
  let users = db.users || [];

  if (role) {
    users = users.filter((u) => u.role === role);
  }

  const safeUsers = users.map(sanitizeUser);
  return NextResponse.json({ users: safeUsers }, { headers: noCacheHeaders });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN']);
  if (!auth.ok) return auth.response;
  const session = auth.session;

  try {
    const body = await req.json();
    const {
      name,
      email,
      password,
      role,
      phone,
      studentDetails,
      instructorDetails,
    } = body;

    if (role === 'ADMIN' && !auth.user.isSuperAdmin) {
      return NextResponse.json(
        { error: 'Owner-level Super Admin privileges are required to create Administrator accounts.' },
        { status: 403 }
      );
    }

    const isStudent = role === 'STUDENT';

    if (!name || (!isStudent && !email) || !role) {
      return NextResponse.json(
        { error: 'Name and role are required.' },
        { status: 400 }
      );
    }

    const cleanEmail = email ? String(email).trim().toLowerCase() : undefined;
    const cleanPhone = phone ? String(phone).replace(/\D/g, '').slice(-10) : undefined;
    const db = await getDb();

    if (cleanEmail && db.users.some((u) => u.email && u.email.toLowerCase() === cleanEmail)) {
      return NextResponse.json(
        { error: 'A user with this email address already exists.' },
        { status: 400 }
      );
    }

    const rawPassword = password || cleanPhone || 'Pragathi2026!';
    const salt = bcrypt.genSaltSync(10);
    const passwordHash = bcrypt.hashSync(rawPassword, salt);

    let rollNumber: string | undefined = undefined;
    let enrichedStudentDetails = studentDetails;

    if (isStudent) {
      if (studentDetails?.rollNumber) {
        rollNumber = String(studentDetails.rollNumber).trim().toUpperCase();
        const numMatch = rollNumber.match(/PRG(\d+)/i);
        if (numMatch) {
          await updateSequenceIfHigher('student_roll_number', parseInt(numMatch[1], 10));
        }
      } else {
        const rollStatus = await getRollNumberStatus();
        rollNumber = rollStatus.vacantRollNumbers.length > 0 ? rollStatus.vacantRollNumbers[0] : await generateNextRollNumber();
      }

      enrichedStudentDetails = {
        ...studentDetails,
        rollNumber,
        studentId: rollNumber,
        studentCode: rollNumber,
        mustChangePassword: true,
      };
    }

    const newUser: User = {
      id: `usr_${role.toLowerCase()}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name: String(name).trim(),
      email: cleanEmail,
      passwordHash,
      role: role as UserRole,
      status: 'ACTIVE',
      phone: cleanPhone,
      rollNumber,
      mustChangePassword: isStudent,
      studentDetails: isStudent ? enrichedStudentDetails : undefined,
      instructorDetails: role === 'INSTRUCTOR' ? instructorDetails : undefined,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await updateDb((dbState) => {
      dbState.users.push(newUser);
    });

    if (isStudent && cleanPhone) {
      const origin = req.nextUrl?.origin || 'https://pragathi-learnspaces.vercel.app';
      const channels: ('WHATSAPP' | 'EMAIL')[] = cleanEmail ? ['WHATSAPP', 'EMAIL'] : ['WHATSAPP'];
      triggerAutomationEvent({
        event: 'CREDENTIALS_DISPATCH',
        studentId: rollNumber,
        studentName: newUser.name,
        recipientMobile: cleanPhone,
        recipientEmail: cleanEmail,
        performedBy: session.name || session.email || 'Admin',
        channels,
        metadata: {
          role: 'STUDENT',
          rollNumber,
          loginEmail: rollNumber,
          temporaryPassword: cleanPhone,
          classGrade: enrichedStudentDetails?.classGrade || '10',
          schoolName: enrichedStudentDetails?.schoolName || '',
          origin,
          portalUrl: `${origin}/login?email=${encodeURIComponent(rollNumber || '')}&role=STUDENT`,
        },
      }).catch((err) => console.warn('Auto-dispatch error on student creation:', err));
    }

    return NextResponse.json({ success: true, user: sanitizeUser(newUser) });
  } catch (error) {
    console.error('Create user error:', error);
    return NextResponse.json({ error: 'Failed to create user' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    const {
      id,
      name,
      email,
      password,
      status,
      phone,
      studentDetails,
      instructorDetails,
      allowRollNumberChange,
      rollNumber: incomingRollNumber,
    } = body;

    if (!id) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
    }

    const db = await getDb();
    const existing = db.users.find((u) => u.id === id);
    if (!existing) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (existing.role === 'ADMIN' && existing.id !== auth.user.id && !auth.user.isSuperAdmin) {
      return NextResponse.json(
        { error: 'Owner-level Super Admin privileges are required to modify another Administrator.' },
        { status: 403 }
      );
    }

    let targetRollToPersist: string | undefined;

    // Roll Number Permission Protection
    if (existing.role === 'STUDENT') {
      const currentAllottedRoll =
        existing.rollNumber ||
        existing.studentDetails?.rollNumber ||
        existing.studentDetails?.studentId;
      const targetRoll = (
        incomingRollNumber ||
        studentDetails?.rollNumber ||
        studentDetails?.studentId
      )
        ?.toString()
        .trim()
        .toUpperCase();

      if (currentAllottedRoll && targetRoll && targetRoll !== currentAllottedRoll) {
        if (!allowRollNumberChange) {
          return NextResponse.json(
            {
              error: `PERMISSION REQUIRED: Roll Number ${currentAllottedRoll} is officially allotted to this student and cannot be altered without explicit permission.`,
            },
            { status: 403 }
          );
        }

        // Validate that targetRoll is not already taken by another active student
        const isConflict = db.users.some(
          (u) =>
            u.id !== id &&
            u.role === 'STUDENT' &&
            (u.rollNumber?.toUpperCase() === targetRoll ||
              u.studentDetails?.rollNumber?.toUpperCase() === targetRoll)
        );
        if (isConflict) {
          return NextResponse.json(
            { error: `Roll Number ${targetRoll} is already allotted to another active student.` },
            { status: 400 }
          );
        }

        targetRollToPersist = targetRoll;
      }
    }

    let updatedUser: User | null = null;

    await updateDb((dbState) => {
      const index = dbState.users.findIndex((u) => u.id === id);
      if (index === -1) return;

      const current = dbState.users[index];

      if (name) current.name = String(name).trim();
      if (email !== undefined) current.email = email ? String(email).trim().toLowerCase() : undefined;
      if (status) current.status = status as UserStatus;
      if (phone !== undefined) current.phone = phone;
      if (studentDetails) current.studentDetails = { ...current.studentDetails, ...studentDetails };
      if (instructorDetails) current.instructorDetails = { ...current.instructorDetails, ...instructorDetails };

      if (current.role === 'STUDENT') {
        const currentAllottedRoll =
          current.rollNumber ||
          current.studentDetails?.rollNumber ||
          current.studentDetails?.studentId;

        if (targetRollToPersist && allowRollNumberChange) {
          // Explicitly permitted roll number alteration
          current.rollNumber = targetRollToPersist;
          if (current.studentDetails) {
            current.studentDetails.rollNumber = targetRollToPersist;
            current.studentDetails.studentId = targetRollToPersist;
            current.studentDetails.studentCode = targetRollToPersist;
          }

          // Cascade update to registrations and quizSubmissions
          dbState.registrations = (dbState.registrations || []).map((r) =>
            r.studentId === currentAllottedRoll
              ? { ...r, studentId: targetRollToPersist!, rollNumber: targetRollToPersist }
              : r
          );
          dbState.quizSubmissions = (dbState.quizSubmissions || []).map((q) =>
            q.studentId === currentAllottedRoll
              ? { ...q, studentId: targetRollToPersist! }
              : q
          );
        } else if (currentAllottedRoll) {
          // Preserve permanent allotment
          current.rollNumber = currentAllottedRoll;
          if (current.studentDetails) {
            current.studentDetails.rollNumber = currentAllottedRoll;
            current.studentDetails.studentId = currentAllottedRoll;
            current.studentDetails.studentCode = currentAllottedRoll;
          }
        }
      }

      if (password && password.trim().length >= 8) {
        const salt = bcrypt.genSaltSync(10);
        current.passwordHash = bcrypt.hashSync(password, salt);
        current.sessionVersion = (current.sessionVersion ?? 1) + 1;
        current.lastPasswordChangedAt = new Date().toISOString();
      }
      if (status && status !== 'ACTIVE') {
        current.sessionVersion = (current.sessionVersion ?? 1) + 1;
      }

      current.updatedAt = new Date().toISOString();
      updatedUser = current;
    });

    if (targetRollToPersist && allowRollNumberChange) {
      const numMatch = targetRollToPersist.match(/PRG(\d+)/i);
      if (numMatch) {
        await updateSequenceIfHigher('student_roll_number', parseInt(numMatch[1], 10));
      }
    }

    if (!updatedUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (password && password.trim().length >= 8) {
      await recordSecurityAuditLog({
        action: 'ADMIN_USER_PASSWORD_UPDATED',
        performedBy: auth.user.name,
        targetId: (updatedUser as User).id,
        targetType: 'AUTH',
      });
    }

    return NextResponse.json({ success: true, user: sanitizeUser(updatedUser as User) });
  } catch (error) {
    console.error('Update user error:', error);
    return NextResponse.json({ error: 'Failed to update user' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN']);
  if (!auth.ok) return auth.response;

  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
    }

    if (id === 'usr_admin_master' || id === auth.user.id) {
      return NextResponse.json(
        { error: 'The Owner / Master Administrator account or active self-session cannot be deleted.' },
        { status: 400 }
      );
    }

    const dbCheck = await getDb();
    const targetCheck = dbCheck.users.find((u) => u.id === id);
    if (targetCheck?.isSuperAdmin || (targetCheck?.role === 'ADMIN' && !auth.user.isSuperAdmin)) {
      return NextResponse.json(
        { error: 'Owner-level Super Admin authority is required to remove Administrator accounts.' },
        { status: 403 }
      );
    }

    let deletedStuRoll: string | undefined;

    await updateDb((dbState) => {
      const userToDelete = dbState.users.find((u) => u.id === id);
      dbState.users = (dbState.users || []).filter((u) => u.id !== id);
      if (userToDelete && userToDelete.role === 'STUDENT') {
        deletedStuRoll = userToDelete.rollNumber || userToDelete.studentDetails?.rollNumber || userToDelete.studentDetails?.studentId;
        const stuRoll = deletedStuRoll;
        dbState.registrations = (dbState.registrations || []).filter((r) => {
          if (stuRoll && r.studentId === stuRoll) return false;
          if (r.id === userToDelete.id) return false;
          if (userToDelete.email && r.email?.toLowerCase() === userToDelete.email.toLowerCase()) return false;
          return true;
        });
        dbState.quizSubmissions = (dbState.quizSubmissions || []).filter(
          (q) => q.studentId !== id && q.studentId !== stuRoll
        );
      }
    });

    if (deletedStuRoll) {
      await syncRollNumberSequence(deletedStuRoll);
    }

    return NextResponse.json({
      success: true,
      message: 'User deleted successfully',
      freedRollNumber: deletedStuRoll || null,
    }, { headers: noCacheHeaders });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to delete user' }, { status: 500, headers: noCacheHeaders });
  }
}
