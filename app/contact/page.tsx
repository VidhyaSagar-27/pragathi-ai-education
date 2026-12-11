import React from 'react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import ContactSection from '@/components/ContactSection';
import PageHeaderNav from '@/components/PageHeaderNav';
import { getDb, getFallbackPublicData } from '@/lib/db';
import { COMPANY_IDENTITY } from '@/lib/company/identity';
import { Phone, Mail, MapPin, MessageSquare } from 'lucide-react';

export const dynamic = 'force-dynamic';

export default async function ContactPage() {
  const db = await getDb();
  const settings = db.settings || getFallbackPublicData().settings;
  const phone1 = settings.phonePrimary || COMPANY_IDENTITY.officialPhone;
  const email = settings.email || COMPANY_IDENTITY.officialEmail;
  const officeAddress = settings.registeredOffice || COMPANY_IDENTITY.registeredOffice;

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <Navbar />

      <main className="flex-grow">
        {/* Page Hero */}
        <section className="bg-gradient-to-br from-brand-navy via-slate-900 to-teal-950 text-white py-12 sm:py-16 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
          <div className="max-w-7xl mx-auto relative z-10 space-y-6">
            <PageHeaderNav
              variant="dark"
              breadcrumbs={[{ label: 'Contact & Support' }]}
            />
            <div className="text-center">
              <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-teal-500/10 border border-teal-500/30 text-teal-400 text-xs font-bold uppercase tracking-wider mb-4">
                <MessageSquare className="w-4 h-4" />
                <span>Direct Communication &amp; Support</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white max-w-3xl mx-auto leading-tight">
                Contact Pragathi Learnspaces
              </h1>
              <p className="mt-4 text-base sm:text-lg text-slate-300 max-w-2xl mx-auto leading-relaxed">
                Have questions about admissions, school programs, student credentials, or curriculum details? Contact our office directly.
              </p>
            </div>
          </div>
        </section>

        {/* Quick Contact Cards */}
        <section className="py-10 px-4 sm:px-6 lg:px-8 -mt-8 relative z-20">
          <div className="max-w-6xl mx-auto grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-2">
              <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center font-bold">
                <Phone className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900 text-sm">Office Contact Number</h3>
              <a
                href={`tel:${phone1.replace(/\s+/g, '')}`}
                className="block text-sm font-bold text-teal-700 hover:underline pt-1"
              >
                {phone1}
              </a>
              {settings.phoneSecondary && (
                <a
                  href={`tel:${settings.phoneSecondary.replace(/\s+/g, '')}`}
                  className="block text-xs font-semibold text-slate-700 hover:underline"
                >
                  {settings.phoneSecondary}
                </a>
              )}
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-2">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center font-bold">
                <Mail className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900 text-sm">Official Email</h3>
              <p className="text-xs text-slate-500">Official communication channel</p>
              <a
                href={`mailto:${email}`}
                className="block text-xs font-bold text-indigo-700 hover:underline pt-1 break-all"
              >
                {email}
              </a>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-2">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
                <MessageSquare className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900 text-sm">Office WhatsApp</h3>
              <p className="text-xs text-slate-500">Quick enquiries &amp; admissions help</p>
              <a
                href={`https://wa.me/91${phone1.replace(/\D/g, '').slice(-10)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-xs font-bold text-emerald-700 hover:underline pt-1"
              >
                Chat on WhatsApp →
              </a>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-2">
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-brand-navy flex items-center justify-center font-bold">
                <MapPin className="w-5 h-5" />
              </div>
              <h3 className="font-bold text-slate-900 text-sm">Registered Office</h3>
              <p className="text-[11px] font-semibold text-slate-700 leading-relaxed">
                {officeAddress}
              </p>
              <p className="text-[11px] font-mono text-slate-500">
                CIN: {settings.cin || COMPANY_IDENTITY.cin}
              </p>
            </div>
          </div>
        </section>

        {/* Contact Form Component */}
        <div className="py-4">
          <ContactSection settings={settings} />
        </div>
      </main>

      <Footer settings={settings} />
    </div>
  );
}
