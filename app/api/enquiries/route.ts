import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb, updateDb, recordSecurityAuditLog } from '@/lib/db';
import { CrmLeadRecord } from '@/lib/db/types';
import { checkRateLimit, getClientIp } from '@/lib/security/rateLimit';
import { verifySameOriginRequest } from '@/lib/security/csrf';
import { escapeHtml } from '@/lib/security/sanitize';
import { COMPANY_IDENTITY, getDivisionLabel, resolveCompanySettings } from '@/lib/company/identity';
import { getGoogleCredentials, sendGmailMessage } from '@/lib/email/gmail';
import { isOutboundMessagingDisabled } from '@/lib/security/stagingGuard';
import { triggerAutomationEvent } from '@/lib/automation/engine';

const EnquirySchema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your full name.').max(120),
  mobileNumber: z
    .string()
    .trim()
    .min(8, 'Please enter a valid mobile number.')
    .max(20),
  emailAddress: z.string().trim().email('Please enter a valid email address.').max(160),
  organization: z.string().trim().max(160).optional(),
  source: z
    .enum(['SERVICE_ENQUIRY', 'CAREER_INTEREST', 'PARTNERSHIP', 'CONTACT'])
    .default('SERVICE_ENQUIRY'),
  divisionId: z.string().trim().max(80).optional(),
  divisionName: z.string().trim().max(120).optional(),
  serviceSlug: z.string().trim().max(120).optional(),
  serviceName: z.string().trim().max(160).optional(),
  category: z.string().trim().max(120).optional(),
  preferredContactMethod: z.enum(['PHONE', 'EMAIL', 'WHATSAPP']).default('PHONE'),
  message: z.string().trim().min(5, 'Please briefly share your requirements or message.').max(3000),
  consentGiven: z.literal(true, {
    message: 'Consent to be contacted regarding this enquiry is required.',
  }),
  isMinor: z.boolean().optional().default(false),
  guardianName: z.string().trim().max(120).optional(),
  guardianContact: z.string().trim().max(25).optional(),
  extraDetails: z.record(z.string(), z.string().max(400)).optional(),
});

export async function POST(req: NextRequest) {
  if (!verifySameOriginRequest(req)) {
    return NextResponse.json({ error: 'Cross-site request rejected.' }, { status: 403 });
  }

  const limit = checkRateLimit(`enquiries:ip:${getClientIp(req)}`, {
    maxAttempts: 30,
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
    const parsed = EnquirySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid enquiry submission.' },
        { status: 400 }
      );
    }

    const data = parsed.data;

    if (data.isMinor) {
      if (!data.guardianName || data.guardianName.trim().length < 2) {
        return NextResponse.json(
          { error: 'Parent or guardian name is required for enquiries involving minors.' },
          { status: 400 }
        );
      }
      if (!data.guardianContact || data.guardianContact.trim().length < 8) {
        return NextResponse.json(
          { error: 'Parent or guardian contact number is required for enquiries involving minors.' },
          { status: 400 }
        );
      }
    }

    const nowIso = new Date().toISOString();
    const resolvedDivisionName =
      data.divisionName || (data.divisionId ? getDivisionLabel(data.divisionId) : undefined);

    const subjectLine = data.serviceName
      ? `${data.serviceName} (${resolvedDivisionName || 'Service Enquiry'})`
      : data.source === 'CAREER_INTEREST'
      ? 'Internships & Careers — General Interest Registration'
      : data.source === 'PARTNERSHIP'
      ? 'Institutional Partnership & Collaboration Enquiry'
      : data.category || 'Corporate Business Enquiry';

    const cleanExtra: Record<string, string> = {};
    if (data.extraDetails) {
      for (const [k, v] of Object.entries(data.extraDetails)) {
        const cleanVal = String(v || '').trim();
        if (cleanVal) {
          cleanExtra[k.slice(0, 60)] = cleanVal.slice(0, 400);
        }
      }
    }

    const newLead: CrmLeadRecord = {
      id: `enq_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      source: data.source,
      divisionId: data.divisionId || undefined,
      divisionName: resolvedDivisionName || undefined,
      serviceSlug: data.serviceSlug || undefined,
      serviceName: data.serviceName || undefined,
      category: data.category || resolvedDivisionName || subjectLine,
      preferredContactMethod: data.preferredContactMethod,
      consentGiven: true,
      isMinor: Boolean(data.isMinor),
      guardianName: data.isMinor && data.guardianName ? data.guardianName.trim() : undefined,
      guardianContact: data.isMinor && data.guardianContact ? data.guardianContact.trim() : undefined,
      extraDetails: Object.keys(cleanExtra).length > 0 ? cleanExtra : undefined,
      name: data.fullName,
      organization: data.organization || undefined,
      email: data.emailAddress.toLowerCase(),
      phone: data.mobileNumber,
      subject: subjectLine,
      notes: data.message,
      stage: 'NEW',
      priority: data.source === 'PARTNERSHIP' ? 'HIGH' : 'MEDIUM',
      history: [
        {
          id: `hist_${Date.now()}`,
          timestamp: nowIso,
          action: 'ENQUIRY_RECEIVED',
          actor: 'Public Visitor',
          note: `Submitted via ${data.source.replace(/_/g, ' ')}${data.serviceName ? ` — ${data.serviceName}` : ''}`,
        },
      ],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    await updateDb((db) => {
      if (!db.crmLeads) db.crmLeads = [];
      db.crmLeads.unshift(newLead);
    });

    await recordSecurityAuditLog({
      action: 'PUBLIC_ENQUIRY_SUBMITTED',
      performedBy: 'Public Visitor',
      targetId: newLead.id,
      targetType: 'CRM',
      details: {
        source: newLead.source,
        divisionId: newLead.divisionId,
        serviceSlug: newLead.serviceSlug,
      },
    });

    // Notify Administrators inside dashboard (honest delivery; never claim email delivery if OAuth not connected)
    const dbSnapshot = await getDb().catch(() => null);
    const settings = resolveCompanySettings(dbSnapshot?.settings);
    const gmailCreds = await getGoogleCredentials().catch(() => null);
    const emailReady = Boolean(
      gmailCreds?.clientId &&
        gmailCreds?.clientSecret &&
        gmailCreds?.refreshToken &&
        !isOutboundMessagingDisabled()
    );

    await triggerAutomationEvent({
      event: 'CUSTOM_MESSAGE',
      studentId: newLead.id,
      studentName: `${newLead.name} (${subjectLine})`,
      performedBy: 'Website Enquiry Form',
      channels: ['IN_APP'],
      metadata: {
        subject: `New ${subjectLine}`,
        customMessage: `Enquiry received from ${newLead.name} (${newLead.email || newLead.phone}).`,
      },
    }).catch(() => null);

    let emailAcknowledgementSent = false;
    if (emailReady) {
      const safeName = escapeHtml(newLead.name);
      const safeSubject = escapeHtml(subjectLine);
      const ackRes = await sendGmailMessage({
        to: newLead.email!,
        subject: `Acknowledgement: ${subjectLine} — ${COMPANY_IDENTITY.brandName}`,
        text: `Dear ${newLead.name},\n\nThank you for your interest in Pragathi Learnspaces. We have received your enquiry regarding ${subjectLine}. Our team will contact you to discuss your requirements.\n\nRegards,\n${COMPANY_IDENTITY.legalName}\nOffice: ${settings.phonePrimary}\nEmail: ${settings.email}`,
        html: `<div style="font-family:Segoe UI,sans-serif;max-width:600px;margin:auto;border:1px solid #e2e8f0;border-radius:12px;padding:24px;color:#0f172a;">
          <h2 style="color:#0a2540;margin-top:0;">${escapeHtml(COMPANY_IDENTITY.brandName)}</h2>
          <p>Dear ${safeName},</p>
          <p>Thank you for your interest in Pragathi Learnspaces. We have received your enquiry regarding <strong>${safeSubject}</strong>. Our team will contact you to discuss your requirements.</p>
          <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;"/>
          <p style="font-size:12px;color:#475569;margin:0;">${escapeHtml(COMPANY_IDENTITY.legalName)}<br/>Office: ${escapeHtml(settings.phonePrimary)} | Email: ${escapeHtml(settings.email)}<br/>${escapeHtml(settings.registeredOffice)}</p>
        </div>`,
      }).catch(() => ({ success: false }));

      emailAcknowledgementSent = Boolean(ackRes?.success);

      // Notify company office inbox if Gmail OAuth is authorised
      if (settings.email && settings.email.includes('@')) {
        await sendGmailMessage({
          to: settings.email,
          subject: `[New CRM Enquiry] ${subjectLine} — ${newLead.name}`,
          text: `Name: ${newLead.name}\nEmail: ${newLead.email}\nPhone: ${newLead.phone}\nDivision: ${resolvedDivisionName || '-'}\nService: ${newLead.serviceName || '-'}\nPreferred Contact: ${newLead.preferredContactMethod}\nMessage:\n${newLead.notes || ''}`,
          html: `<p><strong>New Corporate Website Enquiry</strong></p><ul><li><strong>Name:</strong> ${safeName}</li><li><strong>Email:</strong> ${escapeHtml(newLead.email || '')}</li><li><strong>Phone:</strong> ${escapeHtml(newLead.phone || '')}</li><li><strong>Topic:</strong> ${safeSubject}</li><li><strong>Preferred Contact:</strong> ${escapeHtml(newLead.preferredContactMethod || 'PHONE')}</li></ul><p><strong>Message:</strong><br/>${escapeHtml(newLead.notes || '')}</p>`,
        }).catch(() => null);
      }
    }

    return NextResponse.json({
      success: true,
      enquiryId: newLead.id,
      emailAcknowledgementSent,
      message:
        'Thank you for your interest in Pragathi Learnspaces. We have received your enquiry. Our team will contact you to discuss your requirements.',
    });
  } catch (error) {
    console.error('Public enquiry submission error:', error);
    return NextResponse.json(
      { error: 'Unable to save your enquiry right now. Please try again or contact our office directly.' },
      { status: 500 }
    );
  }
}
