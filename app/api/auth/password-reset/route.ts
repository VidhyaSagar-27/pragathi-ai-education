import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { getDb, updateDb, recordSecurityAuditLog } from '@/lib/db';
import { verifyJwtToken } from '@/lib/auth/jwt';
import { isTokenRevokedInDb, revokeTokenJti } from '@/lib/auth/session';
import { verifySameOriginRequest } from '@/lib/security/csrf';

const PasswordResetSchema = z.object({
  resetToken: z.string().min(20, 'Valid OTP reset token is required'),
  newPassword: z
    .string()
    .min(8, 'New password must be at least 8 characters long')
    .max(200, 'Password exceeds maximum length'),
});

/**
 * POST /api/auth/password-reset
 * Resets a user's password after Email OTP verification (via single-use OTP_RESET JWT),
 * revokes the reset token and invalidates all prior active sessions via sessionVersion++.
 */
export async function POST(req: NextRequest) {
  if (!verifySameOriginRequest(req)) {
    return NextResponse.json({ error: 'Cross-site request rejected.' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = PasswordResetSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid password reset request.' },
        { status: 400 }
      );
    }

    const tokenPayload = await verifyJwtToken(parsed.data.resetToken, 'OTP_RESET');
    if (!tokenPayload) {
      return NextResponse.json(
        { error: 'Password reset token is invalid or expired. Please request a new Email OTP.' },
        { status: 401 }
      );
    }

    const db = await getDb();
    const user = (db.users || []).find(
      (u) => u.id === tokenPayload.userId && u.status === 'ACTIVE'
    );
    if (!user || isTokenRevokedInDb(tokenPayload, user, db)) {
      return NextResponse.json(
        { error: 'Password reset session has expired or already been used.' },
        { status: 401 }
      );
    }

    const newHash = bcrypt.hashSync(parsed.data.newPassword, 10);
    const nowIso = new Date().toISOString();

    await updateDb((dbState) => {
      const target = dbState.users.find((u) => u.id === user.id);
      if (target) {
        target.passwordHash = newHash;
        target.lastPasswordChangedAt = nowIso;
        target.sessionVersion = (target.sessionVersion ?? 1) + 1;
        target.emailVerified = true;
        target.verifiedEmail = target.verifiedEmail || target.email;
        target.updatedAt = nowIso;
      }
    });

    if (tokenPayload.jti) {
      await revokeTokenJti(tokenPayload.jti, tokenPayload.exp);
    }

    await recordSecurityAuditLog({
      action: 'PASSWORD_RESET_COMPLETED_VIA_OTP',
      performedBy: user.name,
      targetId: user.id,
      targetType: 'AUTH',
      details: { role: user.role },
    });

    return NextResponse.json({
      success: true,
      message: 'Your password has been updated securely and all previous sessions were signed out.',
    });
  } catch (error) {
    console.error('Password reset error:', error);
    return NextResponse.json({ error: 'Failed to reset password.' }, { status: 500 });
  }
}
