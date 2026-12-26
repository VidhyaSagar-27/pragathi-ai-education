import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import {
  getDb,
  updateDb,
  recordSecurityAuditLog,
} from '@/lib/db';
import {
  hasNormalizedTables,
  upsertPendingSignupNormalized,
  getPendingSignupNormalized,
  deletePendingSignupNormalized,
} from '@/lib/db/normalized';
import { User, PendingSignupRecord } from '@/lib/db/types';
import { issueEmailOtp, verifyEmailOtp } from '@/lib/auth/otp';
import { signJwtToken, AUTH_COOKIE_NAME } from '@/lib/auth/jwt';
import { isSecureRequest } from '@/lib/auth/session';
import { sanitizeUser } from '@/lib/security/sanitize';
import { checkRateLimitDistributed, getClientIp } from '@/lib/security/rateLimit';
import { verifySameOriginRequest } from '@/lib/security/csrf';

const RequestSignupOtpSchema = z.object({
  step: z.literal('request-otp').default('request-otp'),
  name: z.string().trim().min(2, 'Full name is required (min 2 characters)').max(120),
  email: z.string().trim().email('Please enter a valid email address').max(160),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters long')
    .max(128)
    .refine(
      (v) => /[a-zA-Z]/.test(v) && /[0-9]/.test(v),
      'Password must contain at least one letter and one number'
    ),
  phone: z.string().trim().max(20).optional(),
  classGrade: z.string().trim().max(50).optional(),
  schoolName: z.string().trim().max(150).optional(),
  parentName: z.string().trim().max(120).optional(),
  guardianEmail: z
    .string()
    .trim()
    .email('Please enter a valid parent or guardian email address')
    .max(160)
    .optional()
    .or(z.literal('')),
  location: z.string().trim().max(120).optional(),
  isMinor: z.boolean().optional(),
  consentAccepted: z.boolean().optional(),
  guardianConsentAccepted: z.boolean().optional(),
});

const VerifySignupOtpSchema = z.object({
  step: z.literal('verify-otp'),
  email: z.string().trim().email('Valid email address is required').max(160),
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit verification code sent to your email.'),
});

function isPublicSignupEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ENABLE_PUBLIC_SIGNUP !== 'false';
}

export async function POST(req: NextRequest) {
  if (!verifySameOriginRequest(req)) {
    return NextResponse.json({ error: 'Cross-site request rejected.' }, { status: 403 });
  }

  if (!isPublicSignupEnabled()) {
    return NextResponse.json(
      { error: 'Public self-registration is currently disabled by administrator policy.' },
      { status: 403 }
    );
  }

  const clientIp = getClientIp(req);
  const ipLimit = await checkRateLimitDistributed(`signup:ip:${clientIp}`, {
    maxAttempts: 12,
    windowMs: 15 * 60 * 1000,
    lockDurationMs: 15 * 60 * 1000,
  });

  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: `Too many registration attempts. Please try again in ${ipLimit.retryAfterSeconds}s.` },
      { status: 429, headers: { 'Retry-After': String(ipLimit.retryAfterSeconds) } }
    );
  }

  try {
    const rawBody = await req.json();

    // STEP 2: Verify 6-digit Email OTP and activate account
    if (rawBody?.step === 'verify-otp') {
      const parsedVerify = VerifySignupOtpSchema.safeParse(rawBody);
      if (!parsedVerify.success) {
        return NextResponse.json(
          { error: parsedVerify.error.issues[0]?.message || 'Valid email and 6-digit code required.' },
          { status: 400 }
        );
      }

      const cleanEmail = parsedVerify.data.email.trim().toLowerCase();

      // Retrieve pending signup record first so minor guardian verification can be enforced cleanly
      let pending = await getPendingSignupNormalized(cleanEmail);
      if (!pending) {
        const dbNow = await getDb(true);
        pending =
          (dbNow.pendingSignups || []).find(
            (p) => p.email.toLowerCase() === cleanEmail && p.expiresAt > Date.now()
          ) || null;
      }

      if (!pending || pending.classGrade === '__PARENT_ROLE__') {
        return NextResponse.json(
          {
            error:
              pending?.classGrade === '__PARENT_ROLE__'
                ? 'Please complete Parent registration using the Parent verification flow.'
                : 'Registration session expired. Please request a fresh verification code.',
          },
          { status: 400 }
        );
      }

      const isMinorSignup =
        Boolean(pending.parentName) ||
        ['6', '7', '8', '9', '10', '11', '12'].includes(String(pending.classGrade || '').trim());

      let otpVerificationTargetEmail = cleanEmail;
      if (isMinorSignup) {
        const dbChallenges = await getDb(true);
        const guardianChallenge = (dbChallenges.otpChallenges || []).find(
          (c) =>
            c.identifier === cleanEmail &&
            c.purpose === 'ACCOUNT_ACTIVATION' &&
            !c.used &&
            c.email &&
            c.email.toLowerCase() !== cleanEmail
        );
        if (!guardianChallenge) {
          return NextResponse.json(
            {
              error:
                'Verified parent or lawful guardian approval is required before activating a minor account.',
            },
            { status: 403 }
          );
        }
        otpVerificationTargetEmail = guardianChallenge.email.toLowerCase();
      }

      const otpResult = await verifyEmailOtp({
        email: otpVerificationTargetEmail,
        code: parsedVerify.data.code,
        purpose: 'ACCOUNT_ACTIVATION',
      });

      if (!otpResult.valid) {
        await recordSecurityAuditLog({
          action: 'PUBLIC_SIGNUP_OTP_FAILED',
          performedBy: cleanEmail,
          targetId: cleanEmail,
          targetType: 'AUTH',
          details: { reason: otpResult.reason || 'invalid', clientIp, isMinorSignup },
        });
        return NextResponse.json(
          { error: otpResult.reason || 'Invalid or expired verification code.' },
          { status: 400 }
        );
      }

      // Re-check uniqueness safely before issuing roll number
      const currentDb = await getDb(true);
      const alreadyExists = (currentDb.users || []).some(
        (u) =>
          (u.email && u.email.toLowerCase() === cleanEmail) ||
          (u.verifiedEmail && u.verifiedEmail.toLowerCase() === cleanEmail)
      );
      if (alreadyExists) {
        return NextResponse.json(
          { error: 'An active account with this email already exists. Please sign in.' },
          { status: 409 }
        );
      }

      const nowIso = new Date().toISOString();
      const cleanPhone = pending.phone ? pending.phone.replace(/\D/g, '').slice(-10) : '';

      // Policy: Public Email OTP accounts activate as open LEARNER accounts only.
      // They are NEVER auto-enrolled into paid student batches or assigned a PRGxxx batch roll number.
      const newUser: User = {
        id: `usr_lrn_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        name: pending.name,
        email: cleanEmail,
        verifiedEmail: cleanEmail,
        emailVerified: true,
        passwordHash: pending.passwordHash,
        role: 'LEARNER',
        status: 'ACTIVE',
        phone: cleanPhone || undefined,
        mustChangePassword: false,
        sessionVersion: 1,
        learnerDetails: {
          track: pending.classGrade || 'Open Online Track',
          organization: pending.schoolName || 'Independent Learner',
          location: pending.location || '',
          isMinor: isMinorSignup,
          consentAccepted: true,
          guardianConsentAccepted: isMinorSignup ? true : undefined,
          guardianName: pending.parentName || undefined,
          guardianEmail: isMinorSignup ? otpVerificationTargetEmail : undefined,
          guardianVerificationStatus: isMinorSignup ? 'VERIFIED' : undefined,
          guardianVerificationMethod: isMinorSignup ? 'GUARDIAN_EMAIL_OTP' : undefined,
          guardianVerifiedAt: isMinorSignup ? nowIso : undefined,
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
        action: 'PUBLIC_LEARNER_ACTIVATED',
        performedBy: newUser.name,
        targetId: newUser.id,
        targetType: 'LEARNER',
        details: {
          email: cleanEmail,
          emailVerified: true,
          autoBatchEnrolled: false,
          isMinorSignup,
          guardianVerificationMethod: isMinorSignup ? 'GUARDIAN_EMAIL_OTP' : 'NONE',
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
        mfaVerified: true,
      });

      const res = NextResponse.json({
        success: true,
        message: 'Email verified and account activated! Welcome to your open Pragathi Learnspaces portal.',
        role: 'LEARNER',
        user: sanitizeUser(newUser),
        redirectUrl: '/learner',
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

    // STEP 1: Validate registration fields, stage pending signup, dispatch Email OTP
    const parsedReq = RequestSignupOtpSchema.safeParse(rawBody);
    if (!parsedReq.success) {
      return NextResponse.json(
        { error: parsedReq.error.issues[0]?.message || 'Please complete all required fields.' },
        { status: 400 }
      );
    }

    const cleanEmail = parsedReq.data.email.trim().toLowerCase();
    const minorFlow =
      parsedReq.data.isMinor === true ||
      ['6', '7', '8', '9', '10', '11', '12'].includes(String(parsedReq.data.classGrade || '').trim());

    if (parsedReq.data.consentAccepted !== true) {
      return NextResponse.json(
        { error: 'Please review and agree to the Privacy Policy and Terms of Service.' },
        { status: 400 }
      );
    }

    const cleanGuardianEmail = String(parsedReq.data.guardianEmail || '').trim().toLowerCase();
    if (minorFlow) {
      if (
        parsedReq.data.guardianConsentAccepted !== true ||
        !parsedReq.data.parentName ||
        parsedReq.data.parentName.trim().length < 2
      ) {
        return NextResponse.json(
          {
            error:
              'Separate parent or lawful guardian name and explicit parental consent are required for minor registrants.',
          },
          { status: 400 }
        );
      }
      if (!cleanGuardianEmail || cleanGuardianEmail === cleanEmail) {
        return NextResponse.json(
          {
            error:
              'A verified Parent / Lawful Guardian email address (distinct from the student email) is required before a minor account can be activated.',
          },
          { status: 400 }
        );
      }
    }
    const cleanPhone = parsedReq.data.phone
      ? parsedReq.data.phone.replace(/\D/g, '').slice(-10)
      : '';

    const db = await getDb(true);
    const duplicateUser = (db.users || []).find(
      (u) =>
        (u.email && u.email.toLowerCase() === cleanEmail) ||
        (u.verifiedEmail && u.verifiedEmail.toLowerCase() === cleanEmail)
    );

    if (duplicateUser) {
      await recordSecurityAuditLog({
        action: 'PUBLIC_SIGNUP_EXISTING_EMAIL_ATTEMPT',
        performedBy: cleanEmail,
        targetId: cleanEmail,
        targetType: 'AUTH',
        details: { clientIp },
      });
      // Uniform anti-enumeration response
      return NextResponse.json({
        success: true,
        message:
          'If this email is eligible for registration, a 6-digit verification code has been dispatched. Check your inbox or sign in if you already have an account.',
      });
    }

    const now = Date.now();
    const nowIsoConsent = new Date(now).toISOString();
    const passwordHash = bcrypt.hashSync(parsedReq.data.password, 10);
    const pendingRecord: PendingSignupRecord = {
      id: `pending_${now}_${Math.random().toString(36).substring(2, 7)}`,
      email: cleanEmail,
      name: parsedReq.data.name,
      phone: cleanPhone || undefined,
      classGrade: parsedReq.data.classGrade || undefined,
      schoolName: parsedReq.data.schoolName || undefined,
      parentName: parsedReq.data.parentName || undefined,
      location: parsedReq.data.location || undefined,
      passwordHash,
      consentAccepted: parsedReq.data.consentAccepted,
      guardianConsentAccepted: parsedReq.data.guardianConsentAccepted,
      consentRecordedAt: parsedReq.data.consentAccepted ? nowIsoConsent : undefined,
      policyVersion: parsedReq.data.consentAccepted ? '2026-12-12' : undefined,
      expiresAt: now + 30 * 60 * 1000,
      createdAt: now,
    };

    if (parsedReq.data.consentAccepted || parsedReq.data.guardianConsentAccepted) {
      await recordSecurityAuditLog({
        action: minorFlow ? 'PUBLIC_SIGNUP_GUARDIAN_PENDING' : 'PUBLIC_SIGNUP_CONSENT_RECORDED',
        performedBy: parsedReq.data.name,
        targetId: cleanEmail,
        targetType: 'AUTH',
        details: {
          consentAccepted: Boolean(parsedReq.data.consentAccepted),
          guardianConsentAccepted: Boolean(parsedReq.data.guardianConsentAccepted),
          isMinor: minorFlow,
          hasGuardianName: Boolean(parsedReq.data.parentName),
          guardianVerificationMethod: minorFlow ? 'GUARDIAN_EMAIL_OTP' : 'NONE',
          policyVersion: '2026-12-12',
        },
      });
    }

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

    const otpRecipientEmail = minorFlow ? cleanGuardianEmail : cleanEmail;
    const otpRecipientName = minorFlow
      ? parsedReq.data.parentName || 'Parent / Lawful Guardian'
      : parsedReq.data.name;

    const delivery = await issueEmailOtp({
      identifier: cleanEmail,
      email: otpRecipientEmail,
      recipientName: otpRecipientName,
      purpose: 'ACCOUNT_ACTIVATION',
    });

    if (delivery.deliveryStatus === 'RATE_LIMITED') {
      return NextResponse.json(
        {
          error: `Please wait ${delivery.cooldownRemainingSeconds || 60} seconds before requesting another verification code.`,
        },
        {
          status: 429,
          headers: { 'Retry-After': String(delivery.cooldownRemainingSeconds || 60) },
        }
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

    return NextResponse.json({
      success: true,
      deliveryStatus: delivery.deliveryStatus,
      guardianVerificationRequired: minorFlow,
      pendingGuardianApproval: minorFlow,
      verificationTarget: otpRecipientEmail,
      expiresInMinutes: 10,
      message: minorFlow
        ? `Pending Guardian Verification: A 6-digit approval code was sent to the Parent / Lawful Guardian email (${cleanGuardianEmail}). Minor account activation remains pending until guardian verification completes.`
        : 'Verification code sent! Enter the 6-digit code sent to your email address to activate your Pragathi Learnspaces account.',
    });
  } catch (err: any) {
    console.error('Public account registration error:', err);
    return NextResponse.json(
      { error: err.message || 'Registration service temporarily unavailable.' },
      { status: 500 }
    );
  }
}
