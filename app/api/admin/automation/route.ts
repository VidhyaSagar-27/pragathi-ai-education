import { NextRequest, NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/session';
import { getDb, updateDb, noCacheHeaders } from '@/lib/db';
import { retryAutomationNotification } from '@/lib/automation/engine';
import { GMAIL_TARGET_ACCOUNT } from '@/lib/email/gmail';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN'], { skipCsrf: true });
  if (!auth.ok) return auth.response;

  const db = await getDb();
  const logs = db.automationLogs || [];
  const wa = db.settings?.whatsappConfig;
  const gm = db.settings?.gmailConfig;
  const em = db.settings?.emailConfig;

  const hasWa = Boolean(
    process.env.WHATSAPP_API_TOKEN ||
      process.env.TWILIO_AUTH_TOKEN ||
      wa?.metaAccessToken ||
      wa?.metaApiToken ||
      (wa?.ultramsgInstanceId && wa?.ultramsgToken) ||
      (wa?.twilioAccountSid && wa?.twilioAuthToken)
  );

  const hasGmailOAuth = Boolean(
    (process.env.GMAIL_REFRESH_TOKEN || gm?.refreshToken) &&
      (process.env.GOOGLE_CLIENT_ID || gm?.clientId) &&
      (process.env.GOOGLE_CLIENT_SECRET || gm?.clientSecret)
  );
  const authorizedGmail =
    gm?.authorizedEmail ||
    process.env.GMAIL_SENDER_MAIL ||
    process.env.GMAIL_SENDER_EMAIL ||
    '';

  const providers = {
    whatsapp: {
      provider:
        wa?.provider === 'ULTRAMSG' && wa?.ultramsgInstanceId
          ? 'WhatsApp QR Linked Gateway'
          : wa?.metaAccessToken || process.env.WHATSAPP_API_TOKEN
          ? 'Meta WhatsApp Cloud API'
          : wa?.twilioAuthToken || process.env.TWILIO_AUTH_TOKEN
          ? 'Twilio WhatsApp API'
          : 'Not Configured',
      configured: hasWa,
    },
    email: {
      provider: hasGmailOAuth
        ? `Gmail OAuth (${authorizedGmail || GMAIL_TARGET_ACCOUNT})`
        : process.env.RESEND_API_KEY || em?.resendApiKey
        ? 'Resend Transactional API'
        : process.env.SMTP_HOST || em?.smtpHost
        ? 'SMTP Host'
        : 'Not Configured',
      configured: Boolean(
        hasGmailOAuth || process.env.RESEND_API_KEY || em?.resendApiKey || process.env.SMTP_HOST || em?.smtpHost
      ),
      authorizedEmail: authorizedGmail || null,
      targetEmail: GMAIL_TARGET_ACCOUNT,
      migrationComplete:
        hasGmailOAuth && authorizedGmail.toLowerCase() === GMAIL_TARGET_ACCOUNT.toLowerCase(),
    },
    inApp: {
      provider: 'Pragathi Learnspaces In-App Notification Engine',
      configured: true,
    },
    push: {
      provider: 'Web Push Notifications',
      configured: Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY),
    },
  };

  const stats = {
    total: logs.length,
    delivered: logs.filter((l) => l.status === 'DELIVERED').length,
    sent: logs.filter((l) => l.status === 'SENT').length,
    failed: logs.filter((l) => l.status === 'FAILED').length,
    notConfigured: logs.filter((l) => l.status === 'NOT_CONFIGURED').length,
    byChannel: {
      WHATSAPP: logs.filter((l) => l.channel === 'WHATSAPP').length,
      EMAIL: logs.filter((l) => l.channel === 'EMAIL').length,
      IN_APP: logs.filter((l) => l.channel === 'IN_APP').length,
      PUSH: logs.filter((l) => l.channel === 'PUSH').length,
    },
  };

  const rules = db.settings?.automationRules || {
    registrationSubmitted: true,
    registrationAccepted: true,
    registrationRejected: true,
    passwordReset: true,
    paymentConfirmed: true,
    attendanceAlerts: true,
    announcements: true,
    contactEnquiries: true,
    crmFollowups: true,
  };

  return NextResponse.json({ logs, providers, stats, rules }, { headers: noCacheHeaders });
}

export async function POST(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    if (body?.action === 'UPDATE_RULES' && body.rules && typeof body.rules === 'object') {
      await updateDb((dbState) => {
        if (!dbState.settings) dbState.settings = {} as any;
        dbState.settings.automationRules = {
          ...(dbState.settings.automationRules || {}),
          registrationSubmitted: body.rules.registrationSubmitted !== false,
          registrationAccepted: body.rules.registrationAccepted !== false,
          registrationRejected: body.rules.registrationRejected !== false,
          passwordReset: body.rules.passwordReset !== false,
          paymentConfirmed: body.rules.paymentConfirmed !== false,
          attendanceAlerts: body.rules.attendanceAlerts !== false,
          announcements: body.rules.announcements !== false,
          contactEnquiries: body.rules.contactEnquiries !== false,
          crmFollowups: body.rules.crmFollowups !== false,
        };
      });
      return NextResponse.json({ success: true });
    }

    const { logId } = body;
    if (!logId) {
      return NextResponse.json({ error: 'logId is required' }, { status: 400 });
    }

    const result = await retryAutomationNotification(logId);
    return NextResponse.json({ success: true, result });
  } catch (err: any) {
    console.error('Automation retry error:', err);
    return NextResponse.json({ error: err.message || 'Retry failed' }, { status: 500 });
  }
}
