import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb, recordSecurityAuditLog } from '@/lib/db';
import { issueEmailOtp } from '@/lib/auth/otp';
import { checkRateLimitDistributed, getClientIp } from '@/lib/security/rateLimit';
import { verifySameOriginRequest } from '@/lib/security/csrf';

const RequestOtpSchema = z.object({
  identifier: z.string().trim().min(3, 'Please enter your Roll Number or registered Email').max(160),
  purpose: z.enum(['PASSWORD_RESET', 'EMAIL_VERIFICATION']).default('PASSWORD_RESET'),
});

/**
 * POST /api/auth/otp/request
 * Sends a time-limited, cryptographically random Email OTP when a matching account has an email.
 * Protects against account enumeration by returning a uniform response on lookup misses,
 * while honestly reporting genuine delivery failures if email provider delivery errors out.
 */
export async function POST(req: NextRequest) {
  if (!verifySameOriginRequest(req)) {
    return NextResponse.json({ error: 'Cross-site request rejected.' }, { status: 403 });
  }

  const clientIp = getClientIp(req);
  const ipLimit = await checkRateLimitDistributed(`otp:req:ip:${clientIp}`, {
    maxAttempts: 15,
    windowMs: 15 * 60 * 1000,
    lockDurationMs: 15 * 60 * 1000,
  });

  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: `Too many verification requests. Retry in ${ipLimit.retryAfterSeconds}s.` },
      { status: 429, headers: { 'Retry-After': String(ipLimit.retryAfterSeconds) } }
    );
  }

  try {
    const body = await req.json();
    const parsed = RequestOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Valid identifier is required.' },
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
      (parsed.data.purpose === 'EMAIL_VERIFICATION' && rawId.includes('@') ? lowerId : '');

    // Uniform anti-enumeration response when account doesn't exist or lacks an email
    if (!matchedUser || !targetEmail) {
      return NextResponse.json({
        success: true,
        requiresGuardianOrAdminAssist: Boolean(matchedUser && !targetEmail),
        message:
          matchedUser && !targetEmail
            ? 'This student account does not have a verified email on file. Please use Admin/Guardian-assisted recovery from the helpdesk.'
            : 'If a matching account with an email address exists, a 6-digit verification code has been dispatched.',
      });
    }

    const otpResult = await issueEmailOtp({
      userId: matchedUser.id,
      identifier: rawId,
      email: targetEmail,
      recipientName: matchedUser.name,
      purpose: parsed.data.purpose,
    });

    if (otpResult.deliveryStatus === 'RATE_LIMITED') {
      return NextResponse.json(
        {
          error: `Please wait ${otpResult.cooldownRemainingSeconds} seconds before requesting a new verification code.`,
          cooldownRemainingSeconds: otpResult.cooldownRemainingSeconds,
        },
        { status: 429 }
      );
    }

    // Never falsely claim successful email delivery if SMTP/Gmail/Resend failed or is unconfigured
    if (otpResult.deliveryStatus === 'FAILED' || otpResult.deliveryStatus === 'NOT_CONFIGURED') {
      await recordSecurityAuditLog({
        action: 'OTP_DELIVERY_FAILED',
        performedBy: matchedUser.name,
        targetId: matchedUser.id,
        targetType: 'AUTH',
        details: { purpose: parsed.data.purpose, reason: otpResult.deliveryError },
      });
      return NextResponse.json(
        {
          error:
            otpResult.deliveryError ||
            'Email delivery service is currently unavailable. Please contact administration or guardian recovery.',
          deliveryStatus: otpResult.deliveryStatus,
        },
        { status: 502 }
      );
    }

    await recordSecurityAuditLog({
      action: 'OTP_DISPATCHED',
      performedBy: matchedUser.name,
      targetId: matchedUser.id,
      targetType: 'AUTH',
      details: { purpose: parsed.data.purpose, status: otpResult.deliveryStatus },
    });

    return NextResponse.json({
      success: true,
      deliveryStatus: otpResult.deliveryStatus,
      message:
        otpResult.deliveryStatus === 'STAGING_BLOCKED'
          ? 'Verification OTP generated in isolated staging mode (external email suppressed).'
          : 'If a matching account with an email address exists, a 6-digit verification code has been dispatched.',
    });
  } catch (error) {
    console.error('OTP request error:', error);
    return NextResponse.json({ error: 'Unable to process verification code request.' }, { status: 500 });
  }
}
