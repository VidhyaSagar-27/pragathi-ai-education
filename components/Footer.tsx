'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Phone, Mail, Instagram, ArrowUpRight, ShieldCheck, MapPin, Building2 } from 'lucide-react';
import { COMPANY_IDENTITY } from '@/lib/company/identity';

interface FooterProps {
  settings?: {
    legalName?: string;
    brandName?: string;
    tagline?: string;
    cin?: string;
    incorporationDate?: string;
    registeredOffice?: string;
    phonePrimary?: string;
    phoneSecondary?: string;
    email?: string;
    instagramHandle?: string;
    instagramUrl?: string;
    logoUrl?: string;
  };
}

export default function Footer({ settings }: FooterProps) {
  const [liveSettings, setLiveSettings] = useState<FooterProps['settings']>(settings);

  useEffect(() => {
    if (settings) {
      setLiveSettings(settings);
      return;
    }
    fetch('/api/public/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.settings) setLiveSettings(d.settings);
      })
      .catch(() => {});
  }, [settings]);

  const legalName = liveSettings?.legalName || COMPANY_IDENTITY.legalName;
  const brandName = liveSettings?.brandName || COMPANY_IDENTITY.brandName;
  const tagline = liveSettings?.tagline || COMPANY_IDENTITY.tagline;
  const cin = liveSettings?.cin || COMPANY_IDENTITY.cin;
  const incDate = liveSettings?.incorporationDate || COMPANY_IDENTITY.incorporationDate;
  const officeAddress = liveSettings?.registeredOffice || COMPANY_IDENTITY.registeredOffice;
  const phone1 = liveSettings?.phonePrimary || COMPANY_IDENTITY.officialPhone;
  const phone2 = (liveSettings?.phoneSecondary || '').trim();
  const email = liveSettings?.email || COMPANY_IDENTITY.officialEmail;
  const instaHandle = (liveSettings?.instagramHandle || '').trim();
  const instaUrl = (liveSettings?.instagramUrl || '').trim();
  const logoUrl = liveSettings?.logoUrl || COMPANY_IDENTITY.logoUrl;

  const quickLinks = [
    { label: 'Home', href: '/' },
    { label: 'About Us', href: '/about' },
    { label: '7-Module Curriculum', href: '/curriculum' },
    { label: 'Online Courses', href: '/courses' },
    { label: 'Student Projects', href: '/projects' },
    { label: 'AI Playground', href: '/playground' },
    { label: 'Student Activities', href: '/activities' },
    { label: 'Achievements & Honors', href: '/achievements' },
    { label: 'Media Gallery', href: '/gallery' },
    { label: 'School Partnership', href: '/partnerships' },
    { label: 'Student Registration', href: '/register' },
    { label: 'Verify Certificate', href: '/verify-certificate' },
    { label: 'Portal Login', href: '/login' },
    { label: 'Contact & Support', href: '/contact' },
  ];

  return (
    <footer className="bg-brand-navy text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-14 pb-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          {/* Brand & Registered Corporate Info */}
          <div className="lg:col-span-4 space-y-4">
            <Link
              href="/"
              className="inline-flex items-center justify-center p-2 bg-white rounded-2xl shadow-sm hover:opacity-95 transition"
            >
              <img
                src={logoUrl}
                alt={`${legalName} Official Logo`}
                className="h-[84px] sm:h-[96px] w-auto object-contain"
              />
            </Link>

            <div>
              <h3 className="text-lg font-extrabold text-white tracking-tight">
                {brandName}
              </h3>
              <p className="text-xs font-bold text-teal-300 tracking-wide mt-0.5">
                {tagline}
              </p>
            </div>

            <div className="text-xs text-slate-300/90 space-y-1.5 bg-white/5 border border-white/10 rounded-xl p-3.5">
              <p className="font-bold text-white flex items-center space-x-1.5">
                <Building2 className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                <span>{legalName}</span>
              </p>
              <p className="text-slate-300">
                CIN: <span className="font-mono text-white">{cin}</span>
              </p>
              <p className="text-slate-300">
                Incorporated: <span className="text-white">{incDate}</span> • Private Limited Company
              </p>
            </div>
          </div>

          {/* Quick Links Column */}
          <div className="lg:col-span-3 space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
              Quick Links
            </h4>
            <ul className="grid grid-cols-1 gap-1.5">
              {quickLinks.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="text-xs text-slate-300 hover:text-teal-300 transition-colors inline-flex items-center"
                  >
                    <span>{link.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Official Contact & Registered Office Column */}
          <div className="lg:col-span-3 space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
              Official Contact &amp; Office
            </h4>
            <div className="space-y-3 text-xs sm:text-sm">
              <div className="flex items-start space-x-2.5">
                <Phone className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                    Office Contact Number
                  </span>
                  <a
                    href={`tel:${phone1.replace(/\s+/g, '')}`}
                    className="block font-semibold text-white hover:text-teal-300 transition-colors"
                  >
                    {phone1}
                  </a>
                  {phone2 && (
                    <a
                      href={`tel:${phone2.replace(/\s+/g, '')}`}
                      className="block text-xs text-slate-300 hover:text-white transition-colors mt-0.5"
                    >
                      {phone2}
                    </a>
                  )}
                </div>
              </div>

              <div className="flex items-start space-x-2.5">
                <Mail className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                    Official Email
                  </span>
                  <a
                    href={`mailto:${email}`}
                    className="block text-xs sm:text-sm font-medium text-white hover:text-teal-300 transition-colors break-all"
                  >
                    {email}
                  </a>
                </div>
              </div>

              <div className="flex items-start space-x-2.5">
                <MapPin className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-slate-400 block">
                    Registered Office
                  </span>
                  <p className="text-xs text-slate-300 leading-relaxed">{officeAddress}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Portal & Social Access Column */}
          <div className="lg:col-span-2 space-y-3">
            <h4 className="text-xs font-bold text-white uppercase tracking-wider">
              Portals &amp; Connect
            </h4>

            {instaUrl && instaHandle && (
              <a
                href={instaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-semibold transition-colors"
              >
                <Instagram className="w-4 h-4 text-teal-300" />
                <span>{instaHandle}</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-slate-400" />
              </a>
            )}

            <div className="space-y-2 pt-1">
              <Link
                href="/register?tab=status"
                className="block text-xs text-slate-300 hover:text-teal-300 transition-colors"
              >
                Application Status →
              </Link>
              <Link
                href="/verify-certificate"
                className="block text-xs text-slate-300 hover:text-teal-300 transition-colors"
              >
                Verify Certificate →
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center space-x-1.5 text-xs text-slate-300 hover:text-teal-300 transition-colors pt-1"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-teal-300" />
                <span>Portal Sign In</span>
              </Link>
            </div>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-10 pt-6 border-t border-slate-800 text-center sm:flex sm:justify-between sm:items-center text-xs text-slate-400 gap-4">
          <p>© 2026 {legalName}. All Rights Reserved.</p>
          <p className="mt-2 sm:mt-0 text-teal-300/90 font-medium">
            {brandName} • {tagline}
          </p>
        </div>
      </div>
    </footer>
  );
}
