import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { getDb, updateDb, recordSecurityAuditLog } from '@/lib/db';
import { User, UserRole } from '@/lib/db/types';
import { signJwtToken, AUTH_COOKIE_NAME } from '@/lib/auth/jwt';
import { isSecureRequest } from '@/lib/auth/session';
import { sanitizeUser } from '@/lib/security/sanitize';
import { checkRateLimitDistributed, getClientIp, resetRateLimitKey } from '@/lib/security/rateLimit';
import { verifySameOriginRequest } from '@/lib/security/csrf';

const MFA_CHALLENGE_COOKIE = 'pragathi_mfa_challenge';

const LoginSchema = z.object({
  email: z.string().trim().min(1, 'Identifier is required').max(160).optional(),
  identifier: z.string().trim().min(1, 'Identifier is required').max(160).optional(),
  password: z.string().min(1, 'Password is required').max(200),
  roleTab: z.enum(['STUDENT', 'INSTRUCTOR', 'ADMIN', 'PARENT', 'LEARNER']).optional(),
  role: z.enum(['STUDENT', 'INSTRUCTOR', 'ADMIN', 'PARENT', 'LEARNER']).optional(),
});

function normalizeDigits(raw?: string): string {
  return String(raw || '').replace(/\D/g, '').slice(-10);
}

function findMatchingCandidates(users: User[], rawIdentifier: string, roleTab?: UserRole): User[] {
  const cleanId = rawIdentifier.trim();
  const lowerId = cleanId.toLowerCase();
  const upperId = cleanId.toUpperCase();
  const cleanPhone = normalizeDigits(cleanId);

  const exactMatches = users.filter((u) => {
    if (u.status !== 'ACTIVE') return false;
    const emailMatch = u.email && u.email.toLowerCase() === lowerId;
    const rollMatch =
      u.role === 'STUDENT' &&
      ((u.studentDetails?.rollNumber && u.studentDetails.rollNumber.toUpperCase() === upperId) ||
        (u.studentDetails?.studentId && u.studentDetails.studentId.toUpperCase() === upperId));
    const phoneMatch = cleanPhone.length === 10 && normalizeDigits(u.phone) === cleanPhone;
    return Boolean(emailMatch || rollMatch || phoneMatch);
  });

  if (!roleTab) return exactMatches;
  const roleScoped = exactMatches.filter((u) => u.role === roleTab);
  // Only fall back to exact non-phone matches if someone typed their email/roll under the wrong tab?
  // No: respect roleTab strictly if role-scoped matches exist; otherwise deny cleanly.
  return roleScoped.length > 0 ? roleScoped : [];
}

export async function POST(req: NextRequest) {
  if (!verifySameOriginRequest(req)) {
    return NextResponse.json({ error: 'Cross-site request rejected.' }, { status: 403 });
  }

  const clientIp = getClientIp(req);
  const ipLimit = await checkRateLimitDistributed(`login:ip:${clientIp}`, {
    maxAttempts: 25,
    windowMs: 15 * 60 * 1000,
    lockDurationMs: 15 * 60 * 1000,
  });

  if (!ipLimit.allowed) {
    return NextResponse.json(
      { error: `Too many login attempts. Please retry in ${ipLimit.retryAfterSeconds} seconds.` },
      { status: 429, headers: { 'Retry-After': String(ipLimit.retryAfterSeconds) } }
    );
  }

  try {
    const rawBody = await req.json();
    const parsed = LoginSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Valid identifier and password are required.' },
        { status: 400 }
      );
    }

    const rawIdentifier = (parsed.data.identifier || parsed.data.email || '').trim();
    const password = parsed.data.password;
    const roleTab = parsed.data.roleTab || parsed.data.role;

    if (!rawIdentifier) {
      return NextResponse.json({ error: 'Login ID, email, or mobile number is required.' }, { status: 400 });
    }

    const idRateKey = `login:id:${rawIdentifier.toLowerCase()}`;
    const idLimit = await checkRateLimitDistributed(idRateKey, {
      maxAttempts: 8,
      windowMs: 15 * 60 * 1000,
      lockDurationMs: 15 * 60 * 1000,
    });

    if (!idLimit.allowed) {
      await recordSecurityAuditLog({
        action: 'LOGIN_RATE_LIMITED',
        performedBy: rawIdentifier.slice(0, 64),
        targetId: rawIdentifier.slice(0, 64),
        targetType: 'AUTH',
        details: { clientIp },
      });
      return NextResponse.json(
        { error: `Account temporarily locked due to repeated failed attempts. Retry in ${idLimit.retryAfterSeconds}s.` },
        { status: 429, headers: { 'Retry-After': String(idLimit.retryAfterSeconds) } }
      );
    }

    const db = await getDb();
    const candidates = findMatchingCandidates(db.users || [], rawIdentifier, roleTab);

    let matchedUser: User | null = null;
    for (const candidate of candidates) {
      if (candidate.passwordHash && bcrypt.compareSync(password, candidate.passwordHash)) {
        matchedUser = candidate;
        break;
      }
    }

    if (!matchedUser) {
      await recordSecurityAuditLog({
        action: 'LOGIN_FAILED',
        performedBy: rawIdentifier.slice(0, 64),
        targetId: candidates[0]?.id || 'UNKNOWN',
        targetType: 'AUTH',
        details: { roleTab: roleTab || 'UNSPECIFIED', clientIp },
      });
      return NextResponse.json({ error: 'Invalid login credentials.' }, { status: 401 });
    }

    // Successful primary credential verification
    resetRateLimitKey(idRateKey);

    const sessionVersion = matchedUser.sessionVersion ?? 1;
    await updateDb((dbState) => {
      const target = dbState.users.find((u) => u.id === matchedUser!.id);
      if (target) {
        target.lastLogin = new Date().toISOString();
      }
    });

    // Enforce mandatory MFA for privileged Administrator accounts
    if (matchedUser.role === 'ADMIN') {
      const mfaEnabled = Boolean(matchedUser.mfa?.enabled);

      if (!mfaEnabled) {
        // First-time Admin MFA setup gate: limited session valid ONLY for /admin/mfa-setup & /api/auth/mfa/enroll
        const setupToken = await signJwtToken(
          {
            userId: matchedUser.id,
            email: matchedUser.email,
            name: matchedUser.name,
            role: matchedUser.role,
            sv: sessionVersion,
            purpose: 'SESSION',
            mfaVerified: false,
            mfaSetupRequired: true,
          },
          '30m'
        );

        await recordSecurityAuditLog({
          action: 'ADMIN_LOGIN_MFA_SETUP_REQUIRED',
          performedBy: matchedUser.name,
          targetId: matchedUser.id,
          targetType: 'AUTH',
          details: { clientIp },
        });

        const response = NextResponse.json({
          success: true,
          mfaSetupRequired: true,
          redirectUrl: '/admin/mfa-setup',
          user: sanitizeUser(matchedUser),
        });

        response.cookies.set({
          name: AUTH_COOKIE_NAME,
          value: setupToken,
          httpOnly: true,
          secure: isSecureRequest(req),
          sameSite: 'lax',
          path: '/',
          maxAge: 30 * 60,
        });
        return response;
      }

      // Admin already has MFA enrolled: require 2nd factor before setting full session cookie
      const challengeToken = await signJwtToken(
        {
          userId: matchedUser.id,
          email: matchedUser.email,
          name: matchedUser.name,
          role: matchedUser.role,
          sv: sessionVersion,
          purpose: 'MFA_CHALLENGE',
          mfaVerified: false,
        },
        '5m'
      );

      await recordSecurityAuditLog({
        action: 'ADMIN_LOGIN_MFA_CHALLENGE_ISSUED',
        performedBy: matchedUser.name,
        targetId: matchedUser.id,
        targetType: 'AUTH',
        details: { clientIp },
      });

      const response = NextResponse.json({
        success: true,
        mfaRequired: true,
        mfaMethods: ['TOTP', 'RECOVERY_CODE', ...(matchedUser.email ? ['EMAIL_OTP'] : [])],
        redirectUrl: null,
      });

      response.cookies.set({
        name: MFA_CHALLENGE_COOKIE,
        value: challengeToken,
        httpOnly: true,
        secure: isSecureRequest(req),
        sameSite: 'lax',
        path: '/',
        maxAge: 5 * 60,
      });
      return response;
    }

    // Standard STUDENT / INSTRUCTOR session (24h TTL)
    const token = await signJwtToken(
      {
        userId: matchedUser.id,
        email: matchedUser.email,
        name: matchedUser.name,
        role: matchedUser.role,
        sv: sessionVersion,
        purpose: 'SESSION',
        mfaVerified: false,
      },
      '24h'
    );

    const redirectUrl =
      matchedUser.role === 'INSTRUCTOR'
        ? '/instructor'
        : matchedUser.role === 'PARENT'
        ? '/parent'
        : matchedUser.role === 'LEARNER'
        ? '/learner'
        : '/student';

    await recordSecurityAuditLog({
      action: 'LOGIN_SUCCESS',
      performedBy: matchedUser.name,
      targetId: matchedUser.id,
      targetType: 'AUTH',
      details: { role: matchedUser.role, clientIp },
    });

    const response = NextResponse.json({
      success: true,
      user: sanitizeUser(matchedUser),
      redirectUrl,
    });

    response.cookies.set({
      name: AUTH_COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: isSecureRequest(req),
      sameSite: 'lax',
      path: '/',
      maxAge: 24 * 60 * 60,
    });

    return response;
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Internal server error during sign-in.' }, { status: 500 });
  }
}
