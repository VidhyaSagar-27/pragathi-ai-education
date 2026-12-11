import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import { verifyJwtToken, TokenPayload } from './jwt';
import { getDb, updateDb } from '../db';
import { revokeTokenNormalized } from '../db/normalized';
import { User, UserRole } from '../db/types';
import { verifySameOriginRequest } from '../security/csrf';

export const AUTH_COOKIE_NAME = 'pragathi_ai_auth_token';

export function isSecureRequest(req: NextRequest): boolean {
  const forwardedProto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
  if (forwardedProto) return forwardedProto === 'https';
  return req.nextUrl.protocol === 'https:';
}

export async function getServerSession(): Promise<TokenPayload | null> {
  const cookieStore = cookies();
  const token = cookieStore.get(AUTH_COOKIE_NAME)?.value;
  if (!token) return null;
  return await verifyJwtToken(token, 'SESSION');
}

export async function getSessionFromRequest(req: NextRequest): Promise<TokenPayload | null> {
  const token =
    req.cookies.get(AUTH_COOKIE_NAME)?.value ||
    req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');

  if (!token) return null;
  return await verifyJwtToken(token, 'SESSION');
}

export async function getCurrentUser(): Promise<User | null> {
  const session = await getServerSession();
  if (!session) return null;

  const db = await getDb();
  const user = (db.users || []).find((u) => u.id === session.userId && u.status === 'ACTIVE');
  if (!user) return null;

  if (isTokenRevokedInDb(session, user, db)) {
    return null;
  }
  return user;
}

export function isTokenRevokedInDb(
  session: TokenPayload,
  user: User,
  db: { revokedTokens?: Array<{ jti: string; exp: number }>; globalRevocationEpoch?: number }
): boolean {
  const tokenSv = session.sv ?? 1;
  const userSv = user.sessionVersion ?? 1;
  if (tokenSv !== userSv) {
    return true;
  }

  if (db.globalRevocationEpoch && session.iat) {
    if (session.iat * 1000 < db.globalRevocationEpoch) {
      return true;
    }
  }

  if (session.jti && Array.isArray(db.revokedTokens)) {
    const nowSec = Math.floor(Date.now() / 1000);
    if (db.revokedTokens.some((t) => t.jti === session.jti && t.exp >= nowSec)) {
      return true;
    }
  }

  return false;
}

export async function revokeTokenJti(jti: string, exp?: number): Promise<void> {
  if (!jti) return;
  const nowSec = Math.floor(Date.now() / 1000);
  const expiry = exp || nowSec + 7 * 24 * 3600;
  const handled = await revokeTokenNormalized({ jti, exp: expiry }).catch(() => false);
  if (handled) return;
  await updateDb((db) => {
    const active = (db.revokedTokens || []).filter((t) => t.exp >= nowSec && t.jti !== jti);
    active.push({ jti, exp: expiry });
    db.revokedTokens = active.slice(-500);
  });
}

export function requireRole(session: TokenPayload | null, allowedRoles: UserRole[]): boolean {
  if (!session) return false;
  return allowedRoles.includes(session.role);
}

export interface AuthGuardSuccess {
  ok: true;
  session: TokenPayload;
  user: User;
}

export interface AuthGuardFailure {
  ok: false;
  response: NextResponse;
}

/**
 * Unified server-side authentication, CSRF, revocation, RBAC, and Admin MFA guard for API routes.
 */
export async function requireAuth(
  req: NextRequest,
  allowedRoles?: UserRole[],
  options: { allowMfaSetupOnly?: boolean; skipCsrf?: boolean } = {}
): Promise<AuthGuardSuccess | AuthGuardFailure> {
  if (!options.skipCsrf && !verifySameOriginRequest(req)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Cross-site request rejected (CSRF validation failed).' },
        { status: 403 }
      ),
    };
  }

  const session = await getSessionFromRequest(req);
  if (!session) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Authentication required.' }, { status: 401 }),
    };
  }

  const db = await getDb();
  const rawUser = (db.users || []).find((u) => u.id === session.userId);
  if (!rawUser || rawUser.status !== 'ACTIVE') {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Account inactive or not found.' }, { status: 401 }),
    };
  }
  const user: User =
    rawUser.id === 'usr_admin_master' && rawUser.role === 'ADMIN' && rawUser.isSuperAdmin === undefined
      ? { ...rawUser, isSuperAdmin: true }
      : rawUser;

  if (isTokenRevokedInDb(session, user, db)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Session has been revoked or expired. Please sign in again.' },
        { status: 401 }
      ),
    };
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Forbidden: insufficient permissions for this action.' },
        { status: 403 }
      ),
    };
  }

  // Enforce mandatory MFA for privileged Admin accounts across all privileged endpoints
  if (user.role === 'ADMIN' && !options.allowMfaSetupOnly) {
    if (session.mfaSetupRequired || !session.mfaVerified) {
      return {
        ok: false,
        response: NextResponse.json(
          {
            error: 'Administrator Multi-Factor Authentication (MFA) is required before accessing privileged operations.',
            mfaSetupRequired: Boolean(session.mfaSetupRequired || !user.mfa?.enabled),
            mfaRequired: true,
          },
          { status: 403 }
        ),
      };
    }
  }

  return { ok: true, session, user };
}
