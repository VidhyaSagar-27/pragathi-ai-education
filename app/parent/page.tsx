'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import PageHeaderNav from '@/components/PageHeaderNav';
import {
  Users,
  CalendarCheck,
  CreditCard,
  Award,
  Bell,
  Send,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  LogOut,
  Phone,
} from 'lucide-react';

export default function ParentPortalPage() {
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [msgNotice, setMsgNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    fetch(`/api/parent/overview?_t=${Date.now()}`, { cache: 'no-store' })
      .then((res) => {
        if (res.status === 401 || res.status === 403) {
          router.push('/login?callbackUrl=/parent&role=parent');
          return null;
        }
        return res.json();
      })
      .then((d) => {
        if (d) setData(d);
      })
      .finally(() => setLoading(false));
  }, [router]);

  const handleSendInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    setMsgNotice(null);
    try {
      const res = await fetch('/api/parent/overview', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subject, message }),
      });
      const resJson = await res.json();
      if (!res.ok) throw new Error(resJson.error || 'Could not send message');
      setMsgNotice({ type: 'ok', text: resJson.message });
      setSubject('');
      setMessage('');
    } catch (err: any) {
      setMsgNotice({ type: 'err', text: err.message });
    } finally {
      setSending(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-teal-600" />
      </div>
    );
  }

  const children = data?.children || [];
  const child = children[selectedIdx] || null;

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 pt-16">
      <Navbar />
      <PageHeaderNav
        dashboardHref="/parent"
        dashboardLabel="Parent Portal"
        breadcrumbs={[{ label: 'Parent & Guardian Portal' }]}
      />

      <main className="flex-grow w-full">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
        <div className="rounded-3xl bg-gradient-to-r from-brand-navy via-slate-900 to-indigo-950 text-white p-6 sm:p-10 shadow-elevated flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-teal-500/20 text-teal-300 text-xs font-bold border border-teal-400/30">
              <ShieldCheck className="w-4 h-4" />
              <span>Official Family &amp; Guardian Portal</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black text-white">
              Welcome, {data?.parent?.name || 'Parent / Guardian'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300">
              Monitor your child&apos;s attendance, verified assessment milestones, and program fee ledger cleanly in one place.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold border border-white/20 inline-flex items-center space-x-1.5 shrink-0 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>

        {/* Linked Student Switcher */}
        {children.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-200 p-8 text-center space-y-3">
            <Users className="w-10 h-10 text-slate-400 mx-auto" />
            <h2 className="text-lg font-bold text-slate-900">No Student Profiles Linked Yet</h2>
            <p className="text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
              Please ensure your registered guardian phone number or email matches your child&apos;s admissions record, or contact our office at{' '}
              <a
                href={`tel:${(data?.supportContacts?.phonePrimary || '+919347758057').replace(/\s+/g, '')}`}
                className="font-semibold text-teal-700 hover:underline"
              >
                {data?.supportContacts?.phonePrimary || '+91 9347758057'}
              </a>
              .
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {children.map((c: any, idx: number) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={`px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition cursor-pointer ${
                    selectedIdx === idx
                      ? 'bg-brand-navy text-white border-brand-navy shadow-sm'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-teal-500'
                  }`}
                >
                  {c.name} ({c.rollNumber || 'Enrolled'})
                </button>
              ))}
            </div>

            {child && (
              <div className="grid md:grid-cols-3 gap-6">
                {/* Attendance Card */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500 uppercase">Attendance</span>
                    <CalendarCheck className="w-5 h-5 text-teal-600" />
                  </div>
                  <p className="text-3xl font-black text-slate-900">
                    {child.attendance.percentage !== null ? `${child.attendance.percentage}%` : '—'}
                  </p>
                  <p className="text-xs text-slate-500">
                    Present: <strong>{child.attendance.presentCount}</strong> / {child.attendance.totalClasses} classes
                  </p>
                </div>

                {/* Fee Balance Card */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500 uppercase">Fee Ledger</span>
                    <CreditCard className="w-5 h-5 text-indigo-600" />
                  </div>
                  <p className="text-3xl font-black text-emerald-700">
                    ₹{child.fees.amountPaid.toLocaleString('en-IN')} Paid
                  </p>
                  <p className="text-xs text-slate-500">
                    Pending: <strong>₹{child.fees.amountPending.toLocaleString('en-IN')}</strong> • Status:{' '}
                    <span className="font-bold text-slate-800">{child.fees.status}</span>
                  </p>
                </div>

                {/* Academics Card */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-500 uppercase">Assessments</span>
                    <Award className="w-5 h-5 text-amber-500" />
                  </div>
                  <p className="text-3xl font-black text-slate-900">
                    {child.academics.averageScore !== null ? `${child.academics.averageScore}%` : '—'}
                  </p>
                  <p className="text-xs text-slate-500">
                    Quizzes Taken: <strong>{child.academics.quizzesTaken}</strong> • Certificates:{' '}
                    <strong>{child.academics.certificatesCount}</strong>
                  </p>
                </div>
              </div>
            )}

            {/* Payment Receipts Table for Selected Child */}
            {child?.fees?.payments?.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-4">
                <h2 className="text-base font-bold text-slate-900">Verified Payment Receipts ({child.fees.payments.length})</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-slate-500">
                        <th className="py-2 pr-4">Receipt No.</th>
                        <th className="py-2 pr-4">Date</th>
                        <th className="py-2 pr-4">Method</th>
                        <th className="py-2 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {child.fees.payments.map((p: any) => (
                        <tr key={p.id} className="border-b border-slate-100">
                          <td className="py-2.5 pr-4 font-mono font-bold text-slate-800">{p.receiptNumber}</td>
                          <td className="py-2.5 pr-4 text-slate-600">{p.paymentDate}</td>
                          <td className="py-2.5 pr-4 text-slate-600">{p.paymentMethod}</td>
                          <td className="py-2.5 text-right font-bold text-emerald-700">₹{Number(p.amount).toLocaleString('en-IN')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}

        {/* Guardian Desk + Announcements Grid */}
        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
            <h2 className="text-base font-bold text-slate-900 flex items-center space-x-2">
              <Bell className="w-4 h-4 text-teal-600" />
              <span>Latest Program Announcements</span>
            </h2>
            {(data?.announcements || []).length === 0 ? (
              <p className="text-xs text-slate-500">No new announcements right now.</p>
            ) : (
              <div className="space-y-3">
                {data.announcements.map((a: any) => (
                  <div key={a.id} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                    <p className="font-bold text-slate-900">{a.title}</p>
                    <p className="text-slate-600 mt-1">{a.message}</p>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-3 border-t border-slate-100 text-xs text-slate-600 flex items-center space-x-2">
              <Phone className="w-4 h-4 text-teal-600" />
              <span>
                Guardian Helpline: {data?.supportContacts?.phonePrimary} / {data?.supportContacts?.phoneSecondary}
              </span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xs">
            <h2 className="text-base font-bold text-slate-900">Contact Pragathi Guardian Desk</h2>
            {msgNotice && (
              <div
                className={`p-3 rounded-xl border text-xs flex items-center space-x-2 ${
                  msgNotice.type === 'ok'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                {msgNotice.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                <span>{msgNotice.text}</span>
              </div>
            )}
            <form onSubmit={handleSendInquiry} className="space-y-3">
              <input
                type="text"
                required
                placeholder="Subject (e.g. Fee receipt query or attendance review)"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl"
              />
              <textarea
                required
                rows={3}
                placeholder="Message to academic coordinators..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl"
              />
              <button
                type="submit"
                disabled={sending}
                className="px-5 py-2.5 bg-brand-navy hover:bg-slate-900 text-white rounded-xl text-xs font-bold inline-flex items-center space-x-2 cursor-pointer disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>{sending ? 'Sending...' : 'Send Priority Inquiry'}</span>
              </button>
            </form>
          </div>
        </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
