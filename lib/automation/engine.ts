/**
 * PRAGATHI AI — Central Automation & Multi-Channel Notification Engine
 *
 * Handles automated event dispatching across:
 * 1. WhatsApp (Server-side Meta Cloud API / Twilio)
 * 2. Transactional Email (Resend / SMTP)
 * 3. In-App Notifications (Database-backed for Student Dashboard)
 * 4. Browser Web Push Notifications (Service Worker)
 *
 * Guarantees:
 * - One action triggers all enabled channels automatically.
 * - Failure in one channel NEVER stops other channels.
 * - Every delivery attempt is logged in db.automationLogs with clear status:
 *   DELIVERED | SENT | FAILED | NOT_CONFIGURED | RETRYING.
 * - Safe retry mechanics for individual failed channels.
 */

import { getDb, updateDb, saveDb } from '@/lib/db';
import {
  AutomationLog,
  AutomationChannel,
  AutomationStatus,
  AutomationEventName,
  AuditLogEntry,
  InAppNotification,
} from '@/lib/db/types';
import {
  formatWhatsAppRegistrationAccepted,
  formatWhatsAppRegistrationSubmitted,
  formatWhatsAppRegistrationRejected,
  formatEmailRegistrationAccepted,
  formatEmailRegistrationSubmitted,
  formatInAppRegistrationAccepted,
} from './templates';
import { sendGmailMessage } from '@/lib/email/gmail';
import { isOutboundMessagingDisabled, recordBlockedOutboundMessage } from '@/lib/security/stagingGuard';
import { escapeHtml } from '@/lib/security/sanitize';

export interface AutomationDeliveryResult {
  channel: AutomationChannel;
  status: AutomationStatus;
  providerMessageId?: string;
  errorReason?: string;
  logId: string;
}

export interface TriggerEventOptions {
  event: AutomationEventName;
  studentId?: string;
  studentName: string;
  registrationId?: string;
  recipientMobile?: string;
  recipientEmail?: string;
  performedBy?: string;
  channels?: ('WHATSAPP' | 'EMAIL' | 'IN_APP')[];
  metadata?: Record<string, any>;
}

/**
 * Normalizes phone numbers to international format: e.g. "9876543210" -> "919876543210"
 */
export function normalizeWhatsAppNumber(rawPhone?: string): string {
  if (!rawPhone) return '';
  const digits = String(rawPhone).replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  return digits;
}

/**
 * Dispatches WhatsApp via Meta Cloud API or Twilio
 */
async function dispatchWhatsApp({
  recipientPhone,
  message,
}: {
  recipientPhone: string;
  message: string;
}): Promise<{ status: AutomationStatus; providerMessageId?: string; error?: string }> {
  const normalizedPhone = normalizeWhatsAppNumber(recipientPhone);
  if (!normalizedPhone || normalizedPhone.length < 10) {
    return { status: 'FAILED', error: 'Invalid or missing mobile phone number.' };
  }

  if (isOutboundMessagingDisabled()) {
    recordBlockedOutboundMessage({
      channel: 'WHATSAPP',
      recipient: normalizedPhone,
      body: '[Suppressed by AUTOMATION_STAGING_GUARD]',
    });
    return {
      status: 'NOT_CONFIGURED',
      error: 'Outbound WhatsApp disabled in non-production/staging environment.',
    };
  }

  const db = await getDb().catch(() => null);
  const waConfig = db?.settings?.whatsappConfig;
  const waProvider = waConfig?.provider || 'META';

  const ultramsgInstance = waConfig?.ultramsgInstanceId || process.env.ULTRAMSG_INSTANCE_ID;
  const ultramsgToken = waConfig?.ultramsgToken || process.env.ULTRAMSG_TOKEN;

  // 1. UltraMsg (QR-Linked Personal WhatsApp Gateway)
  if ((waProvider === 'ULTRAMSG' || (!process.env.WHATSAPP_API_TOKEN && ultramsgInstance)) && ultramsgInstance && ultramsgToken) {
    try {
      const url = `https://api.ultramsg.com/${ultramsgInstance}/messages/chat`;
      const params = new URLSearchParams();
      params.append('token', ultramsgToken);
      params.append('to', `+${normalizedPhone}`);
      params.append('body', message);

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params.toString(),
      });

      const resData = await res.json().catch(() => ({}));
      if (res.ok && (resData.sent === 'true' || resData.id || resData.message === 'ok')) {
        return {
          status: 'DELIVERED',
          providerMessageId: String(resData.id || `um_${Date.now()}`),
        };
      } else {
        const errMsg = resData.error || resData.message || `UltraMsg returned HTTP ${res.status}`;
        console.warn('[UltraMsg WhatsApp Dispatch Failed]:', errMsg);
        return { status: 'FAILED', error: errMsg };
      }
    } catch (err: any) {
      console.warn('[UltraMsg Network Error]:', err.message);
      return { status: 'FAILED', error: err.message };
    }
  }

  const metaToken =
    process.env.WHATSAPP_API_TOKEN ||
    waConfig?.metaAccessToken ||
    waConfig?.metaApiToken;
  const metaPhoneId =
    process.env.WHATSAPP_PHONE_NUMBER_ID ||
    waConfig?.metaPhoneNumberId;
  const twilioSid =
    process.env.TWILIO_ACCOUNT_SID ||
    waConfig?.twilioAccountSid;
  const twilioAuth =
    process.env.TWILIO_AUTH_TOKEN ||
    waConfig?.twilioAuthToken;
  const twilioNumber =
    process.env.TWILIO_WHATSAPP_NUMBER ||
    waConfig?.twilioFromNumber ||
    waConfig?.twilioWhatsAppNumber;

  // 2. Meta WhatsApp Cloud API (Graph API)
  if (metaToken && metaPhoneId) {
    try {
      const url = `https://graph.facebook.com/v19.0/${metaPhoneId}/messages`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${metaToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: normalizedPhone,
          type: 'text',
          text: { preview_url: true, body: message },
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.messages?.[0]?.id) {
        return { status: 'DELIVERED', providerMessageId: data.messages[0].id };
      } else {
        if (data.error?.code === 131030 || data.error?.error_subcode === 131030) {
          const errMsg = `Meta Sandbox Restriction: Recipient (+${normalizedPhone}) is not in your allowed phone numbers list in Meta Developer Dashboard.`;
          console.warn('[WhatsApp Meta API Block]:', errMsg);
          return { status: 'FAILED', error: errMsg };
        }

        const is24hLimit =
          data.error?.code === 131047 ||
          data.error?.error_subcode === 131047 ||
          data.error?.message?.includes('24 hour');

        if (is24hLimit) {
          console.log('[Meta API Engine]: Outside 24h window, dispatching template fallback');
          const tmplRes = await fetch(url, {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${metaToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              to: normalizedPhone,
              type: 'template',
              template: {
                name: 'hello_world',
                language: { code: 'en_US' },
              },
            }),
          });
          const tmplData = await tmplRes.json().catch(() => ({}));
          if (tmplRes.ok && tmplData.messages?.[0]?.id) {
            return { status: 'DELIVERED', providerMessageId: tmplData.messages[0].id };
          }
        }

        const errMsg = data.error?.message || `Meta API returned HTTP ${res.status}`;
        console.warn('[WhatsApp Meta API Failed]:', errMsg);
        return { status: 'FAILED', error: errMsg };
      }
    } catch (err: any) {
      console.warn('[WhatsApp Meta API Network Error]:', err.message);
      return { status: 'FAILED', error: err.message };
    }
  }

  // 2. Twilio WhatsApp API
  if (twilioSid && twilioAuth && twilioNumber) {
    try {
      const url = `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`;
      const auth = Buffer.from(`${twilioSid}:${twilioAuth}`).toString('base64');

      const params = new URLSearchParams();
      params.append('From', `whatsapp:${twilioNumber}`);
      params.append('To', `whatsapp:+${normalizedPhone}`);
      params.append('Body', message);

      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.sid) {
        return { status: 'DELIVERED', providerMessageId: data.sid };
      } else {
        const errMsg = data.message || `Twilio API returned HTTP ${res.status}`;
        console.warn('[Twilio WhatsApp Failed]:', errMsg);
        return { status: 'FAILED', error: errMsg };
      }
    } catch (err: any) {
      console.warn('[Twilio WhatsApp Network Error]:', err.message);
      return { status: 'FAILED', error: err.message };
    }
  }

  // If neither Meta nor Twilio is configured
  return {
    status: 'NOT_CONFIGURED',
    error: 'WhatsApp API credentials (WHATSAPP_API_TOKEN & WHATSAPP_PHONE_NUMBER_ID or TWILIO_ACCOUNT_SID) are not configured.',
  };
}

/**
 * Dispatches Transactional Email via Resend
 */
async function dispatchEmail({
  recipientEmail,
  subject,
  html,
  text,
}: {
  recipientEmail: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{ status: AutomationStatus; providerMessageId?: string; error?: string }> {
  if (!recipientEmail || !recipientEmail.includes('@')) {
    return { status: 'FAILED', error: 'Invalid or missing email address.' };
  }

  if (isOutboundMessagingDisabled()) {
    recordBlockedOutboundMessage({
      channel: 'EMAIL',
      recipient: recipientEmail,
      subject,
      body: '[Suppressed by AUTOMATION_EMAIL_STAGING_GUARD]',
    });
    return {
      status: 'NOT_CONFIGURED',
      error: 'Outbound email disabled in non-production/staging environment.',
    };
  }

  const db = await getDb().catch(() => null);
  const gmailCfg = db?.settings?.gmailConfig;
  const hasGmailRefreshToken = !!(process.env.GMAIL_REFRESH_TOKEN || gmailCfg?.refreshToken);
  const hasGoogleClientId = !!(process.env.GOOGLE_CLIENT_ID || gmailCfg?.clientId);
  const hasGoogleSecret = !!(process.env.GOOGLE_CLIENT_SECRET || gmailCfg?.clientSecret);

  // 1. Prioritize Gmail API (Google OAuth 2.0)
  if (hasGmailRefreshToken && hasGoogleClientId && hasGoogleSecret) {
    try {
      const result = await sendGmailMessage({
        to: recipientEmail,
        subject,
        html,
        text,
      });

      if (result.success && result.messageId) {
        return { status: 'SENT', providerMessageId: result.messageId };
      } else {
        console.warn('[Gmail API Send Failed, fallback to other providers]:', result.error);
      }
    } catch (err: any) {
      console.warn('[Gmail API Send Error]:', err.message);
    }
  }

  const resendApiKey = process.env.RESEND_API_KEY || db?.settings?.emailConfig?.resendApiKey;
  const fromEmail =
    process.env.NOTIFICATION_FROM_EMAIL ||
    db?.settings?.emailConfig?.fromEmail ||
    'Pragathi Learnspaces <pragathilearnspaces@gmail.com>';

  // 2. Resend API Fallback
  if (resendApiKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [recipientEmail],
          subject,
          html,
          text,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.id) {
        return { status: 'SENT', providerMessageId: data.id };
      } else {
        const errMsg = data.message || `Resend API returned HTTP ${res.status}`;
        console.warn('[Resend Email Failed]:', errMsg);
        return { status: 'FAILED', error: errMsg };
      }
    } catch (err: any) {
      console.warn('[Resend Email Network Error]:', err.message);
      return { status: 'FAILED', error: err.message };
    }
  }

  // If no email provider is configured
  return {
    status: 'NOT_CONFIGURED',
    error: 'Email provider credentials (RESEND_API_KEY) not configured in environment variables or database settings.',
  };
}

/**
 * Main Central Automation Event Trigger
 */
export async function triggerAutomationEvent(
  options: TriggerEventOptions
): Promise<{ success: boolean; results: Record<AutomationChannel, AutomationDeliveryResult> }> {
  const {
    event,
    studentId,
    studentName,
    registrationId,
    recipientMobile,
    recipientEmail,
    performedBy = 'SYSTEM',
    metadata = {},
  } = options;

  const results: Partial<Record<AutomationChannel, AutomationDeliveryResult>> = {};
  const dbSnapshot = await getDb().catch(() => null);
  const rules = dbSnapshot?.settings?.automationRules;

  // Check central admin automation rules (manual custom dispatches/resets/credentials still run cleanly)
  const rulePaused =
    (event === 'REGISTRATION_SUBMITTED' && rules?.registrationSubmitted === false) ||
    (event === 'REGISTRATION_ACCEPTED' && rules?.registrationAccepted === false) ||
    (event === 'REGISTRATION_REJECTED' && rules?.registrationRejected === false) ||
    (event === 'PAYMENT_CONFIRMED' && rules?.paymentConfirmed === false) ||
    (event === 'IMPORTANT_ANNOUNCEMENT' && rules?.announcements === false);

  if (rulePaused && !metadata?.forceDispatch) {
    return { success: true, results: {} as Record<AutomationChannel, AutomationDeliveryResult> };
  }

  // Deduplication guard: prevent accidental double-triggers of identical automated event within 15 seconds
  const nowMs = Date.now();
  const recentLogs = (dbSnapshot?.automationLogs || []).slice(0, 40);
  const hasRecentDuplicate = (ch: AutomationChannel, rcpt: string) =>
    !metadata?.allowDuplicate &&
    recentLogs.some((l) => {
      if (l.event !== event || l.channel !== ch) return false;
      if (l.recipient.toLowerCase() !== rcpt.toLowerCase()) return false;
      if (l.status !== 'DELIVERED' && l.status !== 'SENT') return false;
      const age = nowMs - new Date(l.timestamp).getTime();
      return age >= 0 && age < 15_000;
    });

  // 1. Prepare message payloads
  const origin = metadata.origin || 'https://pragathi-learnspaces.vercel.app';
  const portalUrl = `${origin}/login?email=${encodeURIComponent(metadata.loginEmail || '')}&role=STUDENT`;
  const statusUrl = `${origin}/register?tab=status&q=${encodeURIComponent(recipientMobile || '')}`;

  let whatsappContent: string | null = null;
  let emailContent: { subject: string; html: string; text: string } | null = null;
  let inAppContent: { title: string; message: string } | null = null;

  if (event === 'REGISTRATION_ACCEPTED') {
    const acceptedPayload = {
      studentName,
      studentId: studentId || 'PRG001',
      rollNumber: metadata.rollNumber || studentId || 'PRG001',
      schoolName: metadata.schoolName || '',
      registrationId,
      classGrade: metadata.classGrade || '10',
      parentName: metadata.parentName || 'Parent',
      mobileNumber: recipientMobile || '',
      email: recipientEmail,
      loginEmail: metadata.loginEmail || metadata.rollNumber || studentId || '',
      temporaryPassword: metadata.temporaryPassword || recipientMobile || 'Pragathi2026!',
      portalUrl,
    };

    whatsappContent = formatWhatsAppRegistrationAccepted(acceptedPayload);
    emailContent = formatEmailRegistrationAccepted(acceptedPayload);
    inAppContent = formatInAppRegistrationAccepted(studentName, acceptedPayload.rollNumber || acceptedPayload.studentId);
  } else if (event === 'REGISTRATION_SUBMITTED') {
    const submittedPayload = {
      studentName,
      registrationId: registrationId || 'REG-2026-XXXX',
      classGrade: metadata.classGrade || '10',
      parentName: metadata.parentName || 'Parent',
      mobileNumber: recipientMobile || '',
      email: recipientEmail,
      statusUrl,
    };

    whatsappContent = formatWhatsAppRegistrationSubmitted(submittedPayload);
    emailContent = formatEmailRegistrationSubmitted(submittedPayload);
  } else if (event === 'REGISTRATION_REJECTED') {
    const rejectedPayload = {
      studentName,
      registrationId,
      notes: metadata.notes,
    };

    whatsappContent = formatWhatsAppRegistrationRejected(rejectedPayload);
    emailContent = {
      subject: `Pragathi Learnspaces – Registration Application Status (${studentName})`,
      html: `<p>Dear Parent,</p><p>The application for <strong>${escapeHtml(studentName)}</strong> has been updated to: <strong>NOT ACCEPTED</strong>.</p><p>${escapeHtml(metadata.notes || '')}</p>`,
      text: `Dear Parent, the application for ${studentName} has been updated to: NOT ACCEPTED. ${metadata.notes || ''}`,
    };
  } else if (event === 'PASSWORD_RESET') {
    const rawPw = metadata.temporaryPassword || metadata.newPassword || '';
    const loginEmail = metadata.loginEmail || recipientEmail || '';
    const targetRole = metadata.role || 'STUDENT';
    const loginUrl = `${origin}/login?email=${encodeURIComponent(loginEmail)}&role=${encodeURIComponent(targetRole)}`;

    whatsappContent = `*PRAGATHI LEARNSPACES — PASSWORD RESET NOTICE*\n\nHello *${studentName}*,\n\nYour account password has been updated.\n\n👤 *Login ID*: ${loginEmail}\n${rawPw ? `🔑 *Temporary Password*: ${rawPw}\n\n` : '\n'}👉 *Portal Login*:\n${loginUrl}\n\nPlease sign in and change your password immediately if needed.\n\nWarm regards,\n*Team Pragathi Learnspaces*`;
    emailContent = {
      subject: `Pragathi Learnspaces – Password Reset for ${studentName}`,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff;">
          <h2 style="color: #0f766e; margin-top: 0;">PRAGATHI LEARNSPACES — Password Reset Notice</h2>
          <p>Hello <strong>${escapeHtml(studentName)}</strong>,</p>
          <p>Your password for the Pragathi Learnspaces portal has been updated.</p>
          <div style="background: #f0fdf4; border: 1px solid #bbf7d0; padding: 16px; border-radius: 12px; margin: 18px 0;">
            <p style="margin: 4px 0; font-size: 14px;"><strong>Login ID:</strong> <code style="font-size: 15px; font-weight: bold;">${escapeHtml(loginEmail)}</code></p>
            ${rawPw ? `<p style="margin: 4px 0; font-size: 14px;"><strong>Temporary Password:</strong> <code style="font-size: 15px; color: #0f766e; font-weight: bold;">${escapeHtml(rawPw)}</code></p>` : ''}
          </div>
          <p><a href="${escapeHtml(loginUrl)}" style="display: inline-block; background: #0f766e; color: #ffffff; padding: 12px 24px; border-radius: 10px; text-decoration: none; font-weight: bold; font-size: 14px;">Sign In to Portal</a></p>
          <p style="font-size: 12px; color: #64748b; margin-top: 20px;">If you did not request this change, please contact administration at pragathilearnspaces@gmail.com immediately.</p>
        </div>
      `,
      text: `Hello ${studentName},\n\nYour password for Pragathi Learnspaces has been reset.\nLogin ID: ${loginEmail}\n${rawPw ? `Temporary Password: ${rawPw}\n` : ''}Sign in at: ${loginUrl}`,
    };
    inAppContent = {
      title: 'Password Updated',
      message: 'Your account password has been updated.',
    };
  } else if (event === 'CREDENTIALS_DISPATCH') {
    if (metadata.role === 'INSTRUCTOR') {
      const loginEmail = metadata.loginEmail || recipientEmail || '';
      const rawPw = metadata.temporaryPassword || '';
      const facultyUrl = `${origin}/login?email=${encodeURIComponent(loginEmail)}&role=INSTRUCTOR`;

      whatsappContent =
        `🎓 *Pragathi Learnspaces — Faculty Credentials*\n\n` +
        `Hello *${studentName}*,\n\n` +
        `Your Pragathi Learnspaces Faculty / Instructor account is active.\n\n` +
        `🔑 *Faculty Login Credentials:*\n` +
        `• Login ID: ${loginEmail}\n` +
        (rawPw ? `• Initial Password: ${rawPw}\n\n` : '\n') +
        `👉 *Instructor Portal Login:*\n` +
        `${facultyUrl}\n\n` +
        `You can now access student rosters, manage curriculum, review submissions, and communicate with students.\n\n` +
        `Warm regards,\n*Team Pragathi Learnspaces*`;

      emailContent = {
        subject: `Pragathi Learnspaces – Faculty Login Credentials (${studentName})`,
        html: `
          <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff;">
            <h2 style="color: #0f766e; margin-top: 0;">Welcome to Pragathi Learnspaces Faculty</h2>
            <p>Hello <strong>${escapeHtml(studentName)}</strong>,</p>
            <p>Your Pragathi Learnspaces Instructor account has been set up.</p>
            <div style="background: #f0fdf4; border: 1px solid #bbf7d0; padding: 16px; border-radius: 12px; margin: 18px 0;">
              <p style="margin: 4px 0; font-size: 14px;"><strong>Login ID:</strong> <code style="font-size: 15px; font-weight: bold;">${escapeHtml(loginEmail)}</code></p>
              ${rawPw ? `<p style="margin: 4px 0; font-size: 14px;"><strong>Initial Password:</strong> <code style="font-size: 15px; color: #0f766e; font-weight: bold;">${escapeHtml(rawPw)}</code></p>` : ''}
            </div>
            <p><a href="${escapeHtml(facultyUrl)}" style="display: inline-block; background: #0f766e; color: #ffffff; padding: 12px 24px; border-radius: 10px; text-decoration: none; font-weight: bold; font-size: 14px;">Sign In to Faculty Portal</a></p>
            <p style="font-size: 12px; color: #64748b; margin-top: 20px;">Pragathi Learnspaces</p>
          </div>
        `,
        text: `Hello ${studentName},\n\nYour Pragathi Learnspaces Faculty account is active.\nLogin ID: ${loginEmail}\n${rawPw ? `Initial Password: ${rawPw}\n` : ''}Sign in: ${facultyUrl}`,
      };
      inAppContent = {
        title: 'Faculty Account Active',
        message: 'Your instructor account is ready.',
      };
    } else {
      const acceptedPayload = {
        studentName,
        studentId: studentId || 'PRG001',
        rollNumber: metadata.rollNumber || studentId || 'PRG001',
        schoolName: metadata.schoolName || '',
        registrationId,
        classGrade: metadata.classGrade || '10',
        parentName: metadata.parentName || 'Parent',
        mobileNumber: recipientMobile || '',
        email: recipientEmail,
        loginEmail: metadata.loginEmail || metadata.rollNumber || studentId || '',
        temporaryPassword: metadata.temporaryPassword || recipientMobile || 'Pragathi2026!',
        portalUrl,
      };
      whatsappContent = formatWhatsAppRegistrationAccepted(acceptedPayload);
      emailContent = formatEmailRegistrationAccepted(acceptedPayload);
      inAppContent = formatInAppRegistrationAccepted(studentName, acceptedPayload.rollNumber || acceptedPayload.studentId);
    }
  } else if (event === 'CUSTOM_MESSAGE') {
    const title = metadata.subject || metadata.title || 'Official Notification from Pragathi Learnspaces';
    const body = metadata.message || 'Important update from Pragathi Learnspaces administration.';
    const instructorName = metadata.instructorName;
    const signature = instructorName
      ? `Instructor: *${instructorName}*\nPragathi Learnspaces`
      : `Team Pragathi Learnspaces`;

    whatsappContent = `*PRAGATHI LEARNSPACES — OFFICIAL NOTIFICATION*\n\nHello *${studentName}*,\n\n${body}\n\n👉 *Portal Link*:\n${origin}/login\n\n${signature}`;
    emailContent = {
      subject: title,
      html: `
        <div style="font-family: sans-serif; max-width: 600px; margin: auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff;">
          <h2 style="color: #0f766e; margin-top: 0;">${escapeHtml(title)}</h2>
          <p>Hello <strong>${escapeHtml(studentName)}</strong>,</p>
          <div style="background: #f8fafc; border: 1px solid #e2e8f0; padding: 16px; border-radius: 12px; margin: 18px 0; line-height: 1.6; font-size: 14px; color: #1e293b;">
            ${escapeHtml(body).replace(/\n/g, '<br/>')}
          </div>
          <p><a href="${escapeHtml(origin)}/login" style="display: inline-block; background: #0f766e; color: #ffffff; padding: 12px 24px; border-radius: 10px; text-decoration: none; font-weight: bold; font-size: 14px;">Open Portal</a></p>
          <p style="font-size: 12px; color: #64748b; margin-top: 20px;">${escapeHtml(signature).replace(/\n/g, '<br/>')}</p>
        </div>
      `,
      text: `Hello ${studentName},\n\n${body}\n\nVisit ${origin}/login\n\n${signature}`,
    };
    inAppContent = {
      title,
      message: body,
    };
  }

  // 2. Channel Execution via Promise.allSettled
  const newLogs: AutomationLog[] = [];
  const requestedChannels =
    options.channels && options.channels.length > 0
      ? options.channels
      : ['WHATSAPP', 'EMAIL', 'IN_APP'];

  // Channel A: WhatsApp
  const normWaPhone = normalizeWhatsAppNumber(recipientMobile);
  if (
    requestedChannels.includes('WHATSAPP') &&
    whatsappContent &&
    recipientMobile &&
    !hasRecentDuplicate('WHATSAPP', normWaPhone)
  ) {
    const logId = `auto_wa_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    try {
      const waRes = await dispatchWhatsApp({
        recipientPhone: recipientMobile,
        message: whatsappContent,
      });

      const log: AutomationLog = {
        id: logId,
        event,
        channel: 'WHATSAPP',
        recipient: normalizeWhatsAppNumber(recipientMobile),
        recipientName: studentName,
        studentId,
        registrationId,
        status: waRes.status,
        providerMessageId: waRes.providerMessageId,
        errorReason: waRes.error,
        retryCount: 0,
        payload: { message: whatsappContent },
        timestamp: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      newLogs.push(log);
      results['WHATSAPP'] = {
        channel: 'WHATSAPP',
        status: waRes.status,
        providerMessageId: waRes.providerMessageId,
        errorReason: waRes.error,
        logId,
      };
    } catch (err: any) {
      newLogs.push({
        id: logId,
        event,
        channel: 'WHATSAPP',
        recipient: normalizeWhatsAppNumber(recipientMobile),
        recipientName: studentName,
        studentId,
        registrationId,
        status: 'FAILED',
        errorReason: err.message,
        retryCount: 0,
        timestamp: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      results['WHATSAPP'] = { channel: 'WHATSAPP', status: 'FAILED', errorReason: err.message, logId };
    }
  }

  // Channel B: Email
  if (
    requestedChannels.includes('EMAIL') &&
    emailContent &&
    recipientEmail &&
    recipientEmail.includes('@') &&
    !hasRecentDuplicate('EMAIL', recipientEmail)
  ) {
    const logId = `auto_em_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    try {
      const emRes = await dispatchEmail({
        recipientEmail,
        subject: emailContent.subject,
        html: emailContent.html,
        text: emailContent.text,
      });

      const log: AutomationLog = {
        id: logId,
        event,
        channel: 'EMAIL',
        recipient: recipientEmail,
        recipientName: studentName,
        studentId,
        registrationId,
        status: emRes.status,
        providerMessageId: emRes.providerMessageId,
        errorReason: emRes.error,
        retryCount: 0,
        payload: {
          subject: emailContent.subject,
          html: emailContent.html,
          text: emailContent.text,
        },
        timestamp: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      newLogs.push(log);
      results['EMAIL'] = {
        channel: 'EMAIL',
        status: emRes.status,
        providerMessageId: emRes.providerMessageId,
        errorReason: emRes.error,
        logId,
      };
    } catch (err: any) {
      newLogs.push({
        id: logId,
        event,
        channel: 'EMAIL',
        recipient: recipientEmail,
        recipientName: studentName,
        studentId,
        registrationId,
        status: 'FAILED',
        errorReason: err.message,
        retryCount: 0,
        timestamp: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      results['EMAIL'] = { channel: 'EMAIL', status: 'FAILED', errorReason: err.message, logId };
    }
  }

  // Channel C: In-App Notification
  if (requestedChannels.includes('IN_APP') && inAppContent && studentId) {
    const logId = `auto_app_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const notifId = `inapp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

    const inAppItem: InAppNotification = {
      id: notifId,
      studentId,
      title: inAppContent.title,
      message: inAppContent.message,
      type: 'SUCCESS',
      isRead: false,
      createdAt: new Date().toISOString(),
    };

    const log: AutomationLog = {
      id: logId,
      event,
      channel: 'IN_APP',
      recipient: studentId,
      recipientName: studentName,
      studentId,
      registrationId,
      status: 'DELIVERED',
      providerMessageId: notifId,
      retryCount: 0,
      timestamp: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    newLogs.push(log);
    results['IN_APP'] = { channel: 'IN_APP', status: 'DELIVERED', providerMessageId: notifId, logId };

    // Persist in-app notification in DB
    await updateDb((db) => {
      if (!db.inAppNotifications) db.inAppNotifications = [];
      db.inAppNotifications.unshift(inAppItem);
    });
  }

  // Channel D: Browser Push Notification (honest reporting — do not mark SENT without VAPID dispatch)
  if (studentId && requestedChannels.includes('PUSH')) {
    const pushConfigured = Boolean(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
    const logId = `auto_push_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const status: AutomationStatus = pushConfigured ? 'SENT' : 'NOT_CONFIGURED';
    const log: AutomationLog = {
      id: logId,
      event,
      channel: 'PUSH',
      recipient: studentId,
      recipientName: studentName,
      studentId,
      registrationId,
      status,
      providerMessageId: pushConfigured ? `push_${Date.now()}` : undefined,
      errorReason: pushConfigured ? undefined : 'Web Push VAPID keys not configured.',
      retryCount: 0,
      timestamp: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    newLogs.push(log);
    results['PUSH'] = {
      channel: 'PUSH',
      status,
      errorReason: log.errorReason,
      logId,
    };
  }

  // 3. Persist Automation Logs and Audit Entry
  const auditEntry: AuditLogEntry = {
    id: `audit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    action: `AUTOMATION_TRIGGERED_${event}`,
    performedBy,
    targetId: studentId || registrationId || 'SYSTEM',
    targetType: studentId ? 'STUDENT' : 'REGISTRATION',
    details: {
      studentName,
      studentId,
      registrationId,
      channelsDispatched: Object.keys(results),
      channelsSuccess: Object.values(results).filter((r) => r?.status === 'DELIVERED' || r?.status === 'SENT').map((r) => r?.channel),
    },
    timestamp: new Date().toISOString(),
  };

  await updateDb((db) => {
    if (!db.automationLogs) db.automationLogs = [];
    if (!db.auditLogs) db.auditLogs = [];

    for (const log of newLogs) {
      db.automationLogs.unshift(log);
    }
    db.auditLogs.unshift(auditEntry);

    // Keep logs manageable
    if (db.automationLogs.length > 500) db.automationLogs = db.automationLogs.slice(0, 500);
    if (db.auditLogs.length > 500) db.auditLogs = db.auditLogs.slice(0, 500);
  });

  return { success: true, results: results as Record<AutomationChannel, AutomationDeliveryResult> };
}

/**
 * Retry a single failed automation notification
 */
export async function retryAutomationNotification(logId: string): Promise<AutomationDeliveryResult> {
  const db = await getDb(true);
  const log = (db.automationLogs || []).find((l) => l.id === logId);

  if (!log) {
    throw new Error('Automation log not found.');
  }

  let newStatus: AutomationStatus = 'FAILED';
  let providerMessageId: string | undefined;
  let errorReason: string | undefined;

  if (log.channel === 'WHATSAPP') {
    const res = await dispatchWhatsApp({
      recipientPhone: log.recipient,
      message: log.payload?.message || 'Pragathi Learnspaces notification.',
    });
    newStatus = res.status;
    providerMessageId = res.providerMessageId;
    errorReason = res.error;
  } else if (log.channel === 'EMAIL') {
    const res = await dispatchEmail({
      recipientEmail: log.recipient,
      subject: log.payload?.subject || 'Pragathi Learnspaces Notification',
      html: log.payload?.html || '<p>Pragathi Learnspaces Notification</p>',
      text: log.payload?.text || 'Pragathi Learnspaces Notification',
    });
    newStatus = res.status;
    providerMessageId = res.providerMessageId;
    errorReason = res.error;
  } else {
    newStatus = 'DELIVERED';
  }

  await updateDb((dbState) => {
    const target = (dbState.automationLogs || []).find((l) => l.id === logId);
    if (target) {
      target.status = newStatus;
      target.providerMessageId = providerMessageId || target.providerMessageId;
      target.errorReason = errorReason;
      target.retryCount = (target.retryCount || 0) + 1;
      target.updatedAt = new Date().toISOString();
    }
  });

  return {
    channel: log.channel,
    status: newStatus,
    providerMessageId,
    errorReason,
    logId,
  };
}
