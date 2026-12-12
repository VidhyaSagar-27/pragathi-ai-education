import { NextRequest, NextResponse } from 'next/server';
import { updateDb } from '@/lib/db';
import { ContactMessage } from '@/lib/db/types';
import { checkRateLimit, getClientIp } from '@/lib/security/rateLimit';
import { verifySameOriginRequest } from '@/lib/security/csrf';

export async function POST(req: NextRequest) {
  if (!verifySameOriginRequest(req)) {
    return NextResponse.json({ error: 'Cross-site request rejected.' }, { status: 403 });
  }
  const limit = checkRateLimit(`contact:ip:${getClientIp(req)}`, {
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
    const { name, email, phone, subject, message } = body;

    if (!name || !email || !message) {
      return NextResponse.json(
        { error: 'Name, email, and message are required.' },
        { status: 400 }
      );
    }

    const newMessage: ContactMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      name: String(name).trim().slice(0, 120),
      email: String(email).trim().toLowerCase().slice(0, 160),
      phone: phone ? String(phone).trim().slice(0, 20) : '',
      subject: subject ? String(subject).trim().slice(0, 160) : 'General Inquiry',
      message: String(message).trim().slice(0, 3000),
      isRead: false,
      createdAt: new Date().toISOString(),
    };

    await updateDb((db) => {
      db.messages.unshift(newMessage);
    });

    return NextResponse.json({
      success: true,
      message: 'Thank you for contacting Pragathi Learnspaces! Your message has been received.',
    });
  } catch (error) {
    console.error('Contact submission error:', error);
    return NextResponse.json(
      { error: 'Failed to submit contact message.' },
      { status: 500 }
    );
  }
}
