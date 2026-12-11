import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb, recordSecurityAuditLog } from '@/lib/db';
import { verifyEmailOtp } from '@/lib/auth/otp';
import { signJwtToken } from '@/lib/auth/jwt';
import { checkRateLimitDistributed, getClientIp } from '@/lib/security/rateLimit';
import { verifySameOriginRequest } from '@/lib/security/csrf';

const VerifyOtpSchema = z.object({
  identifier: z.string().trim().min(3).max(160),
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit verification code.'),
  purpose: z.enum(['PASSWORD_RESET', 'EMAIL_VERIFICATION']).default('PASSWORD_RESET'),
});

/**
 * POST /api/auth/otp/verify
 * Verifies a single-use Email OTP code and issues a short-lived signed reset token (purpose: 'OTP_RESET').
 */
export async function POST(req: NextRequest) {
  if (!verifySameOriginRequest(req)) {
    return NextResponse.json({ error: 'Cross-site request rejected.' }, { status: 403 });
  }

  const clientIp = getClientIp(req);
  const ipLimit = await checkRateLimitDistributed(`otp:verify:ip:${clientIp}`, {
    maxAttempts: 20,
    windowMs: 15 * 60 * 1000,
    lockDurationMs: 15 * 60 * 1000,
  });

  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: `Too many OTP verification attempts. Retry in ${ipLimit.retryAfterSeconds}s.` },
      { status: 429, headers: { 'Retry-After': String(ipLimit.retryAfterSeconds) } }
    );
  }

  try {
    const body = await req.json();
    const parsed = VerifyOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Valid identifier and 6-digit code required.' },
        { status: 400 }
      );
    }

    const rawId = parsed.data.identifier.trim();
    const lowerId = rawId.toLowerCase();
    const upperId = rawId.toUpperCase();

    const db = await getDb();
    const matchedUser = (db.users || []).find(
      (u) =>
        u.status === 'ACTIVE' &&
        ((u.email && u.email.toLowerCase() === lowerId) ||
          (u.studentDetails?.rollNumber && u.studentDetails.rollNumber.toUpperCase() === upperId) ||
          (u.studentDetails?.studentId && u.studentDetails.studentId.toUpperCase() === upperId))
    );

    const targetEmail =
      matchedUser?.verifiedEmail ||
      (matchedUser?.email && matchedUser.email.includes('@') ? matchedUser.email : '') ||
      (rawId.includes('@') ? lowerId : '');

    if (!targetEmail) {
      return NextResponse.json({ error: 'Invalid or expired verification code.' }, { status: 400 });
    }

    const verifyResult = await verifyEmailOtp({
      email: targetEmail,
      code: parsed.data.code,
      purpose: parsed.data.purpose,
    });

    if (!verifyResult.valid) {
      await recordSecurityAuditLog({
        action: 'OTP_VERIFY_FAILED',
        performedBy: matchedUser?.name || targetEmail,
        targetId: matchedUser?.id || targetEmail,
        targetType: 'AUTH',
        details: { purpose: parsed.data.purpose, reason: verifyResult.reason },
      });
      return NextResponse.json(
        { error: verifyResult.reason || 'Invalid or expired verification code.' },
        { status: 400 }
      );
    }

    let resetToken: string | undefined;
    if (matchedUser && parsed.data.purpose === 'PASSWORD_RESET') {
      resetToken = await signJwtToken(
        {
          userId: matchedUser.id,
          email: matchedUser.email,
          name: matchedUser.name,
          role: matchedUser.role,
          sv: matchedUser.sessionVersion ?? 1,
          purpose: 'OTP_RESET',
        },
        '10m'
      );
    }

    await recordSecurityAuditLog({
      action: 'OTP_VERIFIED',
      performedBy: matchedUser?.name || targetEmail,
      targetId: matchedUser?.id || targetEmail,
      targetType: 'AUTH',
      details: { purpose: parsed.data.purpose },
    });

    return NextResponse.json({
      success: true,
      verified: true,
      resetToken,
    });
  } catch (error) {
    console.error('OTP verify error:', error);
    return NextResponse.json({ error: 'Failed to verify OTP code.' }, { status: 500 });
  }
}
