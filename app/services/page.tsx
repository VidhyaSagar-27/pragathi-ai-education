import React from 'react';
import type { Metadata } from 'next';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import PageHeaderNav from '@/components/PageHeaderNav';
import ServicesDirectoryClient from '@/components/ServicesDirectoryClient';
import { getDb, getFallbackPublicData } from '@/lib/db';
import { DatabaseSchema } from '@/lib/db/types';
import {
  COMPANY_IDENTITY,
  resolveCompanySettings,
  resolveCorporateCatalog,
  resolveCorporateDivisions,
} from '@/lib/company/identity';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: `Services & Solutions | ${COMPANY_IDENTITY.brandName}`,
  description:
    'Explore all four business divisions and 29 service categories of PRAGATHI LEARNSPACES PRIVATE LIMITED across Education & Training, Software & Technology, Digital & Creative Services, and Research & Innovation.',
  alternates: { canonical: 'https://pragathi-learnspaces.vercel.app/services' },
};

export default async function ServicesPage() {
  let dbData: Partial<DatabaseSchema> = getFallbackPublicData();
  try {
    dbData = await getDb();
  } catch {
    // Fallback to public seed defaults if DB snapshot is temporarily unavailable
  }

  const settings = resolveCompanySettings(dbData.settings);
  const divisions = resolveCorporateDivisions(settings.corporateDivisions);
  const services = resolveCorporateCatalog(dbData.serviceCatalog);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar />
      <main className="flex-1 pt-24 pb-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <PageHeaderNav
            breadcrumbs={[{ label: 'Services & Solutions' }]}
            backHref="/"
            backLabel="Back to Home"
          />

          <header className="mt-6 mb-10 rounded-2xl bg-[#0a2540] text-white p-7 sm:p-10 border border-slate-800">
            <span className="inline-block text-xs font-medium uppercase tracking-widest text-teal-300">
              Services &amp; Solutions Directory
            </span>
            <h1 className="text-2xl sm:text-4xl font-semibold mt-2 tracking-tight">
              Our Services &amp; Solutions
            </h1>
            <p className="mt-3 text-slate-300 max-w-3xl text-sm sm:text-base leading-relaxed">
              Explore our four core business divisions connecting structured education, practical
              software development, creative communication, and applied research. Select any
              category to review its focus areas, intended audience, and submit an enquiry.
            </p>
          </header>

          <ServicesDirectoryClient divisions={divisions} services={services} />
        </div>
      </main>
      <Footer />
    </div>
  );
}
