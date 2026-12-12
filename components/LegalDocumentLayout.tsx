import React from 'react';
import Link from 'next/link';
import { ArrowRight, Calendar, FileText, Scale, ShieldCheck } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import PageHeaderNav from '@/components/PageHeaderNav';
import { COMPANY_IDENTITY } from '@/lib/company/identity';
import { WebsiteSettings } from '@/lib/db/types';

export interface LegalSectionItem {
  id: string;
  number: string;
  title: string;
  content: React.ReactNode;
}

interface LegalDocumentLayoutProps {
  settings: Partial<WebsiteSettings>;
  documentType: 'privacy' | 'terms';
  pageHeading: string;
  subtitle: string;
  effectiveDate: string;
  lastUpdated: string;
  sections: LegalSectionItem[];
}

export default function LegalDocumentLayout({
  settings,
  documentType,
  pageHeading,
  subtitle,
  effectiveDate,
  lastUpdated,
  sections,
}: LegalDocumentLayoutProps) {
  const isPrivacy = documentType === 'privacy';
  const companionHref = isPrivacy ? '/terms-of-service' : '/privacy-policy';
  const companionLabel = isPrivacy ? 'Read Terms of Service' : 'Read Privacy Policy';

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Navbar />

      <main className="flex-grow pt-16">
        <section className="bg-[#0a2540] text-white py-12 sm:py-16 px-4 sm:px-6 lg:px-8 border-b border-slate-800">
          <div className="max-w-6xl mx-auto space-y-6">
            <PageHeaderNav
              variant="dark"
              breadcrumbs={[{ label: pageHeading }]}
              backHref="/"
              backLabel="Back to Home"
            />

            <div className="max-w-3xl space-y-4">
              <div className="inline-flex items-center gap-2 text-teal-300 text-xs font-medium uppercase tracking-widest">
                {isPrivacy ? (
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                ) : (
                  <Scale className="w-4 h-4 shrink-0" />
                )}
                <span>{COMPANY_IDENTITY.legalName}</span>
              </div>

              <h1 className="text-2xl sm:text-4xl font-semibold tracking-tight text-white">
                {pageHeading}
              </h1>

              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">{subtitle}</p>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-1 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-teal-300" />
                  <span>
                    <strong className="text-white font-medium">Effective Date:</strong>{' '}
                    {effectiveDate}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-teal-300" />
                  <span>
                    <strong className="text-white font-medium">Last Updated:</strong>{' '}
                    {lastUpdated}
                  </span>
                </span>
                <span>
                  <strong className="text-white font-medium">CIN:</strong>{' '}
                  {COMPANY_IDENTITY.cin}
                </span>
              </div>

              <div className="pt-2 flex flex-wrap gap-3">
                <Link
                  href={companionHref}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-xs sm:text-sm font-medium transition-colors"
                >
                  <span>{companionLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-transparent hover:bg-white/10 text-white text-xs sm:text-sm font-medium border border-white/25 transition-colors"
                >
                  <span>Contact Office</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Clickable Table of Contents */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-subtle">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                Table of Contents
              </h2>
              <nav aria-label={`${pageHeading} sections`}>
                <ol className="space-y-1.5 text-xs sm:text-sm">
                  {sections.map((section) => (
                    <li key={section.id}>
                      <a
                        href={`#${section.id}`}
                        className="flex items-start gap-2 py-1 px-2 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-teal-50 dark:hover:bg-slate-800 hover:text-teal-800 dark:hover:text-teal-300 transition-colors"
                      >
                        <span className="font-mono text-xs font-semibold text-teal-700 dark:text-teal-400 shrink-0 mt-0.5">
                          {section.number}.
                        </span>
                        <span className="leading-snug">{section.title}</span>
                      </a>
                    </li>
                  ))}
                </ol>
              </nav>
            </aside>

            {/* Main Legal Document Body */}
            <article className="lg:col-span-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 sm:p-10 shadow-subtle space-y-8">
              <div className="pb-6 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
                <div>
                  <p className="font-semibold text-[#0a2540] dark:text-white">
                    {COMPANY_IDENTITY.legalName}
                  </p>
                  <p className="mt-0.5">
                    {COMPANY_IDENTITY.brandName} • {COMPANY_IDENTITY.tagline}
                  </p>
                </div>
                <div className="sm:text-right">
                  <p>Incorporated: {COMPANY_IDENTITY.incorporationDate}</p>
                  <p>CIN: {COMPANY_IDENTITY.cin}</p>
                </div>
              </div>

              {sections.map((section) => (
                <section
                  key={section.id}
                  id={section.id}
                  className="scroll-mt-24 space-y-3 pb-7 border-b border-slate-100 dark:border-slate-800 last:border-b-0 last:pb-0"
                >
                  <h2 className="text-lg sm:text-xl font-semibold text-[#0a2540] dark:text-white flex items-baseline gap-2.5">
                    <span className="text-teal-700 dark:text-teal-400 font-bold">
                      {section.number}.
                    </span>
                    <span>{section.title}</span>
                  </h2>
                  <div className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed space-y-3">
                    {section.content}
                  </div>
                </section>
              ))}
            </article>
          </div>
        </section>
      </main>

      <Footer settings={settings} />
    </div>
  );
}
