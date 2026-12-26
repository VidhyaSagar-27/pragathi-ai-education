import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { getDb, recordSecurityAuditLog, updateDb } from '@/lib/db';
import {
  deletePendingSignupNormalized,
  getPendingSignupNormalized,
  hasNormalizedTables,
  upsertPendingSignupNormalized,
} from '@/lib/db/normalized';
import type { PendingSignupRecord, User } from '@/lib/db/types';
import { issueEmailOtp, verifyEmailOtp } from '@/lib/auth/otp';
import { AUTH_COOKIE_NAME, signJwtToken } from '@/lib/auth/jwt';
import { isSecureRequest } from '@/lib/auth/session';
import { sanitizeUser } from '@/lib/security/sanitize';
import { checkRateLimitDistributed, getClientIp } from '@/lib/security/rateLimit';
import { verifySameOriginRequest } from '@/lib/security/csrf';
import { calculateNameSimilarity, normalizePhone } from '@/lib/family/normalization';

const PARENT_PENDING_TAG = '__PARENT_ROLE__';

const RequestParentOtpSchema = z.object({
  step: z.literal('request-otp').default('request-otp'),
  name: z.string().trim().min(2, 'Parent / Guardian full name is required').max(120),
  email: z.string().trim().email('Please enter a valid email address').max(160),
  phone: z.string().trim().min(10, 'Registered 10-digit mobile number is required').max(20),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long')
    .max(128)
    .refine(
      (v) => /[a-zA-Z]/.test(v) && /[0-9]/.test(v),
      'Password must contain at least one letter and one number'
    ),
  studentRollNumber: z.string().trim().min(3, 'Student ID / Roll Number is required').max(32),
  studentName: z.string().trim().min(2, 'Enrolled Student Full Name is required').max(120),
  relationship: z.string().trim().max(40).optional(),
  consentAccepted: z.boolean().optional(),
});

const VerifyParentOtpSchema = z.object({
  step: z.literal('verify-otp'),
  email: z.string().trim().email('Valid email address is required').max(160),
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit verification code sent to your email.'),
});

function isPublicSignupEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ENABLE_PUBLIC_SIGNUP !== 'false';
}

function findMatchingStudentRecord(
  users: User[],
  studentRollNumber: string,
  studentName: string,
  phone: string
): User | null {
  const cleanRoll = studentRollNumber.trim().toUpperCase();
  const cleanPhone = normalizePhone(phone);
  if (cleanPhone.length !== 10 || !cleanRoll) return null;

  for (const u of users) {
    if (u.role !== 'STUDENT' || u.status !== 'ACTIVE') continue;
    const rollCandidates = [
      u.rollNumber,
      u.studentDetails?.rollNumber,
      u.studentDetails?.studentId,
      u.studentDetails?.studentCode,
    ]
      .filter(Boolean)
      .map((r) => String(r).trim().toUpperCase());

    if (!rollCandidates.includes(cleanRoll)) continue;

    const phoneCandidates = [u.phone, u.studentDetails?.parentPhone]
      .map((p) => normalizePhone(p))
      .filter((p) => p.length === 10);

    if (!phoneCandidates.includes(cleanPhone)) continue;

    if (calculateNameSimilarity(u.name, studentName) < 0.85) continue;

    return u;
  }

  return null;
}

export async function POST(req: NextRequest) {
  if (!verifySameOriginRequest(req)) {
    return NextResponse.json({ error: 'Cross-site request rejected.' }, { status: 403 });
  }

  if (!isPublicSignupEnabled()) {
    return NextResponse.json(
      { error: 'Public registration is currently disabled by administrator policy.' },
      { status: 403 }
    );
  }

  const clientIp = getClientIp(req);
  const ipLimit = await checkRateLimitDistributed(`parent-signup:ip:${clientIp}`, {
    maxAttempts: 12,
    windowMs: 15 * 60 * 1000,
    lockDurationMs: 15 * 60 * 1000,
  });

  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: `Too many parent registration attempts. Retry in ${ipLimit.retryAfterSeconds}s.` },
      { status: 429, headers: { 'Retry-After': String(ipLimit.retryAfterSeconds) } }
    );
  }

  try {
    const rawBody = await req.json();

    // STEP 2: Verify 6-digit Email OTP and create verified linked PARENT account
    if (rawBody?.step === 'verify-otp') {
      const parsedVerify = VerifyParentOtpSchema.safeParse(rawBody);
      if (!parsedVerify.success) {
        return NextResponse.json(
          { error: parsedVerify.error.issues[0]?.message || 'Valid email and 6-digit code required.' },
          { status: 400 }
        );
      }

      const cleanEmail = parsedVerify.data.email.trim().toLowerCase();

      let pending = await getPendingSignupNormalized(cleanEmail);
      if (!pending) {
        const dbNow = await getDb(true);
        pending =
          (dbNow.pendingSignups || []).find(
            (p) => p.email.toLowerCase() === cleanEmail && p.expiresAt > Date.now()
          ) || null;
      }

      if (!pending || pending.classGrade !== PARENT_PENDING_TAG || !pending.schoolName) {
        return NextResponse.json(
          { error: 'Parent registration session expired or not found. Please start verification again.' },
          { status: 400 }
        );
      }

      const otpResult = await verifyEmailOtp({
        email: cleanEmail,
        code: parsedVerify.data.code,
        purpose: 'ACCOUNT_ACTIVATION',
      });

      if (!otpResult.valid) {
        await recordSecurityAuditLog({
          action: 'PARENT_SIGNUP_OTP_FAILED',
          performedBy: cleanEmail,
          targetId: cleanEmail,
          targetType: 'AUTH',
          details: { reason: otpResult.reason || 'invalid', clientIp },
        });
        return NextResponse.json(
          { error: otpResult.reason || 'Invalid or expired verification code.' },
          { status: 400 }
        );
      }

      const currentDb = await getDb(true);
      const duplicateUser = (currentDb.users || []).some(
        (u) =>
          (u.email && u.email.toLowerCase() === cleanEmail) ||
          (u.verifiedEmail && u.verifiedEmail.toLowerCase() === cleanEmail)
      );
      if (duplicateUser) {
        return NextResponse.json(
          { error: 'An active account with this email already exists. Please sign in to the Parent Portal.' },
          { status: 409 }
        );
      }

      const matchedStudent = (currentDb.users || []).find(
        (u) => u.id === pending!.schoolName && u.role === 'STUDENT' && u.status === 'ACTIVE'
      );
      if (!matchedStudent) {
        return NextResponse.json(
          { error: 'Linked student record is no longer active. Please contact administration.' },
          { status: 400 }
        );
      }

      const nowIso = new Date().toISOString();
      const cleanPhone = normalizePhone(pending.phone);
      const studentRoll =
        matchedStudent.rollNumber ||
        matchedStudent.studentDetails?.rollNumber ||
        pending.parentName ||
        '';

      const newUser: User = {
        id: `usr_par_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        name: pending.name,
        email: cleanEmail,
        verifiedEmail: cleanEmail,
        emailVerified: true,
        passwordHash: pending.passwordHash,
        role: 'PARENT',
        status: 'ACTIVE',
        phone: cleanPhone || undefined,
        mustChangePassword: false,
        sessionVersion: 1,
        parentDetails: {
          linkedStudentIds: [matchedStudent.id],
          linkedPhones: cleanPhone ? [cleanPhone] : [],
          relation: pending.location || 'Parent / Guardian',
          verifiedStudentRollNumber: studentRoll,
          verifiedAt: nowIso,
          verifiedStudentLinkOnly: true,
          consentAccepted: true,
          consentRecordedAt: pending.consentRecordedAt || nowIso,
          policyVersion: pending.policyVersion || '2026-12-12',
        },
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      await updateDb((db) => {
        if (!db.users) db.users = [];
        db.users.push(newUser);
        db.pendingSignups = (db.pendingSignups || []).filter(
          (p) => p.email.toLowerCase() !== cleanEmail && p.expiresAt > Date.now()
        );
      });
      await deletePendingSignupNormalized(cleanEmail).catch(() => {});

      await recordSecurityAuditLog({
        action: 'PUBLIC_PARENT_ACTIVATED',
        performedBy: newUser.name,
        targetId: newUser.id,
        targetType: 'PARENT',
        details: {
          email: cleanEmail,
          linkedStudentId: matchedStudent.id,
          linkedStudentRoll: studentRoll,
          policyVersion: '2026-12-12',
        },
      });

      const token = await signJwtToken({
        userId: newUser.id,
        email: newUser.email,
        role: newUser.role,
        name: newUser.name,
        isSuperAdmin: false,
        sv: 1,
        purpose: 'SESSION',
        mfaVerified: false,
      });

      const res = NextResponse.json({
        success: true,
        message: 'Parent account verified and linked! Redirecting to your Parent Portal.',
        role: 'PARENT',
        user: sanitizeUser(newUser),
        linkedStudentName: matchedStudent.name,
        linkedStudentRollNumber: studentRoll,
        redirectUrl: '/parent',
      });

      res.cookies.set(AUTH_COOKIE_NAME, token, {
        httpOnly: true,
        secure: isSecureRequest(req),
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      });

      return res;
    }

    // STEP 1: Verify existing student record, validate password & consent, and dispatch Email OTP
    const parsedReq = RequestParentOtpSchema.safeParse(rawBody);
    if (!parsedReq.success) {
      return NextResponse.json(
        { error: parsedReq.error.issues[0]?.message || 'Please complete all required fields.' },
        { status: 400 }
      );
    }

    if (parsedReq.data.consentAccepted !== true) {
      return NextResponse.json(
        { error: 'Please review and agree to the Privacy Policy and Terms of Service.' },
        { status: 400 }
      );
    }

    const cleanPhone = normalizePhone(parsedReq.data.phone);
    if (cleanPhone.length !== 10) {
      return NextResponse.json(
        { error: 'Please enter a valid 10-digit registered mobile number.' },
        { status: 400 }
      );
    }

    const cleanEmail = parsedReq.data.email.trim().toLowerCase();
    const db = await getDb(true);

    // Strictly verify existing student record BEFORE linking or dispatching OTP
    const matchedStudent = findMatchingStudentRecord(
      db.users || [],
      parsedReq.data.studentRollNumber,
      parsedReq.data.studentName,
      cleanPhone
    );

    if (!matchedStudent) {
      await recordSecurityAuditLog({
        action: 'PARENT_SIGNUP_STUDENT_VERIFICATION_FAILED',
        performedBy: cleanEmail,
        targetId: parsedReq.data.studentRollNumber.trim().toUpperCase().slice(0, 32),
        targetType: 'AUTH',
        details: { clientIp },
      });
      return NextResponse.json(
        {
          error:
            'We could not verify an active Pragathi student matching that Student ID / Roll Number, Student Name, and Registered Mobile Number.',
        },
        { status: 403 }
      );
    }

    const duplicateUser = (db.users || []).some(
      (u) =>
        (u.email && u.email.toLowerCase() === cleanEmail) ||
        (u.verifiedEmail && u.verifiedEmail.toLowerCase() === cleanEmail)
    );
    if (duplicateUser) {
      await recordSecurityAuditLog({
        action: 'PARENT_SIGNUP_EXISTING_EMAIL_ATTEMPT',
        performedBy: cleanEmail,
        targetId: matchedStudent.id,
        targetType: 'AUTH',
        details: { clientIp },
      });
      return NextResponse.json(
        {
          error:
            'An account with this email already exists. Please sign in on the Parent / Guardian Portal tab or reset your password.',
        },
        { status: 409 }
      );
    }

    const now = Date.now();
    const nowIsoConsent = new Date(now).toISOString();
    const passwordHash = bcrypt.hashSync(parsedReq.data.password, 10);
    const matchedRoll =
      matchedStudent.rollNumber ||
      matchedStudent.studentDetails?.rollNumber ||
      parsedReq.data.studentRollNumber.trim().toUpperCase();

    const pendingRecord: PendingSignupRecord = {
      id: `pending_par_${now}_${Math.random().toString(36).substring(2, 7)}`,
      email: cleanEmail,
      name: parsedReq.data.name,
      phone: cleanPhone,
      classGrade: PARENT_PENDING_TAG,
      schoolName: matchedStudent.id,
      parentName: matchedRoll,
      location: parsedReq.data.relationship?.trim() || 'Parent / Guardian',
      passwordHash,
      consentAccepted: true,
      consentRecordedAt: nowIsoConsent,
      policyVersion: '2026-12-12',
      expiresAt: now + 30 * 60 * 1000,
      createdAt: now,
    };

    if (await hasNormalizedTables()) {
      await upsertPendingSignupNormalized(pendingRecord);
    } else {
      await updateDb((dbState) => {
        const list = (dbState.pendingSignups || []).filter(
          (p) => p.email.toLowerCase() !== cleanEmail && p.expiresAt > now
        );
        list.unshift(pendingRecord);
        dbState.pendingSignups = list.slice(0, 200);
      });
    }

    const delivery = await issueEmailOtp({
      identifier: cleanEmail,
      email: cleanEmail,
      recipientName: parsedReq.data.name,
      purpose: 'ACCOUNT_ACTIVATION',
    });

    if (delivery.deliveryStatus === 'RATE_LIMITED') {
      return NextResponse.json(
        {
          error: `Please wait ${delivery.cooldownRemainingSeconds || 60} seconds before requesting another verification code.`,
        },
        { status: 429, headers: { 'Retry-After': String(delivery.cooldownRemainingSeconds || 60) } }
      );
    }

    if (delivery.deliveryStatus === 'FAILED' || delivery.deliveryStatus === 'NOT_CONFIGURED') {
      return NextResponse.json(
        {
          error:
            delivery.deliveryError ||
            'Unable to deliver verification email at the moment. Please contact office support at pragathilearnspaces@gmail.com.',
        },
        { status: 503 }
      );
    }

    await recordSecurityAuditLog({
      action: 'PARENT_SIGNUP_OTP_DISPATCHED',
      performedBy: parsedReq.data.name,
      targetId: matchedStudent.id,
      targetType: 'AUTH',
      details: {
        email: cleanEmail,
        linkedStudentRoll: matchedRoll,
        policyVersion: '2026-12-12',
      },
    });

    return NextResponse.json({
      success: true,
      deliveryStatus: delivery.deliveryStatus,
      verifiedStudentRollNumber: matchedRoll,
      expiresInMinutes: 10,
      message: `Student record ${matchedRoll} verified! Enter the 6-digit verification code sent to ${cleanEmail} to activate your Parent account.`,
    });
  } catch (err: any) {
    console.error('Parent registration error:', err);
    return NextResponse.json(
      { error: err.message || 'Parent registration service temporarily unavailable.' },
      { status: 500 }
    );
  }
}
