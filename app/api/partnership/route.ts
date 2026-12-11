import { NextRequest, NextResponse } from 'next/server';
import { updateDb } from '@/lib/db';
import { SchoolPartnership } from '@/lib/db/types';
import { checkRateLimit, getClientIp } from '@/lib/security/rateLimit';
import { verifySameOriginRequest } from '@/lib/security/csrf';

export async function POST(req: NextRequest) {
  if (!verifySameOriginRequest(req)) {
    return NextResponse.json({ error: 'Cross-site request rejected.' }, { status: 403 });
  }
  const limit = checkRateLimit(`partnership:ip:${getClientIp(req)}`, {
    maxAttempts: 10,
    windowMs: 15 * 60 * 1000,
    lockDurationMs: 15 * 60 * 1000,
  });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Retry in ${limit.retryAfterSeconds}s.` },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    );
  }
  try {
    const body = await req.json();
    const {
      schoolName,
      contactPerson,
      designation,
      mobileNumber,
      email,
      schoolLocation,
      message,
    } = body;

    if (!schoolName || !contactPerson || !designation || !mobileNumber || !email || !schoolLocation) {
      return NextResponse.json(
        { error: 'Please fill in all required fields for school partnership.' },
        { status: 400 }
      );
    }

    const newPartnership: SchoolPartnership = {
      id: `part_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      schoolName: String(schoolName).trim(),
      contactPerson: String(contactPerson).trim(),
      designation: String(designation).trim(),
      mobileNumber: String(mobileNumber).trim(),
      email: String(email).trim().toLowerCase(),
      schoolLocation: String(schoolLocation).trim(),
      message: message ? String(message).trim() : '',
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    };

    await updateDb((db) => {
      db.partnerships.unshift(newPartnership);
    });

    return NextResponse.json({
      success: true,
      message:
        'Thank you! Your school partnership enquiry has been registered. The Pragathi Learnspaces team will get in touch with you shortly.',
    });
  } catch (error) {
    console.error('Partnership submission error:', error);
    return NextResponse.json(
      { error: 'Failed to submit school partnership request.' },
      { status: 500 }
    );
  }
}
