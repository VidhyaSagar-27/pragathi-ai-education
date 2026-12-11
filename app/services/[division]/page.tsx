import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, CheckCircle2, Mail, MessageSquare, Phone, Users } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import PageHeaderNav from '@/components/PageHeaderNav';
import ServiceEnquiryForm from '@/components/ServiceEnquiryForm';
import { getDb, getFallbackPublicData } from '@/lib/db';
import { DatabaseSchema } from '@/lib/db/types';
import {
  COMPANY_IDENTITY,
  getDivisionBySlug,
  getWhatsAppServiceHref,
  resolveCompanySettings,
  resolveCorporateCatalog,
} from '@/lib/company/identity';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface DivisionPageProps {
  params: { division: string };
}

export async function generateMetadata({ params }: DivisionPageProps): Promise<Metadata> {
  const division = getDivisionBySlug(params.division);
  if (!division) {
    return {
      title: `Business Division Not Found | ${COMPANY_IDENTITY.brandName}`,
    };
  }
  return {
    title: `${division.name} | ${COMPANY_IDENTITY.brandName}`,
    description: `${division.introduction} Explore ${division.name} offerings from ${COMPANY_IDENTITY.legalName}.`,
    alternates: {
      canonical: `https://pragathi-learnspaces.vercel.app/services/${division.slug}`,
    },
  };
}

export default async function DivisionDetailPage({ params }: DivisionPageProps) {
  let dbData: Partial<DatabaseSchema> = getFallbackPublicData();
  try {
    dbData = await getDb();
  } catch {
    // Fallback to public seed defaults if DB snapshot is temporarily unavailable
  }

  const settings = resolveCompanySettings(dbData.settings);
  const division = getDivisionBySlug(params.division, settings.corporateDivisions);
  if (!division || division.isPublished === false || division.archived) {
    notFound();
  }

  const services = resolveCorporateCatalog(dbData.serviceCatalog).filter(
    (s) => s.divisionId === division.id && s.isPublished !== false && !s.archived
  );

  const primaryCta = division.ctaOptions?.[0] || 'Submit Enquiry';
  const whatsappHref = getWhatsAppServiceHref(division.name, settings.phonePrimary);
  const additionalPhones =
    settings.showAdditionalContacts !== false
      ? settings.additionalPhones || COMPANY_IDENTITY.additionalPhones
      : [];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar />
      <main className="flex-1 pt-24 pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <PageHeaderNav
            breadcrumbs={[
              { label: 'Services & Solutions', href: '/services' },
              { label: division.name },
            ]}
            backHref="/services"
            backLabel="Back to All Services"
          />

          {/* Division Hero */}
          <header className="rounded-2xl bg-[#0a2540] text-white p-7 sm:p-10 border border-slate-800">
            <span className="inline-block text-xs font-medium uppercase tracking-widest text-teal-300">
              {division.shortLabel}
            </span>
            <h1 className="text-2xl sm:text-4xl font-semibold mt-2 tracking-tight">
              {division.name}
            </h1>
            <p className="mt-3 text-slate-300 max-w-3xl text-sm sm:text-base leading-relaxed">
              {division.introduction}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href="#division-enquiry"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-sm font-medium transition-colors"
              >
                {primaryCta} <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-transparent hover:bg-white/10 text-white text-sm font-medium border border-white/25 transition-colors"
              >
                <MessageSquare className="w-4 h-4" /> WhatsApp Enquiry
              </a>
            </div>
          </header>

          {/* Individual Service Cards in This Division */}
          <section className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl sm:text-2xl font-bold text-[#0a2540]">
                Services in {division.name}
              </h2>
              <span className="text-xs font-semibold text-slate-600 bg-white border border-slate-200 px-3 py-1 rounded-full">
                {services.length} {services.length === 1 ? 'Service' : 'Services'}
              </span>
            </div>

            {services.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-600">
                No individual services are currently published under {division.name}. Use the
                enquiry form below to discuss your requirements with our team.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {services.map((srv) => (
                  <article
                    key={srv.id}
                    className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm hover:border-teal-300 hover:shadow-md transition-all flex flex-col justify-between"
                  >
                    <div>
                      <h3 className="text-lg font-bold text-[#0a2540]">{srv.title}</h3>
                      <p className="text-sm text-slate-600 mt-2 leading-relaxed">{srv.summary}</p>

                      {Array.isArray(srv.focusAreas) && srv.focusAreas.length > 0 && (
                        <div className="mt-4 space-y-1.5">
                          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Focus Areas
                          </div>
                          <ul className="space-y-1">
                            {srv.focusAreas.slice(0, 4).map((area) => (
                              <li
                                key={area}
                                className="flex items-start gap-2 text-xs text-slate-700"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                                <span>{area}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div className="mt-4 pt-3 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-600">
                        <Users className="w-3.5 h-3.5 text-[#0a2540] shrink-0 mt-0.5" />
                        <span>{srv.audience}</span>
                      </div>
                    </div>

                    <div className="mt-5 pt-3 border-t border-slate-100">
                      <Link
                        href={`/services/${division.slug}/${srv.slug || srv.id}`}
                        className="inline-flex w-full items-center justify-between px-4 py-2.5 rounded-xl bg-slate-50 hover:bg-[#0a2540] text-[#0a2540] hover:text-white text-xs font-bold border border-slate-200 transition-colors"
                      >
                        <span>{srv.ctaLabel || 'View Details & Enquire'}</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Division Enquiry Form + Official Contact */}
          <section
            id="division-enquiry"
            className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start pt-4"
          >
            <div className="lg:col-span-2">
              <ServiceEnquiryForm
                source="SERVICE_ENQUIRY"
                divisionId={division.id}
                divisionName={division.name}
                ctaLabel={primaryCta}
                officialPhone={settings.phonePrimary}
                officialEmail={settings.email}
              />
            </div>

            <aside className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
              <div>
                <h3 className="text-base font-semibold text-[#0a2540]">Official Contact Details</h3>
                <p className="text-xs text-slate-600 mt-1">{settings.legalName}</p>
              </div>
              <div className="space-y-2.5 text-sm">
                <a
                  href={`tel:${settings.phonePrimary.replace(/\s+/g, '')}`}
                  className="flex items-center gap-2.5 text-[#0a2540] hover:text-teal-700 font-semibold"
                >
                  <Phone className="w-4 h-4 text-teal-700 shrink-0" />
                  <span>Primary Office: {settings.phonePrimary}</span>
                </a>
                {additionalPhones.map((extra) => (
                  <a
                    key={extra}
                    href={`tel:${extra.replace(/\s+/g, '')}`}
                    className="flex items-center gap-2.5 text-slate-700 hover:text-teal-700 text-xs font-medium"
                  >
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>Additional Contact: {extra}</span>
                  </a>
                ))}
                <a
                  href={`mailto:${settings.email}`}
                  className="flex items-center gap-2.5 text-slate-800 hover:text-teal-700 font-medium break-all pt-1"
                >
                  <Mail className="w-4 h-4 text-teal-700 shrink-0" />
                  <span>{settings.email}</span>
                </a>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium transition-colors mt-2"
                >
                  <MessageSquare className="w-4 h-4" /> Enquire on WhatsApp
                </a>
              </div>
              <p className="text-xs text-slate-500 border-t border-slate-100 pt-3 leading-relaxed">
                {settings.registeredOffice}
              </p>
            </aside>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
