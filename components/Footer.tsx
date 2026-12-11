'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Building2, Mail, MapPin, MessageSquare, Phone } from 'lucide-react';
import {
  COMPANY_IDENTITY,
  DEFAULT_DIVISIONS,
  getWhatsAppServiceHref,
} from '@/lib/company/identity';
import { WebsiteSettings } from '@/lib/db/types';

interface FooterProps {
  settings?: Partial<WebsiteSettings>;
}

export default function Footer({ settings }: FooterProps) {
  const [live, setLive] = useState<Partial<WebsiteSettings>>(settings || {});

  useEffect(() => {
    if (settings) {
      setLive(settings);
      return;
    }
    let active = true;
    fetch('/api/public/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.settings) setLive(d.settings);
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, [settings]);

  const legalName = live.legalName || COMPANY_IDENTITY.legalName;
  const brandName = live.brandName || COMPANY_IDENTITY.brandName;
  const tagline = live.tagline || COMPANY_IDENTITY.tagline;
  const heroHeading = live.heroHeading || COMPANY_IDENTITY.heroHeading;
  const cin = live.cin || COMPANY_IDENTITY.cin;
  const registeredOffice = live.registeredOffice || COMPANY_IDENTITY.registeredOffice;
  const phonePrimary = live.phonePrimary || COMPANY_IDENTITY.officialPhone;
  const email = live.email || COMPANY_IDENTITY.officialEmail;
  const logoUrl = live.logoUrl || COMPANY_IDENTITY.logoUrl;
  const divisions =
    Array.isArray(live.corporateDivisions) && live.corporateDivisions.length > 0
      ? live.corporateDivisions.filter((d) => d.isPublished !== false && !d.archived)
      : DEFAULT_DIVISIONS;
  const showAdditionalContacts = Boolean(live.showAdditionalContacts);
  const additionalPhones = showAdditionalContacts && Array.isArray(live.additionalPhones)
    ? live.additionalPhones
    : [];

  return (
    <footer className="bg-[#0a2540] text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-10">
          {/* Corporate Identity Column */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-white p-1 flex items-center justify-center shrink-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={logoUrl}
                  alt={`${brandName} Logo`}
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <div className="text-sm font-extrabold text-white tracking-tight">
                  {brandName}
                </div>
                <div className="text-[11px] font-semibold text-teal-300 tracking-wider uppercase">
                  {tagline}
                </div>
              </div>
            </div>

            <p className="text-xs font-semibold text-white">{legalName}</p>
            <p className="text-xs text-slate-300 leading-relaxed">{heroHeading}</p>

            <div className="text-[11px] text-slate-300 space-y-1.5 pt-1 border-t border-slate-700/80">
              <div className="flex items-center gap-1.5 font-mono text-teal-300">
                <Building2 className="w-3.5 h-3.5 shrink-0" />
                <span>CIN: {cin}</span>
              </div>
              <div className="flex items-start gap-1.5 leading-relaxed">
                <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5 text-teal-300" />
                <span>{registeredOffice}</span>
              </div>
            </div>
          </div>

          {/* Four Business Divisions */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white mb-4">
              Service Divisions
            </h3>
            <ul className="space-y-2.5 text-xs">
              <li>
                <Link href="/services" className="hover:text-teal-300 transition-colors font-semibold">
                  All Services &amp; Solutions
                </Link>
              </li>
              {divisions.map((div) => (
                <li key={div.id}>
                  <Link
                    href={`/services/${div.slug}`}
                    className="hover:text-teal-300 transition-colors"
                  >
                    {div.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company & Educational Resources */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white mb-4">
              Company &amp; Initiatives
            </h3>
            <ul className="space-y-2.5 text-xs">
              <li>
                <Link href="/about" className="hover:text-teal-300 transition-colors">
                  About Us &amp; Leadership
                </Link>
              </li>
              <li>
                <Link href="/curriculum" className="hover:text-teal-300 transition-colors">
                  Pragathi AI Foundation Program
                </Link>
              </li>
              <li>
                <Link href="/courses" className="hover:text-teal-300 transition-colors">
                  Online Courses
                </Link>
              </li>
              <li>
                <Link href="/projects" className="hover:text-teal-300 transition-colors">
                  Student Projects
                </Link>
              </li>
              <li>
                <Link href="/partnerships" className="hover:text-teal-300 transition-colors">
                  Partnerships &amp; Collaboration
                </Link>
              </li>
              <li>
                <Link href="/internships" className="hover:text-teal-300 transition-colors">
                  Internships &amp; Careers
                </Link>
              </li>
              <li>
                <Link href="/verify-certificate" className="hover:text-teal-300 transition-colors font-semibold text-teal-300">
                  Verify Certificate
                </Link>
              </li>
            </ul>
          </div>

          {/* Official Contact & Portals */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-white mb-4">
              Official Contact &amp; Portals
            </h3>
            <ul className="space-y-2.5 text-xs">
              <li>
                <a
                  href={`tel:${phonePrimary.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-2 hover:text-teal-300 transition-colors font-medium"
                >
                  <Phone className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                  <span>Office: {phonePrimary}</span>
                </a>
              </li>
              {additionalPhones.map((extra) => (
                <li key={extra}>
                  <a
                    href={`tel:${extra.replace(/\s+/g, '')}`}
                    className="inline-flex items-center gap-2 hover:text-teal-300 transition-colors"
                  >
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{extra}</span>
                  </a>
                </li>
              ))}
              <li>
                <a
                  href={`mailto:${email}`}
                  className="inline-flex items-center gap-2 hover:text-teal-300 transition-colors break-all"
                >
                  <Mail className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                  <span>{email}</span>
                </a>
              </li>
              <li>
                <a
                  href={getWhatsAppServiceHref('Pragathi Learnspaces Services', phonePrimary)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-teal-300 hover:text-white transition-colors font-semibold"
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                  <span>WhatsApp Office</span>
                </a>
              </li>
              <li className="pt-2 border-t border-slate-700/70">
                <Link href="/login" className="hover:text-teal-300 transition-colors font-semibold">
                  Student / Faculty / Parent / Learner Portals →
                </Link>
              </li>
              {live.instagramUrl && (
                <li>
                  <a
                    href={live.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-teal-300 transition-colors"
                  >
                    Instagram {live.instagramHandle ? `(${live.instagramHandle})` : ''}
                  </a>
                </li>
              )}
              {live.linkedinUrl && (
                <li>
                  <a
                    href={live.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-teal-300 transition-colors"
                  >
                    LinkedIn
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>

        {(live.privacyNotice || live.termsNotice) && (
          <div className="mt-8 pt-6 border-t border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-6 text-[11px] text-slate-400">
            {live.privacyNotice && (
              <div>
                <div className="font-semibold text-slate-200 mb-1">Privacy Notice</div>
                <p className="leading-relaxed">{live.privacyNotice}</p>
              </div>
            )}
            {live.termsNotice && (
              <div>
                <div className="font-semibold text-slate-200 mb-1">Terms Notice</div>
                <p className="leading-relaxed">{live.termsNotice}</p>
              </div>
            )}
          </div>
        )}

        <div className="mt-8 pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-slate-400">
          <div>
            © {new Date().getFullYear()} {legalName}. All rights reserved.
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/contact" className="hover:text-white transition-colors">
              Contact Office
            </Link>
            <Link href="/verify-certificate" className="hover:text-white transition-colors">
              Certificate Verification
            </Link>
            <Link href="/admin" className="hover:text-white transition-colors">
              Admin Portal
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
