import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { checkRateLimit, getClientIp } from '@/lib/security/rateLimit';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  const limit = checkRateLimit(`cert:ip:${getClientIp(req)}`, {
    maxAttempts: 40,
    windowMs: 15 * 60 * 1000,
    lockDurationMs: 10 * 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Retry in ${limit.retryAfterSeconds}s.` },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    );
  }
  const { searchParams } = new URL(req.url);
  const certId = (searchParams.get('id') || '').trim();

  if (!certId) {
    return NextResponse.json({ error: 'Certificate ID or Number is required.' }, { status: 400 });
  }

  const db = await getDb();
  const certs = db.certificates || [];
  const cert = certs.find(
    (c) =>
      c.certificateNumber.toLowerCase() === certId.toLowerCase() ||
      c.id.toLowerCase() === certId.toLowerCase()
  );

  if (!cert) {
    return NextResponse.json(
      { valid: false, message: 'Certificate record not found. Please verify the ID number.' },
      { status: 404 }
    );
  }

  const isHistoricalPreRebrand =
    Boolean(cert.issueDate && cert.issueDate < '2026-10-16') ||
    /pragathi ai/i.test(cert.programName || '');

  return NextResponse.json({
    valid: true,
    certificate: {
      certificateNumber: cert.certificateNumber,
      studentName: cert.studentName,
      programName: cert.programName,
      issueDate: cert.issueDate,
      status: cert.status,
      issuer: isHistoricalPreRebrand
        ? 'Pragathi AI Foundation Program'
        : 'PRAGATHI LEARNSPACES PRIVATE LIMITED',
      verifiedAt: new Date().toISOString(),
    },
  });
}
