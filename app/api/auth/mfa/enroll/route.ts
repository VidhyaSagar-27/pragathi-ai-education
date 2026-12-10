import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth, isSecureRequest } from '@/lib/auth/session';
import { getJwtSecret, signJwtToken, AUTH_COOKIE_NAME } from '@/lib/auth/jwt';
import { updateDb, recordSecurityAuditLog } from '@/lib/db';
import {
  buildTotpOtpAuthUri,
  decryptSensitiveString,
  encryptSensitiveString,
  generateBase32Secret,
  generateRecoveryCodes,
  verifyTotpCode,
} from '@/lib/security/crypto';
import { sanitizeUser } from '@/lib/security/sanitize';

export const dynamic = 'force-dynamic';

const EnrollConfirmSchema = z.object({
  totpCode: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit code from your authenticator app.'),
});

/**
 * GET /api/auth/mfa/enroll
 * Generates (or retrieves pending) TOTP secret & otpauth:// URI for mandatory Admin MFA setup.
 */
export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN'], { allowMfaSetupOnly: true, skipCsrf: true });
  if (!auth.ok) return auth.response;

  const { user, session } = auth;
  // Require verified session if rotating an already-enabled MFA configuration
  if (user.mfa?.enabled && !session.mfaVerified) {
    return NextResponse.json(
      { error: 'Verify your current MFA session before re-configuring MFA.' },
      { status: 403 }
    );
  }

  const secret = generateBase32Secret(20);
  const encryptedPending = encryptSensitiveString(secret, getJwtSecret());

  await updateDb((dbState) => {
    const target = dbState.users.find((u) => u.id === user.id);
    if (target) {
      target.mfa = {
        enabled: Boolean(target.mfa?.enabled),
        secretEncrypted: target.mfa?.secretEncrypted,
        pendingSecretEncrypted: encryptedPending,
        recoveryCodeHashes: target.mfa?.recoveryCodeHashes || [],
        enrolledAt: target.mfa?.enrolledAt,
        verifiedAt: target.mfa?.verifiedAt,
      };
    }
  });

  const label = user.email || user.phone || user.name || 'admin';
  const otpAuthUri = buildTotpOtpAuthUri(label, secret, 'Pragathi Learnspaces');

  return NextResponse.json({
    otpAuthUri,
    manualSecret: secret,
    issuer: 'Pragathi Learnspaces',
    accountLabel: label,
    mfaEnabled: Boolean(user.mfa?.enabled),
    isSuperAdmin: Boolean(user.isSuperAdmin ?? (user.id === 'usr_admin_master' && user.role === 'ADMIN')),
  });
}

/**
 * POST /api/auth/mfa/enroll
 * Confirms the first 6-digit TOTP code, enables Admin MFA, generates single-use recovery codes,
 * and upgrades the Admin cookie to full MFA-verified status.
 */
export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN'], { allowMfaSetupOnly: true });
  if (!auth.ok) return auth.response;

  const { user, session } = auth;
  if (user.mfa?.enabled && !session.mfaVerified) {
    return NextResponse.json(
      { error: 'Verify your current MFA session before rotating MFA credentials.' },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const parsed = EnrollConfirmSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Valid 6-digit TOTP code is required.' },
        { status: 400 }
      );
    }

    if (!user.mfa?.pendingSecretEncrypted) {
      return NextResponse.json(
        { error: 'MFA setup session not initialized. Reload setup QR code first.' },
        { status: 400 }
      );
    }

    const jwtSecret = getJwtSecret();
    const pendingSecret = decryptSensitiveString(user.mfa.pendingSecretEncrypted, jwtSecret);
    if (!verifyTotpCode(pendingSecret, parsed.data.totpCode)) {
      return NextResponse.json(
        { error: 'Invalid authenticator verification code. Check device clock and try again.' },
        { status: 401 }
      );
    }

    const { plainCodes, hashedCodes } = generateRecoveryCodes(8);
    const nowIso = new Date().toISOString();
    let updatedUser = user;

    await updateDb((dbState) => {
      const target = dbState.users.find((u) => u.id === user.id);
      if (target) {
        target.mfa = {
          enabled: true,
          secretEncrypted: encryptSensitiveString(pendingSecret, jwtSecret),
          recoveryCodeHashes: hashedCodes,
          enrolledAt: target.mfa?.enrolledAt || nowIso,
          verifiedAt: nowIso,
        };
        target.sessionVersion = (target.sessionVersion ?? 1) + 1;
        if (target.id === 'usr_admin_master' && target.role === 'ADMIN' && target.isSuperAdmin === undefined) {
          target.isSuperAdmin = true;
        }
        target.updatedAt = nowIso;
        updatedUser = target;
      }
    });

    const fullAdminToken = await signJwtToken(
      {
        userId: updatedUser.id,
        email: updatedUser.email,
        name: updatedUser.name,
        role: updatedUser.role,
        sv: updatedUser.sessionVersion ?? 1,
        purpose: 'SESSION',
        mfaVerified: true,
        mfaSetupRequired: false,
      },
      '8h'
    );

    await recordSecurityAuditLog({
      action: 'ADMIN_MFA_ENROLLED',
      performedBy: updatedUser.name,
      targetId: updatedUser.id,
      targetType: 'AUTH',
      details: { recoveryCodesIssued: plainCodes.length },
    });

    const response = NextResponse.json({
      success: true,
      recoveryCodes: plainCodes,
      redirectUrl: '/admin',
      user: sanitizeUser(updatedUser),
    });

    response.cookies.set({
      name: AUTH_COOKIE_NAME,
      value: fullAdminToken,
      httpOnly: true,
      secure: isSecureRequest(req),
      sameSite: 'lax',
      path: '/',
      maxAge: 8 * 60 * 60,
    });

    return response;
  } catch (error) {
    console.error('Admin MFA enroll error:', error);
    return NextResponse.json({ error: 'Failed to enable Admin MFA.' }, { status: 500 });
  }
}
