import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Building2 } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import AboutSection from '@/components/AboutSection';
import PageHeaderNav from '@/components/PageHeaderNav';
import { getDb, getFallbackPublicData } from '@/lib/db';
import { DatabaseSchema } from '@/lib/db/types';
import { COMPANY_IDENTITY, resolveCompanySettings } from '@/lib/company/identity';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: `About Us & Leadership | ${COMPANY_IDENTITY.brandName}`,
  description: `Learn about ${COMPANY_IDENTITY.legalName}, our mission, vision, core values, leadership, and corporate journey across education, technology, digital creativity, and research.`,
  alternates: { canonical: 'https://pragathi-learnspaces.vercel.app/about' },
};

export default async function AboutPage() {
  let dbData: Partial<DatabaseSchema> = getFallbackPublicData();
  try {
    dbData = await getDb();
  } catch {
    // Fallback cleanly
  }
  const settings = resolveCompanySettings(dbData.settings);

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <Navbar />

      <main className="flex-grow pt-16">
        <section className="bg-gradient-to-br from-[#0a2540] via-[#0f3459] to-[#0d4f5c] text-white py-12 sm:py-16 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto space-y-6">
            <PageHeaderNav
              variant="dark"
              breadcrumbs={[{ label: 'About Us' }]}
              backHref="/"
              backLabel="Back to Home"
            />
            <div className="max-w-3xl">
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-teal-300 text-xs font-bold uppercase tracking-wider mb-3">
                <Building2 className="w-3.5 h-3.5" />
                <span>{settings.legalName}</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
                About {settings.brandName}
              </h1>
              <p className="mt-4 text-sm sm:text-lg text-slate-200 leading-relaxed">
                {settings.tagline} — {settings.heroHeading}
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/services"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-[#0a2540] text-sm font-bold transition-colors"
                >
                  <span>Explore Our Services</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold border border-white/20 transition-colors"
                >
                  <span>Connect With Us</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        <AboutSection settings={settings} />
      </main>

      <Footer settings={settings} />
    </div>
  );
}
