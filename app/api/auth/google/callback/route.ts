import { NextRequest, NextResponse } from 'next/server';
import { exchangeGoogleCode, getRedirectUri } from '@/lib/email/gmail';
import { requireAuth, isSecureRequest } from '@/lib/auth/session';
import { getJwtSecret } from '@/lib/auth/jwt';
import { OAUTH_STATE_COOKIE, verifySignedOAuthState } from '@/lib/security/csrf';
import { recordSecurityAuditLog } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN'], { skipCsrf: true });
  if (!auth.ok) {
    return NextResponse.redirect(new URL('/login?role=admin&error=unauthorized_admin', req.url));
  }

  const { searchParams, origin } = req.nextUrl;
  const code = searchParams.get('code');
  const error = searchParams.get('error');
  const returnedState = searchParams.get('state');
  const stateCookie = req.cookies.get(OAUTH_STATE_COOKIE)?.value;

  const clearStateCookie = (res: NextResponse) => {
    res.cookies.set({
      name: OAUTH_STATE_COOKIE,
      value: '',
      httpOnly: true,
      secure: isSecureRequest(req),
      sameSite: 'lax',
      path: '/api/auth/google/callback',
      maxAge: 0,
      expires: new Date(0),
    });
    return res;
  };

  if (error) {
    return clearStateCookie(
      NextResponse.redirect(new URL(`/admin/settings?gmail_error=${encodeURIComponent(error)}`, origin))
    );
  }

  if (!verifySignedOAuthState(returnedState, stateCookie, auth.user.id, getJwtSecret())) {
    return clearStateCookie(
      NextResponse.redirect(
        new URL('/admin/settings?gmail_error=Invalid+or+expired+OAuth+state+token', origin)
      )
    );
  }

  if (!code) {
    return clearStateCookie(
      NextResponse.redirect(
        new URL('/admin/settings?gmail_error=Missing+authorization+code+from+Google', origin)
      )
    );
  }

  try {
    const redirectUri = getRedirectUri(origin);
    const result = await exchangeGoogleCode(code, redirectUri);

    await recordSecurityAuditLog({
      action: 'GMAIL_OAUTH_CONNECTED',
      performedBy: auth.user.name,
      targetId: result.authorizedEmail || 'gmail_oauth',
      targetType: 'SETTINGS',
      details: { authorizedEmail: result.authorizedEmail },
    });

    return clearStateCookie(
      NextResponse.redirect(
        new URL(
          `/admin/settings?gmail_connected=true&email=${encodeURIComponent(result.authorizedEmail || 'pragathilearnspaces@gmail.com')}`,
          origin
        )
      )
    );
  } catch (err: any) {
    console.error('[Google OAuth Callback Exception]:', err.message);
    return clearStateCookie(
      NextResponse.redirect(
        new URL(`/admin/settings?gmail_error=${encodeURIComponent(err.message)}`, origin)
      )
    );
  }
}
