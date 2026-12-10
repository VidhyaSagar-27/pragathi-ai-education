import { NextRequest, NextResponse } from 'next/server';
import { AUTH_COOKIE_NAME, revokeTokenJti, getSessionFromRequest, isSecureRequest } from '@/lib/auth/session';
import { recordSecurityAuditLog } from '@/lib/db';

const MFA_CHALLENGE_COOKIE = 'pragathi_mfa_challenge';

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (session?.jti) {
    await revokeTokenJti(session.jti, session.exp);
    await recordSecurityAuditLog({
      action: 'SESSION_LOGOUT',
      performedBy: session.name || session.userId,
      targetId: session.userId,
      targetType: 'AUTH',
      details: { role: session.role },
    });
  }

  const response = NextResponse.json({ success: true, message: 'Logged out successfully' });
  for (const cookieName of [AUTH_COOKIE_NAME, MFA_CHALLENGE_COOKIE]) {
    response.cookies.set({
      name: cookieName,
      value: '',
      httpOnly: true,
      secure: isSecureRequest(req),
      sameSite: 'lax',
      path: '/',
      maxAge: 0,
      expires: new Date(0),
    });
  }
  response.headers.set('Cache-Control', 'no-store, max-age=0');
  return response;
}
