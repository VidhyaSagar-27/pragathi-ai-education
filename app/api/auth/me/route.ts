import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { sanitizeUser } from '@/lib/security/sanitize';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, undefined, { allowMfaSetupOnly: true, skipCsrf: true });
  if (!auth.ok) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  return NextResponse.json({
    authenticated: true,
    user: sanitizeUser(auth.user),
    mfaSetupRequired: Boolean(auth.session.mfaSetupRequired),
    mfaVerified: Boolean(auth.session.mfaVerified),
  });
}
