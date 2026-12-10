import crypto from 'node:crypto';
import { NextRequest } from 'next/server';

const OAUTH_STATE_COOKIE = 'pragathi_oauth_state';

/**
 * Verifies same-origin Origin / Referer headers for cookie-authenticated mutations (CSRF mitigation).
 * Allows same-host requests and non-browser API clients only when no conflicting cross-origin header is sent.
 */
export function verifySameOriginRequest(req: NextRequest): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }

  const originHeader = req.headers.get('origin');
  const refererHeader = req.headers.get('referer');
  const hostHeader = req.headers.get('x-forwarded-host') || req.headers.get('host');

  if (!originHeader && !refererHeader) {
    // Allow direct programmatic API calls (curl/tests) unless Sec-Fetch-Site explicitly says cross-site
    const secFetchSite = req.headers.get('sec-fetch-site');
    if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'same-site' && secFetchSite !== 'none') {
      return false;
    }
    return true;
  }

  if (!hostHeader) return false;
  const expectedHost = hostHeader.split(',')[0].trim().toLowerCase();

  try {
    if (originHeader) {
      const originHost = new URL(originHeader).host.toLowerCase();
      return originHost === expectedHost;
    }
    if (refererHeader) {
      const refHost = new URL(refererHeader).host.toLowerCase();
      return refHost === expectedHost;
    }
  } catch {
    return false;
  }

  return false;
}

export function createSignedOAuthState(adminUserId: string, secret: string): {
  state: string;
  signedCookieValue: string;
} {
  const nonce = crypto.randomBytes(24).toString('hex');
  const issuedAt = Date.now();
  const payload = `${nonce}.${adminUserId}.${issuedAt}`;
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  return {
    state: nonce,
    signedCookieValue: `${payload}.${sig}`,
  };
}

export function verifySignedOAuthState(
  returnedState: string | null,
  cookieValue: string | undefined,
  currentAdminId: string,
  secret: string
): boolean {
  if (!returnedState || !cookieValue) return false;
  const parts = cookieValue.split('.');
  if (parts.length !== 4) return false;

  const [nonce, adminUserId, issuedAtStr, sig] = parts;
  const issuedAt = Number(issuedAtStr);
  if (!nonce || !adminUserId || !issuedAt || !sig) return false;
  if (Date.now() - issuedAt > 10 * 60 * 1000) return false; // 10 min expiry
  if (adminUserId !== currentAdminId) return false;

  const payload = `${nonce}.${adminUserId}.${issuedAtStr}`;
  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('hex');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return false;
  }

  const retBuf = Buffer.from(returnedState, 'utf8');
  const nonceBuf = Buffer.from(nonce, 'utf8');
  return retBuf.length === nonceBuf.length && crypto.timingSafeEqual(retBuf, nonceBuf);
}

export { OAUTH_STATE_COOKIE };
