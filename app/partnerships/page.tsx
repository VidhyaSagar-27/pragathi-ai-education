import React from 'react';
import type { Metadata } from 'next';
import { ArrowRight, Building2, Compass, GraduationCap, Handshake, Lightbulb } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import SchoolPartnershipSection from '@/components/SchoolPartnershipSection';
import PageHeaderNav from '@/components/PageHeaderNav';
import { getDb, getFallbackPublicData } from '@/lib/db';
import { DatabaseSchema } from '@/lib/db/types';
import { COMPANY_IDENTITY, resolveCompanySettings } from '@/lib/company/identity';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: `Partnerships & Collaboration | ${COMPANY_IDENTITY.brandName}`,
  description: `Explore institutional partnerships and collaboration opportunities with ${COMPANY_IDENTITY.legalName}.`,
  alternates: { canonical: 'https://pragathi-learnspaces.vercel.app/partnerships' },
};

export default async function PartnershipsPage() {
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
              breadcrumbs={[{ label: 'Partnerships & Collaboration' }]}
              backHref="/"
              backLabel="Back to Home"
            />
            <div className="max-w-3xl">
              <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-teal-300 text-xs font-bold uppercase tracking-wider mb-3">
                <Handshake className="w-3.5 h-3.5" />
                <span>Partnerships &amp; Collaboration</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-tight">
                Growing Through Collaboration
              </h1>
              <p className="mt-4 text-sm sm:text-lg text-slate-200 leading-relaxed">
                We believe meaningful collaboration creates opportunities for shared learning,
                technological development and innovation. Pragathi Learnspaces welcomes discussions
                with schools, colleges, educational institutions, businesses, organisations,
                educators and technology communities interested in exploring mutually beneficial
                opportunities.
              </p>

              <div className="mt-6 flex flex-wrap gap-4">
                <a
                  href="#partnership-form"
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-teal-500 hover:bg-teal-400 text-[#0a2540] font-bold rounded-xl text-sm transition"
                >
                  <span>Connect for Collaboration</span>
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            </div>
          </div>
        </section>

        <section className="py-12 px-4 sm:px-6 lg:px-8 bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
                <GraduationCap className="w-4 h-4" />
              </div>
              <h2 className="font-bold text-[#0a2540] text-sm">Schools &amp; Colleges</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Collaborate on structured technology learning, educator workshops, and practical student project initiatives.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="w-9 h-9 rounded-xl bg-slate-100 text-[#0a2540] flex items-center justify-center">
                <Building2 className="w-4 h-4" />
              </div>
              <h2 className="font-bold text-[#0a2540] text-sm">Businesses &amp; Organisations</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Explore software platforms, operational digital systems, branding, and technical support discussions.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
                <Compass className="w-4 h-4" />
              </div>
              <h2 className="font-bold text-[#0a2540] text-sm">Educators &amp; Mentors</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Discuss digital classroom tools, curriculum design perspectives, and academic facilitation opportunities.
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="w-9 h-9 rounded-xl bg-slate-100 text-[#0a2540] flex items-center justify-center">
                <Lightbulb className="w-4 h-4" />
              </div>
              <h2 className="font-bold text-[#0a2540] text-sm">Technology Communities</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Connect on practical prototypes, applied research explorations, and open knowledge-sharing programs.
              </p>
            </div>
          </div>
        </section>

        <div id="partnership-form" className="py-8">
          <SchoolPartnershipSection />
        </div>
      </main>

      <Footer settings={settings} />
    </div>
  );
}
