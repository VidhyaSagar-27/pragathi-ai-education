'use client';

import React, { useState, useEffect } from 'react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import PageHeaderNav from '@/components/PageHeaderNav';
import Link from 'next/link';
import {
  Briefcase,
  MapPin,
  Clock,
  CheckCircle2,
  AlertCircle,
  Send,
  Sparkles,
  Award,
} from 'lucide-react';

export default function InternshipsPage() {
  const [internships, setInternships] = useState<any[]>([]);
  const [selectedRole, setSelectedRole] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [form, setForm] = useState({
    applicantName: '',
    email: '',
    phone: '',
    institutionOrRole: '',
    portfolioUrl: '',
    statement: '',
  });

  useEffect(() => {
    fetch(`/api/internships?_t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        const list = d.internships || [];
        setInternships(list);
        if (list.length > 0) setSelectedRole(list[0]);
      })
      .finally(() => setLoading(false));
  }, []);

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRole) return;
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/internships', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          internshipId: selectedRole.id,
          ...form,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not submit application');
      setStatusMsg({
        type: 'ok',
        text: `${data.message} Reference ID: ${data.applicationId}`,
      });
      setForm({
        applicantName: '',
        email: '',
        phone: '',
        institutionOrRole: '',
        portfolioUrl: '',
        statement: '',
      });
    } catch (err: any) {
      setStatusMsg({ type: 'err', text: err.message || 'Submission failed.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <Navbar />

      <main className="flex-grow">
        <section className="bg-gradient-to-br from-brand-navy via-slate-900 to-indigo-950 text-white py-12 sm:py-16 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto space-y-6">
            <PageHeaderNav
              variant="dark"
              breadcrumbs={[{ label: 'Internships & Careers' }]}
            />
            <div className="max-w-4xl mx-auto text-center space-y-4">
              <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-teal-500/15 border border-teal-400/30 text-teal-300 text-xs font-bold uppercase tracking-wider">
                <Briefcase className="w-4 h-4" />
                <span>PRAGATHI LEARNSPACES PRIVATE LIMITED • Careers &amp; Internships</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
                Internships &amp; Career Opportunities
              </h1>
              <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
                Approved internship and academic collaboration openings published by PRAGATHI LEARNSPACES PRIVATE LIMITED appear below when active.
              </p>
            </div>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          {loading ? (
            <div className="flex justify-center py-16">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-teal-600" />
            </div>
          ) : internships.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-8 sm:p-12 text-center max-w-2xl mx-auto space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-indigo-50 text-indigo-700 border border-indigo-100 flex items-center justify-center mx-auto">
                <Briefcase className="w-7 h-7" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                No Open Internship Positions Right Now
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                There are currently no published internship or recruitment openings open for applications. Approved roles will be listed here by our leadership team when intake begins.
              </p>
              <div className="pt-2 flex flex-wrap justify-center gap-3">
                <Link
                  href="/contact"
                  className="px-5 py-2.5 bg-brand-navy hover:bg-slate-900 text-white rounded-xl text-xs font-bold transition"
                >
                  Contact Official Office
                </Link>
                <Link
                  href="/"
                  className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition"
                >
                  Return to Home
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid lg:grid-cols-12 gap-8 items-start">
              {/* Role Cards */}
              <div className="lg:col-span-6 space-y-4">
                <h2 className="text-sm font-black uppercase tracking-wider text-slate-500">
                  Open Tracks ({internships.length})
                </h2>
                {internships.map((item) => {
                  const active = selectedRole?.id === item.id;
                  return (
                    <div
                      key={item.id}
                      onClick={() => setSelectedRole(item)}
                      className={`p-6 rounded-2xl border bg-white transition cursor-pointer space-y-3 ${
                        active ? 'border-teal-600 shadow-card ring-2 ring-teal-500/15' : 'border-slate-200 hover:border-teal-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200">
                          {item.department}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-black ${
                            item.status === 'OPEN'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>

                      <h3 className="text-lg font-bold text-slate-900">{item.title}</h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{item.description}</p>

                      <div className="flex flex-wrap gap-3 text-xs text-slate-500 pt-1">
                        <span className="inline-flex items-center space-x-1">
                          <MapPin className="w-3.5 h-3.5 text-teal-600" />
                          <span>{item.location} ({item.mode})</span>
                        </span>
                        <span className="inline-flex items-center space-x-1">
                          <Clock className="w-3.5 h-3.5 text-indigo-600" />
                          <span>{item.duration}</span>
                        </span>
                        <span className="inline-flex items-center space-x-1">
                          <Award className="w-3.5 h-3.5 text-amber-600" />
                          <span>{item.stipendLabel}</span>
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-2">
                        {(item.skills || []).map((skill: string) => (
                          <span key={skill} className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-[11px] font-semibold">
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Application Form */}
              <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5">
                <div className="border-b border-slate-100 pb-4">
                  <span className="text-xs font-bold text-teal-700 uppercase tracking-wider flex items-center space-x-1.5">
                    <Sparkles className="w-4 h-4" />
                    <span>Direct Career Intake</span>
                  </span>
                  <h2 className="text-xl font-black text-slate-900 mt-1">
                    {selectedRole ? `Apply: ${selectedRole.title}` : 'Select an Open Track'}
                  </h2>
                </div>

                {statusMsg && (
                  <div
                    className={`p-4 rounded-xl border text-xs sm:text-sm flex items-start space-x-2 ${
                      statusMsg.type === 'ok'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-rose-50 border-rose-200 text-rose-800'
                    }`}
                  >
                    {statusMsg.type === 'ok' ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    ) : (
                      <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
                    )}
                    <span>{statusMsg.text}</span>
                  </div>
                )}

                <form onSubmit={handleApply} className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Full Name *</label>
                      <input
                        type="text"
                        required
                        value={form.applicantName}
                        onChange={(e) => setForm({ ...form, applicantName: e.target.value })}
                        placeholder="e.g. Karthik Varma"
                        className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Email Address *</label>
                      <input
                        type="email"
                        required
                        value={form.email}
                        onChange={(e) => setForm({ ...form, email: e.target.value })}
                        placeholder="candidate@example.com"
                        className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Phone Number *</label>
                      <input
                        type="tel"
                        required
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        placeholder="10-digit mobile number"
                        className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500 focus:outline-hidden font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">College / Organization *</label>
                      <input
                        type="text"
                        required
                        value={form.institutionOrRole}
                        onChange={(e) => setForm({ ...form, institutionOrRole: e.target.value })}
                        placeholder="University / Company"
                        className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">GitHub / LinkedIn / Portfolio (Optional)</label>
                    <input
                      type="url"
                      value={form.portfolioUrl}
                      onChange={(e) => setForm({ ...form, portfolioUrl: e.target.value })}
                      placeholder="https://github.com/username"
                      className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Why Pragathi Learnspaces &amp; Key Skills *</label>
                    <textarea
                      required
                      rows={4}
                      value={form.statement}
                      onChange={(e) => setForm({ ...form, statement: e.target.value })}
                      placeholder="Summarize your technical background, teaching/AI experience, and projects built..."
                      className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || !selectedRole || selectedRole.status !== 'OPEN'}
                    className="w-full py-3 px-5 bg-gradient-to-r from-brand-navy to-teal-700 hover:from-slate-900 hover:to-teal-800 text-white rounded-xl text-sm font-bold flex items-center justify-center space-x-2 transition disabled:opacity-50 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>{submitting ? 'Submitting Application...' : 'Submit Career Application'}</span>
                  </button>
                </form>
              </div>
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
