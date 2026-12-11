import { NextRequest, NextResponse } from 'next/server';
import { getDb, updateDb, noCacheHeaders, recordSecurityAuditLog } from '@/lib/db';
import { requireAuth } from '@/lib/auth/session';
import {
  sanitizeAdminSettings,
  isMaskedPlaceholder,
  sanitizeExternalOrRelativeUrl,
} from '@/lib/security/sanitize';

export const dynamic = 'force-dynamic';

function pickSecret(incoming: unknown, existing?: string): string {
  if (typeof incoming !== 'string') return existing || '';
  if (isMaskedPlaceholder(incoming)) return existing || '';
  return incoming.trim();
}

export async function GET(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN'], { skipCsrf: true });
  if (!auth.ok) return auth.response;

  const db = await getDb(true);
  return NextResponse.json(
    { settings: sanitizeAdminSettings(db.settings) },
    { headers: noCacheHeaders }
  );
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAuth(req, ['ADMIN']);
  if (!auth.ok) return auth.response;

  try {
    const body = await req.json();
    let updatedSettings: any = null;

    await updateDb((dbState) => {
      const existing = dbState.settings || ({} as any);
      const { whatsappConfig, emailConfig, gmailConfig, ...topLevel } = body || {};

      // Whitelist allowed top-level non-secret display/CMS fields cleanly
      const allowedTopLevel = [
        'websiteName',
        'legalName',
        'brandName',
        'programName',
        'tagline',
        'cin',
        'incorporationDate',
        'companyType',
        'registeredOffice',
        'logoUrl',
        'heroHeading',
        'heroTagline',
        'heroDescription',
        'phonePrimary',
        'phoneSecondary',
        'email',
        'instagramHandle',
        'instagramUrl',
        'aboutOverview',
        'missionStatement',
        'visionStatement',
      ];
      for (const k of allowedTopLevel) {
        if (topLevel[k] !== undefined && typeof topLevel[k] === 'string') {
          (existing as any)[k] =
            k === 'instagramUrl' || k === 'logoUrl'
              ? sanitizeExternalOrRelativeUrl(topLevel[k]) || existing[k]
              : topLevel[k];
        }
      }

      if (typeof topLevel.showHomepageStats === 'boolean') {
        existing.showHomepageStats = topLevel.showHomepageStats;
      }

      if (Array.isArray(topLevel.coreValues)) {
        existing.coreValues = topLevel.coreValues
          .map((v: any) => String(v || '').trim())
          .filter(Boolean)
          .slice(0, 12);
      }

      if (Array.isArray(topLevel.directors)) {
        existing.directors = topLevel.directors
          .filter((d: any) => d && d.name)
          .map((d: any, idx: number) => ({
            id: String(d.id || `dir_${idx + 1}`),
            name: String(d.name || '').trim(),
            role: String(d.role || 'Director').trim(),
            photoUrl: sanitizeExternalOrRelativeUrl(d.photoUrl || '') || '',
            bio: String(d.bio || '').trim(),
          }))
          .slice(0, 10);
      }

      if (Array.isArray(topLevel.companyJourney)) {
        existing.companyJourney = topLevel.companyJourney
          .filter((j: any) => j && j.date && j.title)
          .map((j: any, idx: number) => ({
            id: String(j.id || `journey_${idx + 1}`),
            date: String(j.date || '').trim(),
            title: String(j.title || '').trim(),
            description: String(j.description || '').trim(),
          }))
          .slice(0, 12);
      }

      if (topLevel.automationRules && typeof topLevel.automationRules === 'object') {
        existing.automationRules = {
          ...(existing.automationRules || {}),
          registrationSubmitted: topLevel.automationRules.registrationSubmitted !== false,
          registrationAccepted: topLevel.automationRules.registrationAccepted !== false,
          registrationRejected: topLevel.automationRules.registrationRejected !== false,
          passwordReset: topLevel.automationRules.passwordReset !== false,
          paymentConfirmed: topLevel.automationRules.paymentConfirmed !== false,
          attendanceAlerts: topLevel.automationRules.attendanceAlerts !== false,
          announcements: topLevel.automationRules.announcements !== false,
          contactEnquiries: topLevel.automationRules.contactEnquiries !== false,
          crmFollowups: topLevel.automationRules.crmFollowups !== false,
        };
      }

      if (whatsappConfig && typeof whatsappConfig === 'object') {
        const exWa = existing.whatsappConfig || {};
        existing.whatsappConfig = {
          ...exWa,
          provider: whatsappConfig.provider || exWa.provider || 'META',
          metaPhoneNumberId: whatsappConfig.metaPhoneNumberId ?? exWa.metaPhoneNumberId ?? '',
          metaApiToken: pickSecret(whatsappConfig.metaApiToken, exWa.metaApiToken),
          metaAccessToken: pickSecret(whatsappConfig.metaAccessToken, exWa.metaAccessToken),
          twilioAccountSid: pickSecret(whatsappConfig.twilioAccountSid, exWa.twilioAccountSid),
          twilioAuthToken: pickSecret(whatsappConfig.twilioAuthToken, exWa.twilioAuthToken),
          twilioWhatsAppNumber: whatsappConfig.twilioWhatsAppNumber ?? exWa.twilioWhatsAppNumber ?? '',
          twilioFromNumber: whatsappConfig.twilioFromNumber ?? exWa.twilioFromNumber ?? '',
          ultramsgInstanceId: whatsappConfig.ultramsgInstanceId ?? exWa.ultramsgInstanceId ?? '',
          ultramsgToken: pickSecret(whatsappConfig.ultramsgToken, exWa.ultramsgToken),
        };
      }

      if (emailConfig && typeof emailConfig === 'object') {
        const exEm = existing.emailConfig || {};
        existing.emailConfig = {
          ...exEm,
          provider: emailConfig.provider || exEm.provider || 'RESEND',
          resendApiKey: pickSecret(emailConfig.resendApiKey, exEm.resendApiKey),
          fromEmail: emailConfig.fromEmail ?? exEm.fromEmail ?? '',
          smtpHost: emailConfig.smtpHost ?? exEm.smtpHost ?? '',
          smtpPort: emailConfig.smtpPort ?? exEm.smtpPort ?? 587,
          smtpUser: emailConfig.smtpUser ?? exEm.smtpUser ?? '',
          smtpPass: pickSecret(emailConfig.smtpPass, exEm.smtpPass),
        };
      }

      if (gmailConfig && typeof gmailConfig === 'object') {
        const exGm = existing.gmailConfig || {};
        existing.gmailConfig = {
          ...exGm,
          clientId: gmailConfig.clientId ?? exGm.clientId ?? '',
          clientSecret: pickSecret(gmailConfig.clientSecret, exGm.clientSecret),
          // Preserve existing OAuth tokens unless explicitly disconnected (empty string '')
          refreshToken:
            gmailConfig.refreshToken === ''
              ? ''
              : pickSecret(gmailConfig.refreshToken, exGm.refreshToken),
          accessToken:
            gmailConfig.accessToken === ''
              ? ''
              : pickSecret(gmailConfig.accessToken, exGm.accessToken),
          authorizedEmail: gmailConfig.authorizedEmail ?? exGm.authorizedEmail ?? '',
          connectedAt:
            gmailConfig.refreshToken === '' ? undefined : exGm.connectedAt,
        };
      }

      existing.updatedAt = new Date().toISOString();
      dbState.settings = existing;
      updatedSettings = existing;
    });

    await recordSecurityAuditLog({
      action: 'ADMIN_SETTINGS_UPDATED',
      performedBy: auth.user.name,
      targetId: 'website_settings',
      targetType: 'SETTINGS',
    });

    return NextResponse.json(
      { success: true, settings: sanitizeAdminSettings(updatedSettings) },
      { headers: noCacheHeaders }
    );
  } catch (error) {
    console.error('Settings update error:', error);
    return NextResponse.json({ error: 'Failed to update settings' }, { status: 500 });
  }
}
