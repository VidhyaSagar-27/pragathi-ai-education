import { NextRequest } from 'next/server';
import { checkRateLimitNormalized, resetRateLimitNormalized } from '@/lib/db/normalized';

interface RateBucket {
  count: number;
  resetAt: number;
  lockedUntil?: number;
}

declare global {
  // eslint-disable-next-line no-var
  var __PRAGATHI_RATE_LIMITS__: Map<string, RateBucket> | undefined;
}

function getStore(): Map<string, RateBucket> {
  if (!globalThis.__PRAGATHI_RATE_LIMITS__) {
    globalThis.__PRAGATHI_RATE_LIMITS__ = new Map();
  }
  return globalThis.__PRAGATHI_RATE_LIMITS__;
}

export function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  const realIp = req.headers.get('x-real-ip');
  if (realIp) return realIp.trim();
  return 'unknown';
}

export interface RateLimitCheckResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

/**
 * In-memory sliding window rate limiter for Edge/Node Serverless protection.
 * Note: Paired with persistent DB-backed account lockout in login/OTP routes.
 */
export function checkRateLimit(
  key: string,
  options: { maxAttempts: number; windowMs: number; lockDurationMs?: number }
): RateLimitCheckResult {
  const store = getStore();
  const now = Date.now();

  // Periodic cleanup to avoid unbounded map growth
  if (store.size > 5000) {
    for (const [k, b] of Array.from(store.entries())) {
      if (b.resetAt < now && (!b.lockedUntil || b.lockedUntil < now)) {
        store.delete(k);
      }
    }
  }

  let bucket = store.get(key);
  if (bucket?.lockedUntil && bucket.lockedUntil > now) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((bucket.lockedUntil - now) / 1000)),
    };
  }

  if (!bucket || bucket.resetAt <= now) {
    bucket = {
      count: 1,
      resetAt: now + options.windowMs,
    };
    store.set(key, bucket);
    return {
      allowed: true,
      remaining: Math.max(0, options.maxAttempts - 1),
      retryAfterSeconds: 0,
    };
  }

  bucket.count += 1;
  if (bucket.count > options.maxAttempts) {
    if (options.lockDurationMs) {
      bucket.lockedUntil = now + options.lockDurationMs;
    }
    const retryMs = (bucket.lockedUntil || bucket.resetAt) - now;
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil(retryMs / 1000)),
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, options.maxAttempts - bucket.count),
    retryAfterSeconds: 0,
  };
}

export function resetRateLimitKey(key: string): void {
  getStore().delete(key);
}

export async function resetRateLimitDistributed(key: string): Promise<void> {
  resetRateLimitKey(key);
  try {
    await resetRateLimitNormalized(key);
  } catch (err) {
    console.warn('Distributed rate limit reset error:', err);
  }
}

/**
 * Distributed PostgreSQL-backed rate limiter when normalized tables are enabled,
 * seamlessly falling back to the fast in-memory window otherwise.
 */
export async function checkRateLimitDistributed(
  key: string,
  options: { maxAttempts: number; windowMs: number; lockDurationMs?: number }
): Promise<RateLimitCheckResult> {
  try {
    const dbResult = await checkRateLimitNormalized(key, options);
    if (dbResult) return dbResult;
  } catch (err) {
    console.warn('Distributed rate limit query error, falling back to local memory window:', err);
  }
  return checkRateLimit(key, options);
}
