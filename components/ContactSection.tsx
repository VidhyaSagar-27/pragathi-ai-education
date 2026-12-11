'use client';

import React from 'react';
import { Building2, Mail, MapPin, MessageSquare, Phone } from 'lucide-react';
import { WebsiteSettings } from '@/lib/db/types';
import { COMPANY_IDENTITY, getWhatsAppServiceHref } from '@/lib/company/identity';
import ServiceEnquiryForm from '@/components/ServiceEnquiryForm';

interface ContactSectionProps {
  settings?: Partial<WebsiteSettings>;
  embedded?: boolean;
}

export default function ContactSection({ settings, embedded = false }: ContactSectionProps) {
  const legalName = settings?.legalName || COMPANY_IDENTITY.legalName;
  const phonePrimary = settings?.phonePrimary || COMPANY_IDENTITY.officialPhone;
  const email = settings?.email || COMPANY_IDENTITY.officialEmail;
  const registeredOffice = settings?.registeredOffice || COMPANY_IDENTITY.registeredOffice;
  const cin = settings?.cin || COMPANY_IDENTITY.cin;
  const showAdditional = settings?.showAdditionalContacts !== false;
  const additionalPhones =
    showAdditional && Array.isArray(settings?.additionalPhones) && settings.additionalPhones.length > 0
      ? settings.additionalPhones
      : showAdditional
      ? [...COMPANY_IDENTITY.additionalPhones]
      : [];

  return (
    <section
      id="contact"
      className={embedded ? '' : 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16'}
    >
      <div className="mb-8 max-w-3xl">
        <span className="text-xs font-medium uppercase tracking-widest text-teal-700">
          Contact &amp; Business Enquiries
        </span>
        <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0a2540] mt-1">
          Let&apos;s Build the Future Together
        </h2>
        <p className="text-sm sm:text-base text-slate-600 mt-2 leading-relaxed">
          Connect with Pragathi Learnspaces to discuss educational initiatives, software
          requirements, digital creative services, innovation projects and collaboration
          opportunities.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        <div className="lg:col-span-2">
          <ServiceEnquiryForm
            source="CONTACT"
            defaultCategory="Education & Training"
            ctaLabel="Send Business Enquiry"
            officialPhone={phonePrimary}
            officialEmail={email}
          />
        </div>

        <aside className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-7 shadow-sm space-y-5">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-teal-700">
              Official Contact Information
            </div>
            <h3 className="text-base font-extrabold text-[#0a2540] mt-1">{legalName}</h3>
            <p className="text-xs font-mono text-slate-500 mt-0.5">CIN: {cin}</p>
          </div>

          <div className="space-y-3.5 text-sm">
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-teal-700 shrink-0 mt-1" />
              <span className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                {registeredOffice}
              </span>
            </div>

            <div className="flex items-start gap-3">
              <Phone className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <a
                  href={`tel:${phonePrimary.replace(/\s+/g, '')}`}
                  className="block font-semibold text-[#0a2540] hover:text-teal-700"
                >
                  Primary Office: {phonePrimary}
                </a>
                {additionalPhones.map((extra) => (
                  <a
                    key={extra}
                    href={`tel:${extra.replace(/\s+/g, '')}`}
                    className="block text-xs text-slate-600 hover:text-teal-700"
                  >
                    Additional Contact: {extra}
                  </a>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Mail className="w-4 h-4 text-teal-700 shrink-0" />
              <a
                href={`mailto:${email}`}
                className="font-semibold text-[#0a2540] hover:text-teal-700 break-all"
              >
                {email}
              </a>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-2.5">
            <a
              href={getWhatsAppServiceHref('Pragathi Learnspaces Enquiry', phonePrimary)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition-colors"
            >
              <MessageSquare className="w-4 h-4" /> Chat on WhatsApp
            </a>
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              <span>All enquiries are recorded in our official CRM for review.</span>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
