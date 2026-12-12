import { User, WebsiteSettings } from '@/lib/db/types';

/**
 * Escapes untrusted text before interpolation into HTML email templates or markup.
 */
export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Allows only safe http(s) URLs or app-relative paths (/...) to prevent javascript: or data: XSS.
 */
export function sanitizeExternalOrRelativeUrl(rawUrl?: string | null): string {
  const val = String(rawUrl || '').trim();
  if (!val) return '';
  if (val.startsWith('/') && !val.startsWith('//')) return val;
  try {
    const parsed = new URL(val);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

/**
 * Masks secret tokens/keys so they are never returned in full to browser clients.
 */
export function maskSecret(secret?: string | null): string {
  if (!secret || typeof secret !== 'string') return '';
  const trimmed = secret.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 6) return '••••••';
  return `••••${trimmed.slice(-4)}`;
}

/**
 * Returns true if the supplied string is a masked placeholder sent back by the settings form.
 */
export function isMaskedPlaceholder(val?: string | null): boolean {
  if (!val || typeof val !== 'string') return false;
  return val.startsWith('••••');
}

/**
 * Sanitizes a User object before sending over any API:
 * - Removes passwordHash
 * - Removes MFA secrets and recovery code hashes
 * - Restricts legacy biometric faceDescriptor fields (never exposed to clients)
 */
export function sanitizeUser(user: User) {
  const { passwordHash, mfa, ...rest } = user;

  let safeStudentDetails = rest.studentDetails;
  if (safeStudentDetails) {
    const { faceDescriptor, ...cleanStudentDetails } = safeStudentDetails as any;
    safeStudentDetails = cleanStudentDetails;
  }

  let safeInstructorDetails = rest.instructorDetails;
  if (safeInstructorDetails) {
    const { faceDescriptor, ...cleanInstructorDetails } = safeInstructorDetails as any;
    safeInstructorDetails = cleanInstructorDetails;
  }

  return {
    ...rest,
    studentDetails: safeStudentDetails,
    instructorDetails: safeInstructorDetails,
    mfaEnabled: Boolean(mfa?.enabled),
    mfaVerifiedAt: mfa?.verifiedAt || null,
  };
}

/**
 * Sanitizes WebsiteSettings for Admin UI by masking all sensitive third-party secrets
 * while preserving boolean configuration indicators.
 */
export function sanitizeAdminSettings(settings: WebsiteSettings) {
  const wa = settings.whatsappConfig;
  const em = settings.emailConfig;
  const gm = settings.gmailConfig;

  const effectiveClientId =
    gm?.clientId || process.env.GOOGLE_CLIENT_ID || process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';
  const effectiveClientSecret = gm?.clientSecret || process.env.GOOGLE_CLIENT_SECRET || '';
  const effectiveRefreshToken = gm?.refreshToken || process.env.GMAIL_REFRESH_TOKEN || '';
  const hasGmailConfig = Boolean(
    gm || effectiveClientId || effectiveClientSecret || effectiveRefreshToken
  );

  return {
    ...settings,
    whatsappConfig: wa
      ? {
          provider: wa.provider,
          metaPhoneNumberId: wa.metaPhoneNumberId || '',
          twilioAccountSid: wa.twilioAccountSid ? maskSecret(wa.twilioAccountSid) : '',
          twilioWhatsAppNumber: wa.twilioWhatsAppNumber || '',
          twilioFromNumber: wa.twilioFromNumber || '',
          ultramsgInstanceId: wa.ultramsgInstanceId || '',
          metaApiToken: maskSecret(wa.metaApiToken),
          metaAccessToken: maskSecret(wa.metaAccessToken),
          twilioAuthToken: maskSecret(wa.twilioAuthToken),
          ultramsgToken: maskSecret(wa.ultramsgToken),
          hasMetaToken: Boolean(wa.metaApiToken || wa.metaAccessToken),
          hasTwilioAuth: Boolean(wa.twilioAuthToken),
          hasUltramsgToken: Boolean(wa.ultramsgToken),
        }
      : undefined,
    emailConfig: em
      ? {
          provider: em.provider,
          fromEmail: em.fromEmail || '',
          smtpHost: em.smtpHost || '',
          smtpPort: em.smtpPort,
          smtpUser: em.smtpUser || '',
          resendApiKey: maskSecret(em.resendApiKey),
          smtpPass: maskSecret(em.smtpPass),
          hasResendKey: Boolean(em.resendApiKey),
          hasSmtpPass: Boolean(em.smtpPass),
        }
      : undefined,
    gmailConfig: hasGmailConfig
      ? {
          authorizedEmail:
            gm?.authorizedEmail ||
            process.env.GMAIL_SENDER_MAIL ||
            process.env.GMAIL_SENDER_EMAIL ||
            '',
          connectedAt: gm?.connectedAt || '',
          clientId: effectiveClientId,
          clientSecret: maskSecret(effectiveClientSecret),
          hasClientSecret: Boolean(effectiveClientSecret),
          hasRefreshToken: Boolean(effectiveRefreshToken),
          connected: Boolean(effectiveRefreshToken),
        }
      : undefined,
  };
}

/**
 * Validates base64 data URL image magic bytes (JPEG, PNG, WebP only) and enforces max decoded size.
 */
export function validateBase64Image(
  dataUrl: string,
  maxBytes = 2 * 1024 * 1024
): { valid: boolean; mimeType?: string; error?: string } {
  const match = dataUrl.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) {
    return {
      valid: false,
      error: 'Invalid image format. Only JPEG, PNG, and WebP images are permitted.',
    };
  }

  const declaredMime = match[1].toLowerCase();
  const base64Body = match[2];
  const buf = Buffer.from(base64Body, 'base64');

  if (buf.length === 0 || buf.length > maxBytes) {
    return {
      valid: false,
      error: `Image size must be between 1 byte and ${Math.round(maxBytes / (1024 * 1024))}MB.`,
    };
  }

  // Verify binary magic headers so spoofed SVG/HTML payloads cannot pass as images
  const isJpeg = buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  const isPng =
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a;
  const isWebp =
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP';

  if (
    ((declaredMime === 'image/jpeg' || declaredMime === 'image/jpg') && !isJpeg) ||
    (declaredMime === 'image/png' && !isPng) ||
    (declaredMime === 'image/webp' && !isWebp)
  ) {
    return {
      valid: false,
      error: 'Uploaded image content does not match its declared file signature.',
    };
  }

  return { valid: true, mimeType: declaredMime === 'image/jpg' ? 'image/jpeg' : declaredMime };
}
