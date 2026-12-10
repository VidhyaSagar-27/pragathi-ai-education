import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAuth, AUTH_COOKIE_NAME, isSecureRequest } from '@/lib/auth/session';
import { updateDb, recordSecurityAuditLog } from '@/lib/db';

const RevokeSchema = z.object({
  scope: z.enum(['self', 'user', 'global']).default('self'),
  targetUserId: z.string().trim().optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, undefined, { allowMfaSetupOnly: true });
  if (!auth.ok) return auth.response;

  const { user, session } = auth;

  try {
    const body = await req.json().catch(() => ({}));
    const parsed = RevokeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid revocation request.' }, { status: 400 });
    }

    const { scope, targetUserId } = parsed.data;

    if (scope === 'self') {
      await updateDb((dbState) => {
        const me = dbState.users.find((u) => u.id === user.id);
        if (me) {
          me.sessionVersion = (me.sessionVersion ?? 1) + 1;
          me.updatedAt = new Date().toISOString();
        }
      });

      await recordSecurityAuditLog({
        action: 'USER_SESSIONS_REVOKED',
        performedBy: user.name,
        targetId: user.id,
        targetType: 'AUTH',
        details: { scope: 'self' },
      });

      const response = NextResponse.json({
        success: true,
        message: 'All sessions for your account have been revoked. Please sign in again.',
      });
      response.cookies.set({
        name: AUTH_COOKIE_NAME,
        value: '',
        httpOnly: true,
        secure: isSecureRequest(req),
        sameSite: 'lax',
        path: '/',
        maxAge: 0,
        expires: new Date(0),
      });
      return response;
    }

    // Only MFA-verified Admin can revoke another user; only Super Admin can trigger global revocation
    if (user.role !== 'ADMIN' || !session.mfaVerified) {
      return NextResponse.json({ error: 'MFA-verified Administrator privilege required.' }, { status: 403 });
    }

    if (scope === 'user') {
      if (!targetUserId) {
        return NextResponse.json({ error: 'targetUserId is required.' }, { status: 400 });
      }
      let found = false;
      await updateDb((dbState) => {
        const target = dbState.users.find((u) => u.id === targetUserId);
        if (target) {
          target.sessionVersion = (target.sessionVersion ?? 1) + 1;
          target.updatedAt = new Date().toISOString();
          found = true;
        }
      });
      if (!found) {
        return NextResponse.json({ error: 'User not found.' }, { status: 404 });
      }
      await recordSecurityAuditLog({
        action: 'ADMIN_REVOKED_USER_SESSIONS',
        performedBy: user.name,
        targetId: targetUserId,
        targetType: 'AUTH',
        details: { byAdminId: user.id },
      });
      return NextResponse.json({ success: true, message: 'All active sessions revoked for user.' });
    }

    // Global emergency revocation: Super Admin only
    if (!user.isSuperAdmin) {
      return NextResponse.json(
        { error: 'Owner-level Super Admin authority is required for global session revocation.' },
        { status: 403 }
      );
    }

    const epoch = Date.now();
    await updateDb((dbState) => {
      dbState.globalRevocationEpoch = epoch;
      for (const u of dbState.users) {
        u.sessionVersion = (u.sessionVersion ?? 1) + 1;
      }
    });

    await recordSecurityAuditLog({
      action: 'GLOBAL_SESSION_REVOCATION',
      performedBy: user.name,
      targetId: 'ALL_USERS',
      targetType: 'AUTH',
      details: { epoch },
    });

    const response = NextResponse.json({
      success: true,
      message: 'Coordinated global session revocation completed. All users must re-authenticate.',
    });
    response.cookies.set({
      name: AUTH_COOKIE_NAME,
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
    console.error('Revoke sessions error:', error);
    return NextResponse.json({ error: 'Failed to revoke sessions.' }, { status: 500 });
  }
}
