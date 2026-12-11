import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { verifyJwtToken, signJwtToken, getJwtSecret, AUTH_COOKIE_NAME } from '@/lib/auth/jwt';
import { isTokenRevokedInDb, isSecureRequest } from '@/lib/auth/session';
import { getDb, updateDb, recordSecurityAuditLog } from '@/lib/db';
import { decryptSensitiveStringWithKeyRotation, verifyTotpCode, verifyAndConsumeRecoveryCode } from '@/lib/security/crypto';
import { issueEmailOtp, verifyEmailOtp } from '@/lib/auth/otp';
import { checkRateLimitDistributed, getClientIp, resetRateLimitDistributed } from '@/lib/security/rateLimit';
import { verifySameOriginRequest } from '@/lib/security/csrf';
import { sanitizeUser } from '@/lib/security/sanitize';

const MFA_CHALLENGE_COOKIE = 'pragathi_mfa_challenge';

const MfaVerifySchema = z.object({
  method: z.enum(['TOTP', 'RECOVERY_CODE', 'EMAIL_OTP']),
  action: z.enum(['send', 'verify']).optional(),
  code: z.string().trim().max(32).optional(),
});

export async function POST(req: NextRequest) {
  if (!verifySameOriginRequest(req)) {
    return NextResponse.json({ error: 'Cross-site request rejected.' }, { status: 403 });
  }

  const challengeCookie = req.cookies.get(MFA_CHALLENGE_COOKIE)?.value;
  if (!challengeCookie) {
    return NextResponse.json(
      { error: 'MFA verification challenge expired or missing. Please sign in again.' },
      { status: 401 }
    );
  }

  const challenge = await verifyJwtToken(challengeCookie, 'MFA_CHALLENGE');
  if (!challenge || challenge.role !== 'ADMIN') {
    return NextResponse.json(
      { error: 'Invalid or expired MFA challenge. Please sign in again.' },
      { status: 401 }
    );
  }

  const clientIp = getClientIp(req);
  const rateKey = `mfa:verify:${challenge.userId}`;

  try {
    const body = await req.json();
    const parsed = MfaVerifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid MFA verification payload.' },
        { status: 400 }
      );
    }

    const { method, action, code } = parsed.data;

    // Only enforce verification attempt bucket on actual verification submits, not EMAIL_OTP send trigger
    if (!(method === 'EMAIL_OTP' && action === 'send')) {
      const limit = await checkRateLimitDistributed(rateKey, {
        maxAttempts: 8,
        windowMs: 15 * 60 * 1000,
        lockDurationMs: 15 * 60 * 1000,
      });

      if (!limit.allowed) {
        return NextResponse.json(
          { error: `Too many failed MFA attempts. Retry in ${limit.retryAfterSeconds}s.` },
          { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
        );
      }
    }

    const db = await getDb();
    const adminUser = (db.users || []).find(
      (u) => u.id === challenge.userId && u.role === 'ADMIN' && u.status === 'ACTIVE'
    );

    if (!adminUser || !adminUser.mfa?.enabled || isTokenRevokedInDb(challenge, adminUser, db)) {
      return NextResponse.json({ error: 'Administrator session is invalid or revoked.' }, { status: 401 });
    }

    // Optional fallback: issue Email OTP to registered administrator email
    if (method === 'EMAIL_OTP' && action === 'send') {
      if (!adminUser.email) {
        return NextResponse.json({ error: 'Administrator account does not have an email configured.' }, { status: 400 });
      }
      const otpRes = await issueEmailOtp({
        userId: adminUser.id,
        identifier: adminUser.email,
        email: adminUser.email,
        recipientName: adminUser.name,
        purpose: 'ADMIN_MFA',
      });

      if (otpRes.deliveryStatus === 'RATE_LIMITED') {
        return NextResponse.json(
          { error: `Please wait ${otpRes.cooldownRemainingSeconds}s before requesting another OTP.` },
          { status: 429 }
        );
      }

      if (otpRes.deliveryStatus === 'FAILED' || otpRes.deliveryStatus === 'NOT_CONFIGURED') {
        return NextResponse.json(
          { error: otpRes.deliveryError || 'Unable to send administrator Email OTP right now.' },
          { status: 502 }
        );
      }

      return NextResponse.json({
        success: true,
        otpSent: true,
        deliveryStatus: otpRes.deliveryStatus,
        message: 'A 6-digit security code was sent to your registered administrator email.',
      });
    }

    if (!code) {
      return NextResponse.json({ error: 'Verification code is required.' }, { status: 400 });
    }

    let verified = false;
    let rotatedSecretPayload: string | undefined;

    if (method === 'TOTP') {
      if (!adminUser.mfa.secretEncrypted) {
        return NextResponse.json({ error: 'Authenticator TOTP is not configured.' }, { status: 400 });
      }
      try {
        const decrypted = decryptSensitiveStringWithKeyRotation(
          adminUser.mfa.secretEncrypted,
          getJwtSecret()
        );
        verified = verifyTotpCode(decrypted.plaintext, code);
        rotatedSecretPayload = decrypted.rotatedPayload;
      } catch (decryptErr: any) {
        await recordSecurityAuditLog({
          action: 'ADMIN_MFA_KEY_MISMATCH',
          performedBy: adminUser.name,
          targetId: adminUser.id,
          targetType: 'AUTH',
          details: { reason: 'Encryption key mismatch on stored TOTP secret', clientIp },
        });
        return NextResponse.json(
          {
            code: 'MFA_KEY_MISMATCH',
            error:
              'Authenticator secret could not be decrypted under the active deployment key (JWT_SECRET / MFA_ENCRYPTION_KEY mismatch). Use a Recovery Code or Email OTP to sign in immediately, then re-bind your Authenticator in /admin/mfa-setup (or add JWT_SECRET_PREVIOUS in Vercel).',
          },
          { status: 409 }
        );
      }
    } else if (method === 'RECOVERY_CODE') {
      const recoveryCheck = verifyAndConsumeRecoveryCode(code, adminUser.mfa.recoveryCodeHashes || []);
      if (recoveryCheck.matched) {
        verified = true;
        await updateDb((dbState) => {
          const target = dbState.users.find((u) => u.id === adminUser.id);
          if (target?.mfa) {
            target.mfa.recoveryCodeHashes = recoveryCheck.remainingHashes;
          }
        });
      }
    } else if (method === 'EMAIL_OTP') {
      if (!adminUser.email) {
        return NextResponse.json({ error: 'No administrator email registered.' }, { status: 400 });
      }
      const otpVerify = await verifyEmailOtp({
        email: adminUser.email,
        code,
        purpose: 'ADMIN_MFA',
      });
      if (!otpVerify.valid) {
        return NextResponse.json({ error: otpVerify.reason || 'Invalid Email OTP code.' }, { status: 401 });
      }
      verified = true;
    }

    if (!verified) {
      await recordSecurityAuditLog({
        action: 'ADMIN_MFA_FAILED',
        performedBy: adminUser.name,
        targetId: adminUser.id,
        targetType: 'AUTH',
        details: { method, clientIp },
      });
      return NextResponse.json({ error: 'Invalid verification code.' }, { status: 401 });
    }

    await resetRateLimitDistributed(rateKey);

    await updateDb((dbState) => {
      const target = dbState.users.find((u) => u.id === adminUser.id);
      if (target?.mfa) {
        target.mfa.verifiedAt = new Date().toISOString();
        if (rotatedSecretPayload) {
          target.mfa.secretEncrypted = rotatedSecretPayload;
        }
      }
    });

    const fullToken = await signJwtToken(
      {
        userId: adminUser.id,
        email: adminUser.email,
        name: adminUser.name,
        role: adminUser.role,
        sv: adminUser.sessionVersion ?? 1,
        purpose: 'SESSION',
        mfaVerified: true,
        mfaSetupRequired: false,
      },
      '8h'
    );

    await recordSecurityAuditLog({
      action: 'ADMIN_MFA_VERIFIED',
      performedBy: adminUser.name,
      targetId: adminUser.id,
      targetType: 'AUTH',
      details: { method, clientIp },
    });

    const response = NextResponse.json({
      success: true,
      user: sanitizeUser(adminUser),
      redirectUrl: '/admin',
    });

    response.cookies.set({
      name: AUTH_COOKIE_NAME,
      value: fullToken,
      httpOnly: true,
      secure: isSecureRequest(req),
      sameSite: 'lax',
      path: '/',
      maxAge: 8 * 60 * 60,
    });

    response.cookies.set({
      name: MFA_CHALLENGE_COOKIE,
      value: '',
      httpOnly: true,
      secure: isSecureRequest(req),
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
      expires: new Date(0),
    });

    return response;
  } catch (error) {
    console.error('MFA verify error:', error);
    return NextResponse.json({ error: 'Failed to verify MFA challenge.' }, { status: 500 });
  }
}
