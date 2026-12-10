import { NextRequest, NextResponse } from 'next/server';
import { getGoogleAuthUrl } from '@/lib/email/gmail';
import { requireAuth, isSecureRequest } from '@/lib/auth/session';
import { getJwtSecret } from '@/lib/auth/jwt';
import { createSignedOAuthState, OAUTH_STATE_COOKIE } from '@/lib/security/csrf';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN'], { skipCsrf: true });
  if (!auth.ok) {
    return NextResponse.redirect(new URL('/login?role=admin&error=unauthorized_admin', req.url));
  }

  try {
    const origin = req.nextUrl.origin;
    const { state, signedCookieValue } = createSignedOAuthState(auth.user.id, getJwtSecret());
    const authUrl = await getGoogleAuthUrl(origin, state);

    const response = NextResponse.redirect(authUrl);
    response.cookies.set({
      name: OAUTH_STATE_COOKIE,
      value: signedCookieValue,
      httpOnly: true,
      secure: isSecureRequest(req),
      sameSite: 'lax',
      path: '/api/auth/google/callback',
      maxAge: 600,
    });
    return response;
  } catch (err: any) {
    console.error('[Google OAuth Initiation Error]:', err.message);
    return NextResponse.redirect(
      new URL(`/admin/settings?gmail_error=${encodeURIComponent(err.message)}`, req.url)
    );
  }
}
