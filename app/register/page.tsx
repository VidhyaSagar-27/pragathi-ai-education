'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import {
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Send,
  UserCheck,
  School,
  Phone,
  Mail,
  MapPin,
  ArrowRight,
  ShieldCheck,
  Award,
  Search,
  Key,
  Copy,
  Check,
  Eye,
  EyeOff,
  Clock,
  MessageSquare,
} from 'lucide-react';

function RegisterContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams?.get('tab') === 'status' ? 'status' : 'register';

  const [activeTab, setActiveTab] = useState<'register' | 'status'>(initialTab);

  // Registration Form State
  const [formData, setFormData] = useState({
    studentName: '',
    classGrade: '',
    section: '',
    schoolName: '',
    parentName: '',
    mobileNumber: '',
    email: '',
    location: '',
  });

  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error' | 'duplicate'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submittedName, setSubmittedName] = useState('');
  const [submittedMobile, setSubmittedMobile] = useState('');
  const [submittedRegistrationId, setSubmittedRegistrationId] = useState('');

  // Status Lookup State
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupResult, setLookupResult] = useState<any | null>(null);
  const [selectedChildIndex, setSelectedChildIndex] = useState(0);
  const [lookupError, setLookupError] = useState('');
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [copiedPassword, setCopiedPassword] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [autoLoggingIn, setAutoLoggingIn] = useState(false);

  useEffect(() => {
    const tab = searchParams?.get('tab');
    const query = searchParams?.get('q') || searchParams?.get('identifier') || searchParams?.get('mobile');
    if (tab === 'status' || query) {
      setActiveTab('status');
      if (query) {
        setLookupQuery(query);
        handleLookup(undefined, query);
      }
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('loading');
    setErrorMessage('');

    try {
      const res = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit student registration.');
      }

      setSubmittedName(formData.studentName);
      setSubmittedMobile(formData.mobileNumber);
      setSuccessMessage(data.message);
      if (data.registrationId) {
        setSubmittedRegistrationId(data.registrationId);
      }

      if (data.isDuplicate) {
        setStatus('duplicate');
      } else {
        setStatus('success');
      }

      setFormData({
        studentName: '',
        classGrade: '',
        section: '',
        schoolName: '',
        parentName: '',
        mobileNumber: '',
        email: '',
        location: '',
      });
    } catch (err: any) {
      setStatus('error');
      setErrorMessage(err.message || 'An error occurred during submission.');
    }
  };

  const handleLookup = async (e?: React.FormEvent, customQuery?: string) => {
    if (e) e.preventDefault();
    const query = (customQuery || lookupQuery).trim();
    if (!query) return;

    setLookupLoading(true);
    setLookupError('');
    setLookupResult(null);
    setSelectedChildIndex(0);

    try {
      const res = await fetch(
        `/api/student/application-status?identifier=${encodeURIComponent(query)}&_t=${Date.now()}`,
        { cache: 'no-store' }
      );
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'No application found for this mobile number or email.');
      }

      setLookupResult(data);
      setSelectedChildIndex(0);
    } catch (err: any) {
      setLookupError(err.message || 'Could not verify application status.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleCopy = (text: string, type: 'email' | 'password') => {
    navigator.clipboard.writeText(text);
    if (type === 'email') {
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2000);
    } else {
      setCopiedPassword(true);
      setTimeout(() => setCopiedPassword(false), 2000);
    }
  };

  const handleInstantAccess = async () => {
    const currentStudent =
      (lookupResult?.familyStudents && lookupResult.familyStudents[selectedChildIndex]) ||
      lookupResult?.student;
    if (!currentStudent) return;
    setAutoLoggingIn(true);
    try {
      const res = await fetch('/api/student/auto-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: currentStudent.mobileNumber || currentStudent.loginEmail,
          password: currentStudent.temporaryPassword,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        window.location.href = data.redirectUrl || '/student';
      } else {
        window.location.href = `/login?email=${encodeURIComponent(currentStudent.loginEmail || '')}&role=STUDENT`;
      }
    } catch {
      window.location.href = `/login?email=${encodeURIComponent(currentStudent.loginEmail || '')}&role=STUDENT`;
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <Navbar />

      <main className="flex-grow max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-14 w-full">
        {/* Navigation Tabs between Enrollment and Status Lookup */}
        <div className="flex rounded-2xl bg-slate-200/80 p-1.5 max-w-xl mx-auto mb-8 shadow-inner border border-slate-300/60">
          <button
            type="button"
            onClick={() => setActiveTab('register')}
            className={`flex-1 flex items-center justify-center space-x-2 py-3 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'register'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles className="w-4 h-4 text-teal-600" />
            <span>New Student Enrollment</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('status')}
            className={`flex-1 flex items-center justify-center space-x-2 py-3 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'status'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Key className="w-4 h-4 text-teal-600" />
            <span>Check Status & Get Password</span>
          </button>
        </div>

        {/* TAB 1: NEW STUDENT ENROLLMENT */}
        {activeTab === 'register' && (
          <>
            {status === 'duplicate' ? (
              <div className="bg-white rounded-3xl p-8 sm:p-12 border-2 border-amber-400 shadow-xl max-w-xl mx-auto text-center space-y-6 animate-in fade-in zoom-in-95 duration-200">
                <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center mx-auto border border-amber-200">
                  <AlertCircle className="w-9 h-9" />
                </div>

                <div>
                  <span className="text-xs font-bold text-amber-700 uppercase tracking-wider block">
                    Active Application Detected
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">
                    Application Already on File!
                  </h2>
                  <p className="text-sm text-slate-600 mt-3 leading-relaxed">
                    An active enrollment record for <strong>{submittedName}</strong> already exists under mobile number <strong>{submittedMobile}</strong>.
                  </p>
                </div>

                <div className="p-4 bg-amber-50/70 rounded-2xl border border-amber-200 text-left text-xs text-amber-900 space-y-2">
                  <p className="font-bold flex items-center space-x-1.5">
                    <ShieldCheck className="w-4 h-4 text-amber-700" />
                    <span>No need to submit duplicate applications:</span>
                  </p>
                  <p className="leading-relaxed">
                    PRAGATHI AI protects your existing submission and keeps your place in the verification queue. You can check approval progress and retrieve your login credentials right now below.
                  </p>
                </div>

                <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('status');
                      setLookupQuery(submittedMobile);
                      handleLookup(undefined, submittedMobile);
                    }}
                    className="px-6 py-3 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl text-xs sm:text-sm transition shadow-xs flex items-center justify-center space-x-2 cursor-pointer"
                  >
                    <Search className="w-4 h-4" />
                    <span>View Application Status & Password</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setStatus('idle')}
                    className="px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs sm:text-sm transition cursor-pointer"
                  >
                    <span>Back to Registration</span>
                  </button>
                </div>
              </div>
            ) : status === 'success' ? (
              <div className="bg-white rounded-3xl p-8 sm:p-12 border-2 border-emerald-400 shadow-xl max-w-xl mx-auto text-center space-y-6 animate-in fade-in zoom-in-95 duration-200">
                <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto border border-emerald-200">
                  <CheckCircle2 className="w-9 h-9" />
                </div>

                <div>
                  <span className="text-xs font-bold text-emerald-700 uppercase tracking-wider block">
                    Application Received
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">
                    Enrollment Submitted!
                  </h2>
                  <p className="text-sm text-slate-600 mt-3 leading-relaxed">
                    Thank you, <strong>{submittedName}</strong>. Your enrollment registration has been submitted to PRAGATHI AI administrators for review.
                  </p>
                </div>

                {submittedRegistrationId && (
                  <div className="p-4 bg-teal-50/90 border-2 border-teal-300 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-teal-800 block">
                        Official Application Registration ID
                      </span>
                      <span className="text-lg font-black font-mono text-teal-950">
                        {submittedRegistrationId}
                      </span>
                      <span className="text-[11px] text-teal-700 block mt-0.5">
                        Keep this Registration ID handy to check your approval status.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(submittedRegistrationId);
                        alert(`Copied Registration ID: ${submittedRegistrationId}`);
                      }}
                      className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs rounded-xl transition flex items-center justify-center space-x-1.5 shadow-xs shrink-0 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy ID</span>
                    </button>
                  </div>
                )}

                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200 text-left text-xs text-slate-600 space-y-2">
                  <p className="font-bold text-slate-800 flex items-center space-x-1.5">
                    <ShieldCheck className="w-4 h-4 text-teal-600" />
                    <span>How to retrieve your login credentials:</span>
                  </p>
                  <ul className="list-disc list-inside space-y-1 text-slate-600 pl-1">
                    <li>Administrators will review and approve your application.</li>
                    <li>
                      Once approved, an <strong>SMS and WhatsApp notification</strong> with your Login Email and Password will be sent to <strong>{submittedMobile}</strong>.
                    </li>
                    <li>
                      You can also click the <strong>&quot;Check Status & Get Password&quot;</strong> tab above at any time to view your credentials instantly.
                    </li>
                  </ul>
                </div>

                <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
                  <button
                    onClick={() => {
                      setActiveTab('status');
                      setLookupQuery(submittedMobile);
                      handleLookup(undefined, submittedMobile);
                    }}
                    className="px-6 py-3 bg-teal-600 hover:bg-teal-700 text-white font-bold rounded-xl text-xs sm:text-sm transition shadow-xs flex items-center justify-center space-x-2 cursor-pointer"
                  >
                    <Search className="w-4 h-4" />
                    <span>Check Application Status & Password</span>
                  </button>

                  <Link
                    href="/curriculum"
                    className="px-5 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs sm:text-sm transition shadow-xs flex items-center justify-center space-x-2"
                  >
                    <span>Explore 7-Module Curriculum</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>

                  <Link
                    href="/"
                    className="px-4 py-3 text-slate-500 hover:text-slate-800 text-xs sm:text-sm font-semibold transition flex items-center justify-center"
                  >
                    <span>Return to Home</span>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden max-w-2xl mx-auto">
                {/* Header */}
                <div className="bg-gradient-to-r from-brand-navy via-slate-900 to-teal-900 text-white p-6 sm:p-8">
                  <div className="flex items-center space-x-2 text-xs font-bold text-teal-400 uppercase tracking-wider mb-1">
                    <Sparkles className="w-4 h-4 text-teal-400" />
                    <span>Official Student Registration</span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                    Enroll in PRAGATHI AI
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
                    Join India&apos;s premier school AI education platform. Fill out the application below to begin your journey through all 7 curriculum modules, hands-on labs, and certification.
                  </p>
                </div>

                {/* Form */}
                <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
                  {status === 'error' && (
                    <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm flex items-start space-x-2.5">
                      <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold">Submission Error</p>
                        <p className="text-rose-700 mt-0.5">{errorMessage}</p>
                      </div>
                    </div>
                  )}

                  {/* Student Name */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Student Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.studentName}
                      onChange={(e) => setFormData({ ...formData, studentName: e.target.value })}
                      placeholder="e.g. Aarav Sharma"
                      className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                    />
                  </div>

                  {/* Class / Grade */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Class / Grade *
                    </label>
                    <select
                      required
                      value={formData.classGrade}
                      onChange={(e) => setFormData({ ...formData, classGrade: e.target.value })}
                      className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500 focus:outline-hidden font-medium"
                    >
                      <option value="">Select Grade</option>
                      <option value="6">Grade 6</option>
                      <option value="7">Grade 7</option>
                      <option value="8">Grade 8</option>
                      <option value="9">Grade 9</option>
                      <option value="10">Grade 10</option>
                      <option value="11">Grade 11</option>
                      <option value="12">Grade 12</option>
                    </select>
                  </div>

                  {/* School Name */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      School Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.schoolName}
                      onChange={(e) => setFormData({ ...formData, schoolName: e.target.value })}
                      placeholder="e.g. Delhi Public School / Narayana High School"
                      className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                    />
                  </div>

                  {/* Parent Name & Phone */}
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Parent / Guardian Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.parentName}
                        onChange={(e) => setFormData({ ...formData, parentName: e.target.value })}
                        placeholder="e.g. Rajesh Sharma"
                        className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Mobile Phone Number (10 Digits) *
                      </label>
                      <input
                        type="tel"
                        required
                        value={formData.mobileNumber}
                        onChange={(e) => setFormData({ ...formData, mobileNumber: e.target.value })}
                        placeholder="e.g. 9876543210"
                        maxLength={10}
                        className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500 focus:outline-hidden font-mono"
                      />
                    </div>
                  </div>

                  {/* Email & Location */}
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Email Address (Optional)
                      </label>
                      <input
                        type="email"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="student@example.com"
                        className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        City / Town / Location *
                      </label>
                      <input
                        type="text"
                        required
                        value={formData.location}
                        onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                        placeholder="e.g. Hyderabad / Bangalore"
                        className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                      />
                    </div>
                  </div>

                  {/* Information Note */}
                  <div className="p-3.5 bg-teal-50/60 rounded-xl border border-teal-200 text-xs text-teal-900 leading-relaxed space-y-1">
                    <p className="font-bold flex items-center space-x-1.5">
                      <ShieldCheck className="w-4 h-4 text-teal-700" />
                      <span>Direct WhatsApp & SMS Notification</span>
                    </p>
                    <p className="text-teal-800">
                      Upon administrative approval, your assigned login email and password will be generated and delivered straight to your registered mobile number via WhatsApp and SMS.
                    </p>
                  </div>

                  {/* Submit Button */}
                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={status === 'loading'}
                      className="w-full py-3.5 px-6 rounded-xl text-white text-sm font-bold bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-700 hover:to-teal-800 transition shadow-md flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      <span>{status === 'loading' ? 'Submitting Application...' : 'Submit Student Application'}</span>
                    </button>
                  </div>

                  {/* Login Link */}
                  <div className="text-center pt-2 flex items-center justify-center space-x-4 text-xs text-slate-500">
                    <button
                      type="button"
                      onClick={() => setActiveTab('status')}
                      className="font-bold text-teal-700 hover:underline cursor-pointer"
                    >
                      Check application status & credentials →
                    </button>
                  </div>
                </form>
              </div>
            )}
          </>
        )}

        {/* TAB 2: CHECK APPLICATION STATUS & CREDENTIALS RETRIEVAL */}
        {activeTab === 'status' && (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden max-w-2xl mx-auto">
            {/* Header */}
            <div className="bg-gradient-to-r from-brand-navy via-slate-900 to-teal-950 text-white p-6 sm:p-8">
              <div className="flex items-center space-x-2 text-xs font-bold text-teal-400 uppercase tracking-wider mb-1">
                <Key className="w-4 h-4 text-teal-400" />
                <span>Self-Service Student Lookup</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                Check Status & Get Password
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
                Registered for PRAGATHI AI? Enter your 10-digit mobile number or email below to check your approval status and retrieve your login credentials immediately.
              </p>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              {/* Lookup Search Input */}
              <form onSubmit={handleLookup} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Registration ID (e.g. REG-2026-0001) or Roll Number
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      required
                      value={lookupQuery}
                      onChange={(e) => setLookupQuery(e.target.value)}
                      placeholder="e.g. REG-2026-0001 or PRG001"
                      className="w-full text-sm pl-4 pr-32 py-3 bg-slate-50 border border-slate-300 rounded-xl font-mono focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-teal-500"
                    />
                    <button
                      type="submit"
                      disabled={lookupLoading || !lookupQuery.trim()}
                      className="absolute right-1.5 top-1.5 bottom-1.5 px-4 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs rounded-lg transition flex items-center space-x-1.5 disabled:opacity-50 cursor-pointer shadow-xs"
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>{lookupLoading ? 'Checking...' : 'Check Status'}</span>
                    </button>
                  </div>
                </div>
              </form>

              {/* Error Message */}
              {lookupError && (
                <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl text-xs sm:text-sm flex items-start space-x-2.5 animate-in fade-in">
                  <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold">Record Not Found</p>
                    <p className="text-rose-700 leading-relaxed">{lookupError}</p>
                  </div>
                </div>
              )}

              {lookupResult && !lookupResult.found && (
                <div className="p-4 bg-amber-50 border border-amber-200 text-amber-900 rounded-2xl text-xs sm:text-sm">
                  {lookupResult.message}
                </div>
              )}

              {lookupResult?.found && lookupResult?.application && (
                <div className="bg-white border-2 border-teal-200 rounded-3xl p-6 sm:p-7 space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                    <div>
                      <span className="text-[11px] font-extrabold uppercase px-2.5 py-0.5 bg-teal-100 text-teal-900 rounded-full tracking-wider">
                        Status: {lookupResult.application.status}
                      </span>
                      <h2 className="text-lg font-bold text-slate-900 mt-1.5">
                        Applicant: {lookupResult.application.applicantLabel} (Grade {lookupResult.application.classGrade})
                      </h2>
                      <p className="text-xs text-slate-500 font-mono mt-0.5">
                        Reference ID: {lookupResult.application.id}
                      </p>
                    </div>
                  </div>

                  {lookupResult.application.accountActivated ? (
                    <div className="space-y-3">
                      <p className="text-xs sm:text-sm text-slate-700">
                        Your application has been approved and your student portal account is active.
                        {lookupResult.application.rollNumberHint ? ` Assigned Roll Number hint: ${lookupResult.application.rollNumberHint}.` : ''}
                      </p>
                      <Link
                        href="/login?role=STUDENT"
                        className="inline-flex items-center space-x-2 px-5 py-3 bg-brand-navy hover:bg-slate-900 text-white rounded-xl text-xs sm:text-sm font-bold transition"
                      >
                        <span>Go to Student Sign In</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  ) : (
                    <p className="text-xs sm:text-sm text-slate-600">
                      {lookupResult.application.status === 'PENDING'
                        ? 'Your registration is currently under administrative review. Please check back later or wait for confirmation.'
                        : 'Please contact admissions on +91 9618611522 or submit a new enrollment application.'}
                    </p>
                  )}
                </div>
              )}

              {/* Quick instructions / Help */}
              <div className="pt-2 border-t border-slate-100 text-center">
                <p className="text-xs text-slate-500">
                  Need help? Contact support at{' '}
                  <a href="mailto:support@pragathiai.com" className="font-semibold text-teal-700 underline">
                    support@pragathiai.com
                  </a>{' '}
                  or call +91 9618611522 / +91 6281738986.
                </p>
              </div>
            </div>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-teal-600"></div>
        </div>
      }
    >
      <RegisterContent />
    </Suspense>
  );
}
