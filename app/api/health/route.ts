import { NextResponse } from 'next/server';
import { getDb, noCacheHeaders } from '@/lib/db';

export const dynamic = 'force-dynamic';

/**
 * Lightweight Health Endpoint (Hardened)
 * Never exposes environment variable keys, database connection prefixes, or stack traces.
 */
export async function GET() {
  try {
    await getDb();
    return NextResponse.json(
      {
        status: 'healthy',
        service: 'pragathi-learnspaces',
        timestamp: new Date().toISOString(),
      },
      { status: 200, headers: noCacheHeaders }
    );
  } catch {
    return NextResponse.json(
      {
        status: 'degraded',
        service: 'pragathi-learnspaces',
        timestamp: new Date().toISOString(),
      },
      { status: 503, headers: noCacheHeaders }
    );
  }
}
