import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Layers,
  Mail,
  MessageSquare,
  Phone,
  Sparkles,
  Users,
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import PageHeaderNav from '@/components/PageHeaderNav';
import ServiceEnquiryForm from '@/components/ServiceEnquiryForm';
import { getDb, getFallbackPublicData } from '@/lib/db';
import { DatabaseSchema } from '@/lib/db/types';
import {
  COMPANY_IDENTITY,
  getDivisionBySlug,
  getServiceBySlugs,
  getWhatsAppServiceHref,
  resolveCompanySettings,
  resolveCorporateCatalog,
} from '@/lib/company/identity';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

interface ServicePageProps {
  params: { division: string; service: string };
}

export async function generateMetadata({ params }: ServicePageProps): Promise<Metadata> {
  let dbCatalog = null;
  try {
    const db = await getDb();
    dbCatalog = db.serviceCatalog || null;
  } catch {
    dbCatalog = null;
  }
  const division = getDivisionBySlug(params.division);
  const service = getServiceBySlugs(params.division, params.service, dbCatalog);

  if (!division || !service) {
    return {
      title: `Service Not Found | ${COMPANY_IDENTITY.brandName}`,
    };
  }

  return {
    title: `${service.title} | ${division.name} | ${COMPANY_IDENTITY.brandName}`,
    description: `${service.summary} Focus areas: ${(service.focusAreas || []).join(', ')}. ${COMPANY_IDENTITY.legalName}.`,
    alternates: {
      canonical: `https://pragathi-learnspaces.vercel.app/services/${division.slug}/${service.slug || service.id}`,
    },
  };
}

export default async function ServiceDetailPage({ params }: ServicePageProps) {
  let dbData: Partial<DatabaseSchema> = getFallbackPublicData();
  try {
    dbData = await getDb();
  } catch {
    // Fallback cleanly to seed snapshot
  }

  const settings = resolveCompanySettings(dbData.settings);
  const division = getDivisionBySlug(params.division, settings.corporateDivisions);
  if (!division || division.isPublished === false || division.archived) {
    notFound();
  }

  const service = getServiceBySlugs(params.division, params.service, dbData.serviceCatalog);
  if (!service) {
    notFound();
  }

  const relatedServices = resolveCorporateCatalog(dbData.serviceCatalog)
    .filter(
      (s) =>
        s.divisionId === division.id &&
        s.id !== service.id &&
        s.isPublished !== false &&
        !s.archived
    )
    .slice(0, 4);

  const whatsappHref = getWhatsAppServiceHref(service.title, settings.phonePrimary);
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
              { label: division.name, href: `/services/${division.slug}` },
              { label: service.title },
            ]}
            backHref={`/services/${division.slug}`}
            backLabel={`Back to ${division.name}`}
          />

          {/* 1. Service Name & Professional Introduction */}
          <header className="rounded-2xl bg-[#0a2540] text-white p-7 sm:p-10 border border-slate-800">
            <span className="inline-block text-xs font-medium uppercase tracking-widest text-teal-300">
              {division.name}
            </span>
            <h1 className="text-2xl sm:text-4xl font-semibold mt-2 tracking-tight">
              {service.title}
            </h1>
            <p className="mt-3 text-slate-300 max-w-3xl text-sm sm:text-base leading-relaxed">
              {service.summary}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href="#service-enquiry-form"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-sm font-medium transition-colors"
              >
                {service.ctaLabel || 'Express Your Interest'} <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-transparent hover:bg-white/10 text-white text-sm font-medium border border-white/25 transition-colors"
              >
                <MessageSquare className="w-4 h-4" /> Discuss via WhatsApp
              </a>
            </div>
          </header>

          {/* Main Details + Sidebar */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
            <div className="lg:col-span-2 space-y-8">
              {/* 2. Explanation of What the Service Involves */}
              <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
                <div className="flex items-center gap-2.5 text-[#0a2540] mb-3">
                  <Layers className="w-5 h-5 text-teal-700" />
                  <h2 className="text-xl font-bold">What This Service Involves</h2>
                </div>
                <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                  {service.whatItInvolves || service.summary}
                </p>
              </section>

              {/* 3. Focus Areas & Applications */}
              {Array.isArray(service.focusAreas) && service.focusAreas.length > 0 && (
                <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
                  <div className="flex items-center gap-2.5 text-[#0a2540] mb-4">
                    <Sparkles className="w-5 h-5 text-teal-700" />
                    <h2 className="text-xl font-bold">Focus Areas &amp; Applications</h2>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {service.focusAreas.map((area) => (
                      <div
                        key={area}
                        className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3 text-sm font-medium text-slate-800"
                      >
                        <CheckCircle2 className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                        <span>{area}</span>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* 4. Intended Audience & 5. Potential Benefits */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex items-center gap-2 text-[#0a2540] mb-3">
                    <Users className="w-5 h-5 text-teal-700" />
                    <h2 className="text-lg font-bold">Intended Audience</h2>
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed">{service.audience}</p>
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex items-center gap-2 text-[#0a2540] mb-3">
                    <CheckCircle2 className="w-5 h-5 text-teal-700" />
                    <h2 className="text-lg font-bold">Potential Benefits</h2>
                  </div>
                  {Array.isArray(service.benefits) && service.benefits.length > 0 ? (
                    <ul className="space-y-2">
                      {service.benefits.map((b) => (
                        <li key={b} className="flex items-start gap-2 text-sm text-slate-700">
                          <span className="w-1.5 h-1.5 rounded-full bg-teal-600 shrink-0 mt-2" />
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-slate-600">
                      Structured scoping and alignment tailored around the specific requirements shared
                      during discussion.
                    </p>
                  )}
                </section>
              </div>

              {/* 7. Service-Specific Enquiry Form */}
              <section id="service-enquiry-form">
                <ServiceEnquiryForm
                  source="SERVICE_ENQUIRY"
                  divisionId={division.id}
                  divisionName={division.name}
                  serviceSlug={service.slug || service.id}
                  serviceName={service.title}
                  ctaLabel={service.ctaLabel || 'Submit Enquiry'}
                  officialPhone={settings.phonePrimary}
                  officialEmail={settings.email}
                />
              </section>
            </div>

            {/* Sidebar: Official Contact & 6. Related Services */}
            <aside className="space-y-6">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                <div className="flex items-center gap-2 text-[#0a2540]">
                  <Building2 className="w-5 h-5 text-teal-700" />
                  <h3 className="text-base font-semibold">Official Office Contact</h3>
                </div>
                <p className="text-xs font-medium text-slate-600">{settings.legalName}</p>
                <div className="space-y-2.5 text-sm pt-1">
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
                </div>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-medium transition-colors"
                >
                  <MessageSquare className="w-4 h-4" /> WhatsApp About This Service
                </a>
                <div className="text-xs text-slate-500 border-t border-slate-100 pt-3 leading-relaxed">
                  {settings.registeredOffice}
                </div>
              </div>

              {relatedServices.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
                  <h3 className="text-base font-bold text-[#0a2540]">
                    Related in {division.name}
                  </h3>
                  <div className="space-y-2.5">
                    {relatedServices.map((rel) => (
                      <Link
                        key={rel.id}
                        href={`/services/${division.slug}/${rel.slug || rel.id}`}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-teal-50/60 hover:border-teal-300 px-3.5 py-2.5 text-xs font-semibold text-slate-800 transition-colors"
                      >
                        <span>{rel.title}</span>
                        <ArrowRight className="w-3.5 h-3.5 text-teal-700 shrink-0" />
                      </Link>
                    ))}
                  </div>
                  <Link
                    href={`/services/${division.slug}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900 pt-1"
                  >
                    View all in {division.name} <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </aside>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
