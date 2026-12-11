import crypto from 'node:crypto';
import { getDb, updateDb } from '@/lib/db';
import { OtpChallengeRecord, OtpPurpose } from '@/lib/db/types';
import { getJwtSecret } from './jwt';
import { escapeHtml } from '@/lib/security/sanitize';
import { isOutboundMessagingDisabled, recordBlockedOutboundMessage } from '@/lib/security/stagingGuard';
import { sendGmailMessage } from '@/lib/email/gmail';

const OTP_TTL_MS = 10 * 60 * 1000; // 10 minutes
const OTP_RESEND_COOLDOWN_MS = 60 * 1000; // 60 seconds
const OTP_SEND_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const MAX_OTP_SENDS_PER_WINDOW = 5;
const MAX_OTP_VERIFY_ATTEMPTS = 5;

function hashOtpCode(code: string, salt: string): string {
  return crypto
    .createHmac('sha256', getJwtSecret())
    .update(`${salt}:${code}`)
    .digest('hex');
}

export function generateCryptographicOtp(): string {
  return String(crypto.randomInt(100000, 1000000));
}

export interface IssueOtpResult {
  challengeId?: string;
  cooldownRemainingSeconds?: number;
  deliveryStatus: 'SENT' | 'FAILED' | 'NOT_CONFIGURED' | 'STAGING_BLOCKED' | 'RATE_LIMITED';
  deliveryError?: string;
}

async function sendOtpEmailDirect(
  toEmail: string,
  recipientName: string,
  code: string,
  purpose: OtpPurpose
): Promise<{ status: 'SENT' | 'FAILED' | 'NOT_CONFIGURED' | 'STAGING_BLOCKED'; error?: string }> {
  const purposeLabel =
    purpose === 'PASSWORD_RESET'
      ? 'Password Reset'
      : purpose === 'ADMIN_MFA'
      ? 'Administrator MFA Verification'
      : purpose === 'ACCOUNT_ACTIVATION'
      ? 'Account Activation'
      : 'Email Verification';

  const safeName = escapeHtml(recipientName || 'User');
  const subject = `Pragathi Learnspaces — ${purposeLabel} Verification Code`;
  const text = `Hello ${recipientName || 'User'},\n\nYour Pragathi Learnspaces ${purposeLabel} verification code is: ${code}\n\nThis code expires in 10 minutes and can only be used once. Do not share this code with anyone.\n\nPRAGATHI LEARNSPACES PRIVATE LIMITED`;
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background: #ffffff;">
      <h2 style="color: #0F1E36; margin-top: 0;">${escapeHtml(purposeLabel)} Verification Code</h2>
      <p>Hello <strong>${safeName}</strong>,</p>
      <p>Use the one-time security code below to complete your ${escapeHtml(purposeLabel.toLowerCase())}:</p>
      <div style="margin: 20px 0; padding: 18px; background: #f0fdfa; border: 1px solid #99f6e4; border-radius: 12px; text-align: center;">
        <span style="font-family: monospace; font-size: 30px; font-weight: 800; letter-spacing: 6px; color: #0f766e;">${escapeHtml(code)}</span>
      </div>
      <p style="font-size: 13px; color: #475569;">This code expires in <strong>10 minutes</strong> and is single-use. Never share this code with anyone.</p>
      <p style="font-size: 12px; color: #64748b; margin-top: 24px;">PRAGATHI LEARNSPACES PRIVATE LIMITED</p>
    </div>
  `;

  if (isOutboundMessagingDisabled()) {
    recordBlockedOutboundMessage({
      channel: 'OTP',
      recipient: toEmail,
      subject,
      body: text,
    });
    return { status: 'STAGING_BLOCKED' };
  }

  const db = await getDb().catch(() => null);
  const gmailCfg = db?.settings?.gmailConfig;
  const hasGmail = Boolean(
    (process.env.GMAIL_REFRESH_TOKEN || gmailCfg?.refreshToken) &&
      (process.env.GOOGLE_CLIENT_ID || gmailCfg?.clientId) &&
      (process.env.GOOGLE_CLIENT_SECRET || gmailCfg?.clientSecret)
  );

  if (hasGmail) {
    const res = await sendGmailMessage({ to: toEmail, subject, html, text });
    if (res.success) {
      return { status: 'SENT' };
    }
    return { status: 'FAILED', error: res.error || 'Gmail delivery failed' };
  }

  const resendKey = process.env.RESEND_API_KEY || db?.settings?.emailConfig?.resendApiKey;
  if (resendKey) {
    try {
      const from =
        process.env.NOTIFICATION_FROM_EMAIL ||
        db?.settings?.emailConfig?.fromEmail ||
        'Pragathi Learnspaces <pragathilearnspaces@gmail.com>';
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from, to: [toEmail], subject, html, text }),
      });
      if (res.ok) return { status: 'SENT' };
      const data = await res.json().catch(() => ({}));
      return { status: 'FAILED', error: data.message || `Resend HTTP ${res.status}` };
    } catch (err: any) {
      return { status: 'FAILED', error: err.message || 'Resend request error' };
    }
  }

  return { status: 'NOT_CONFIGURED', error: 'No email provider configured.' };
}

/**
 * Issues a cryptographically random, hashed, single-use, time-limited Email OTP.
 */
export async function issueEmailOtp(params: {
  userId?: string;
  identifier: string;
  email: string;
  recipientName: string;
  purpose: OtpPurpose;
}): Promise<IssueOtpResult> {
  const now = Date.now();
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanIdentifier = params.identifier.trim().toLowerCase();

  const currentDb = await getDb(true);
  const existingChallenges = (currentDb.otpChallenges || []).filter((c) => c.expiresAt > now - 3600_000);
  const previousForKey = existingChallenges.find(
    (c) => c.email === cleanEmail && c.purpose === params.purpose && !c.used
  );

  if (previousForKey) {
    const elapsedSinceLastSend = now - previousForKey.lastSentAt;
    if (elapsedSinceLastSend < OTP_RESEND_COOLDOWN_MS) {
      return {
        deliveryStatus: 'RATE_LIMITED',
        cooldownRemainingSeconds: Math.ceil((OTP_RESEND_COOLDOWN_MS - elapsedSinceLastSend) / 1000),
      };
    }
    const inSameWindow = now - previousForKey.sendCountWindowStart < OTP_SEND_WINDOW_MS;
    if (inSameWindow && previousForKey.sendCountInWindow >= MAX_OTP_SENDS_PER_WINDOW) {
      return {
        deliveryStatus: 'RATE_LIMITED',
        cooldownRemainingSeconds: Math.ceil(
          (previousForKey.sendCountWindowStart + OTP_SEND_WINDOW_MS - now) / 1000
        ),
      };
    }
  }

  const code = generateCryptographicOtp();
  const salt = crypto.randomBytes(16).toString('hex');
  const codeHash = hashOtpCode(code, salt);
  const challengeId = `otp_${crypto.randomBytes(12).toString('hex')}`;

  const inSameWindow =
    previousForKey && now - previousForKey.sendCountWindowStart < OTP_SEND_WINDOW_MS;

  const newRecord: OtpChallengeRecord = {
    id: challengeId,
    userId: params.userId,
    identifier: cleanIdentifier,
    email: cleanEmail,
    purpose: params.purpose,
    codeHash,
    salt,
    expiresAt: now + OTP_TTL_MS,
    attempts: 0,
    maxAttempts: MAX_OTP_VERIFY_ATTEMPTS,
    used: false,
    createdAt: now,
    lastSentAt: now,
    sendCountWindowStart: inSameWindow && previousForKey ? previousForKey.sendCountWindowStart : now,
    sendCountInWindow: inSameWindow && previousForKey ? previousForKey.sendCountInWindow + 1 : 1,
  };

  // Deliver email FIRST before reporting status honestly
  const delivery = await sendOtpEmailDirect(cleanEmail, params.recipientName, code, params.purpose);

  // Persist challenge only if delivered or intentionally simulated in staging/test
  if (delivery.status === 'SENT' || delivery.status === 'STAGING_BLOCKED') {
    await updateDb((db) => {
      const pruned = (db.otpChallenges || []).filter(
        (c) => c.expiresAt > now - 3600_000 && !(c.email === cleanEmail && c.purpose === params.purpose)
      );
      pruned.unshift(newRecord);
      db.otpChallenges = pruned.slice(0, 300);
    });
    return {
      challengeId,
      deliveryStatus: delivery.status,
    };
  }

  return {
    deliveryStatus: delivery.status,
    deliveryError: delivery.error,
  };
}

export interface VerifyOtpResult {
  valid: boolean;
  reason?: string;
  userId?: string;
  email?: string;
}

/**
 * Atomically verifies a single-use Email OTP with attempt limits and constant-time comparison.
 */
export async function verifyEmailOtp(params: {
  email: string;
  code: string;
  purpose: OtpPurpose;
}): Promise<VerifyOtpResult> {
  const cleanEmail = params.email.trim().toLowerCase();
  const cleanCode = String(params.code || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanCode)) {
    return { valid: false, reason: 'Invalid verification code format.' };
  }

  let outcome: VerifyOtpResult = { valid: false, reason: 'Invalid or expired verification code.' };
  const now = Date.now();

  await updateDb((db) => {
    const list = db.otpChallenges || [];
    const target = list.find(
      (c) => c.email === cleanEmail && c.purpose === params.purpose && !c.used
    );

    if (!target) {
      outcome = { valid: false, reason: 'Invalid or expired verification code.' };
      return;
    }

    if (target.expiresAt <= now) {
      target.used = true;
      outcome = { valid: false, reason: 'Verification code has expired. Please request a new code.' };
      return;
    }

    if (target.attempts >= target.maxAttempts) {
      target.used = true;
      outcome = { valid: false, reason: 'Maximum verification attempts exceeded. Please request a new code.' };
      return;
    }

    const candidateHash = hashOtpCode(cleanCode, target.salt);
    const a = Buffer.from(candidateHash, 'hex');
    const b = Buffer.from(target.codeHash, 'hex');

    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      target.used = true;
      outcome = { valid: true, userId: target.userId, email: target.email };
    } else {
      target.attempts += 1;
      if (target.attempts >= target.maxAttempts) {
        target.used = true;
        outcome = {
          valid: false,
          reason: 'Incorrect code. Maximum verification attempts exceeded; please request a new code.',
        };
      } else {
        outcome = {
          valid: false,
          reason: `Incorrect verification code. ${target.maxAttempts - target.attempts} attempt(s) remaining.`,
        };
      }
    }
  });

  return outcome;
}
