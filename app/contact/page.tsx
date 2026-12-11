import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Mail, MapPin, MessageSquare, Phone } from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import ContactSection from '@/components/ContactSection';
import PageHeaderNav from '@/components/PageHeaderNav';
import { getDb, getFallbackPublicData } from '@/lib/db';
import { DatabaseSchema } from '@/lib/db/types';
import {
  COMPANY_IDENTITY,
  getWhatsAppServiceHref,
  resolveCompanySettings,
} from '@/lib/company/identity';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: `Contact & Business Enquiries | ${COMPANY_IDENTITY.brandName}`,
  description: `Connect with ${COMPANY_IDENTITY.legalName} regarding education and training, software development, digital creative services, research innovation, or partnerships.`,
  alternates: { canonical: 'https://pragathi-learnspaces.vercel.app/contact' },
};

export default async function ContactPage() {
  let dbData: Partial<DatabaseSchema> = getFallbackPublicData();
  try {
    dbData = await getDb();
  } catch {
    // Fallback cleanly
  }
  const settings = resolveCompanySettings(dbData.settings);
  const phonePrimary = settings.phonePrimary;
  const email = settings.email;
  const officeAddress = settings.registeredOffice;

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <Navbar />

      <main className="flex-grow pt-16">
        <section className="bg-gradient-to-br from-[#0a2540] via-[#0f3459] to-[#0d4f5c] text-white py-12 sm:py-16 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto space-y-6">
            <PageHeaderNav
              variant="dark"
              breadcrumbs={[{ label: 'Contact & Business Enquiries' }]}
              backHref="/"
              backLabel="Back to Home"
            />
            <div className="max-w-3xl">
              <span className="inline-block text-xs font-bold uppercase tracking-widest text-teal-300 mb-2">
                {settings.legalName}
              </span>
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
                Contact Pragathi Learnspaces
              </h1>
              <p className="mt-4 text-sm sm:text-lg text-slate-200 leading-relaxed">
                Discuss educational programs, software solutions, digital creative projects,
                research initiatives, or institutional collaboration with our team.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/services"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-500 hover:bg-teal-400 text-[#0a2540] text-sm font-bold transition-colors"
                >
                  <span>Explore Our Services</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        <section className="py-8 px-4 sm:px-6 lg:px-8 -mt-6">
          <div className="max-w-7xl mx-auto grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1.5">
              <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
                <Phone className="w-4 h-4" />
              </div>
              <h2 className="font-bold text-slate-900 text-sm">Office Phone</h2>
              <a
                href={`tel:${phonePrimary.replace(/\s+/g, '')}`}
                className="block text-sm font-bold text-teal-700 hover:underline"
              >
                {phonePrimary}
              </a>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1.5">
              <div className="w-9 h-9 rounded-xl bg-slate-100 text-[#0a2540] flex items-center justify-center">
                <Mail className="w-4 h-4" />
              </div>
              <h2 className="font-bold text-slate-900 text-sm">Official Email</h2>
              <a
                href={`mailto:${email}`}
                className="block text-xs font-bold text-[#0a2540] hover:underline break-all"
              >
                {email}
              </a>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1.5">
              <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
                <MessageSquare className="w-4 h-4" />
              </div>
              <h2 className="font-bold text-slate-900 text-sm">WhatsApp Enquiry</h2>
              <a
                href={getWhatsAppServiceHref('Pragathi Learnspaces Enquiry', phonePrimary)}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-xs font-bold text-teal-700 hover:underline"
              >
                Open WhatsApp →
              </a>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1.5">
              <div className="w-9 h-9 rounded-xl bg-slate-100 text-[#0a2540] flex items-center justify-center">
                <MapPin className="w-4 h-4" />
              </div>
              <h2 className="font-bold text-slate-900 text-sm">Registered Office</h2>
              <p className="text-[11px] text-slate-600 leading-relaxed">{officeAddress}</p>
            </div>
          </div>
        </section>

        <ContactSection settings={settings} />
      </main>

      <Footer settings={settings} />
    </div>
  );
}
