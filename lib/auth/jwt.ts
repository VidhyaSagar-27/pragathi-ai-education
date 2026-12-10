import { SignJWT, jwtVerify } from 'jose';
import { UserRole } from '../db/types';

export type JwtPurpose = 'SESSION' | 'MFA_CHALLENGE' | 'OTP_RESET';

export const AUTH_COOKIE_NAME = 'pragathi_ai_auth_token';

export interface TokenPayload {
  userId: string;
  email?: string;
  rollNumber?: string;
  name: string;
  role: UserRole;
  isSuperAdmin?: boolean;
  sv?: number; // Session version for instant per-user revocation
  jti?: string; // Unique token ID for individual logout revocation
  purpose?: JwtPurpose;
  mfaVerified?: boolean;
  mfaSetupRequired?: boolean;
  iat?: number;
  exp?: number;
}

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret || secret.length < 32) {
    throw new Error(
      'SECURITY CONFIGURATION ERROR: JWT_SECRET environment variable must be set (minimum 32 characters). Hardcoded fallback secrets are prohibited.'
    );
  }
  return secret;
}

function getSecretKey(): Uint8Array {
  return new TextEncoder().encode(getJwtSecret());
}

function generateJti(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function signJwtToken(
  payload: Omit<TokenPayload, 'iat' | 'exp' | 'jti'> & { jti?: string },
  expiresIn: string = '24h'
): Promise<string> {
  const jti = payload.jti || generateJti();
  const purpose: JwtPurpose = payload.purpose || 'SESSION';

  return await new SignJWT({
    ...payload,
    jti,
    purpose,
  } as Record<string, unknown>)
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setJti(jti)
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(getSecretKey());
}

export async function verifyJwtToken(
  token: string,
  expectedPurpose: JwtPurpose = 'SESSION'
): Promise<TokenPayload | null> {
  if (!token || typeof token !== 'string') return null;
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ['HS256'],
    });

    const typed = payload as unknown as TokenPayload;
    const tokenPurpose = typed.purpose || 'SESSION';
    if (tokenPurpose !== expectedPurpose) {
      return null;
    }

    if (!typed.userId || !typed.role) {
      return null;
    }

    return typed;
  } catch {
    return null;
  }
}
