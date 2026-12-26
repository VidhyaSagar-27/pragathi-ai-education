'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import PageHeaderNav from '@/components/PageHeaderNav';
import {
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Send,
  Mail,
  ArrowRight,
  ShieldCheck,
  Search,
  Key,
  Copy,
  UserPlus,
  Lock,
} from 'lucide-react';

function RegisterContent() {
  const searchParams = useSearchParams();
  const rawTab = searchParams?.get('tab');
  const rawRole = searchParams?.get('role')?.toLowerCase();
  const initialTab: 'signup' | 'register' | 'status' =
    rawTab === 'status'
      ? 'status'
      : rawTab === 'signup' || rawTab === 'parent' || rawTab === 'learner'
      ? 'signup'
      : 'register';

  const [activeTab, setActiveTab] = useState<'signup' | 'register' | 'status'>(initialTab);
  const [signupAccountType, setSignupAccountType] = useState<'LEARNER' | 'PARENT'>(
    rawTab === 'parent' || rawRole === 'parent' ? 'PARENT' : 'LEARNER'
  );

  // Public Self-Registration + Email OTP State
  const [signupForm, setSignupForm] = useState({
    name: '',
    email: '',
    phone: '',
    classGrade: '',
    schoolName: '',
    location: '',
    password: '',
    confirmPassword: '',
  });
  const [signupIsMinor, setSignupIsMinor] = useState(false);
  const [signupGuardianName, setSignupGuardianName] = useState('');
  const [signupGuardianEmail, setSignupGuardianEmail] = useState('');
  const [signupConsent, setSignupConsent] = useState(false);
  const [signupGuardianConsent, setSignupGuardianConsent] = useState(false);
  const [signupStep, setSignupStep] = useState<'details' | 'otp' | 'activated'>('details');
  const [signupOtpCode, setSignupOtpCode] = useState('');
  const [signupLoading, setSignupLoading] = useState(false);
  const [signupError, setSignupError] = useState('');
  const [signupMessage, setSignupMessage] = useState('');
  const [activatedRoll, setActivatedRoll] = useState('');

  // Verified Parent Registration State
  const [parentForm, setParentForm] = useState({
    name: '',
    email: '',
    phone: '',
    relationship: 'Parent / Guardian',
    studentRollNumber: '',
    studentName: '',
    password: '',
    confirmPassword: '',
  });
  const [parentConsent, setParentConsent] = useState(false);
  const [parentStep, setParentStep] = useState<'details' | 'otp' | 'activated'>('details');
  const [parentOtpCode, setParentOtpCode] = useState('');
  const [parentLoading, setParentLoading] = useState(false);
  const [parentError, setParentError] = useState('');
  const [parentMessage, setParentMessage] = useState('');
  const [linkedStudentSummary, setLinkedStudentSummary] = useState('');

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
  const [regConsent, setRegConsent] = useState(false);
  const [regGuardianConsent, setRegGuardianConsent] = useState(false);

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
    const role = searchParams?.get('role')?.toLowerCase();
    const query = searchParams?.get('q') || searchParams?.get('identifier') || searchParams?.get('mobile');
    if (tab === 'status' || query) {
      setActiveTab('status');
      if (query) {
        setLookupQuery(query);
        handleLookup(undefined, query);
      }
    } else if (tab === 'signup' || tab === 'parent' || tab === 'learner') {
      setActiveTab('signup');
      setSignupAccountType(tab === 'parent' || role === 'parent' ? 'PARENT' : 'LEARNER');
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regConsent) {
      setStatus('error');
      setErrorMessage('Please read and accept the Privacy Policy and Terms of Service before submitting.');
      return;
    }
    if (!regGuardianConsent) {
      setStatus('error');
      setErrorMessage('Explicit parent or lawful guardian consent is required for student enrollment.');
      return;
    }
    setStatus('loading');
    setErrorMessage('');

    try {
      const res = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          consentAccepted: regConsent,
          guardianConsentAccepted: regGuardianConsent,
        }),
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
      setRegConsent(false);
      setRegGuardianConsent(false);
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
        throw new Error(data.error || 'No application found for this reference ID or roll number.');
      }

      setLookupResult(data);
      setSelectedChildIndex(0);
    } catch (err: any) {
      setLookupError(err.message || 'Could not verify application status.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleRequestSignupOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignupError('');
    setSignupMessage('');

    if (signupForm.password !== signupForm.confirmPassword) {
      setSignupError('Password and Confirm Password do not match.');
      return;
    }

    const minorFlow =
      signupIsMinor || ['6', '7', '8', '9', '10', '11', '12'].includes(signupForm.classGrade);

    if (!signupConsent) {
      setSignupError('Please read and accept the Privacy Policy and Terms of Service to continue.');
      return;
    }

    if (minorFlow && (!signupGuardianConsent || signupGuardianName.trim().length < 2 || !signupGuardianEmail.trim())) {
      setSignupError(
        'Separate Parent / Lawful Guardian name, distinct guardian email, and explicit guardian consent are required for minor registrants.'
      );
      return;
    }

    if (
      minorFlow &&
      signupGuardianEmail.trim().toLowerCase() === signupForm.email.trim().toLowerCase()
    ) {
      setSignupError(
        'Parent / Lawful Guardian email must be distinct from the student email so guardian approval can be verified independently.'
      );
      return;
    }

    setSignupLoading(true);
    try {
      const res = await fetch('/api/auth/register-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          step: 'request-otp',
          name: signupForm.name,
          email: signupForm.email,
          password: signupForm.password,
          phone: signupForm.phone,
          classGrade: signupForm.classGrade,
          schoolName: signupForm.schoolName,
          parentName: minorFlow ? signupGuardianName.trim() : undefined,
          guardianEmail: minorFlow ? signupGuardianEmail.trim() : undefined,
          location: signupForm.location,
          isMinor: minorFlow,
          consentAccepted: signupConsent,
          guardianConsentAccepted: minorFlow ? signupGuardianConsent : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not initiate verification.');

      setSignupMessage(
        data.message || 'Verification code dispatched. Enter the 6-digit code sent to your email.'
      );
      setSignupStep('otp');
    } catch (err: any) {
      setSignupError(err.message || 'Failed to request verification code.');
    } finally {
      setSignupLoading(false);
    }
  };

  const handleVerifySignupOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setSignupError('');
    setSignupLoading(true);
    try {
      const res = await fetch('/api/auth/register-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          step: 'verify-otp',
          email: signupForm.email,
          code: signupOtpCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification failed.');

      setActivatedRoll(data.rollNumber || '');
      setSignupMessage(data.message || 'Account verified and activated!');
      setSignupStep('activated');
      setTimeout(() => {
        window.location.href = data.redirectUrl || '/learner';
      }, 900);
    } catch (err: any) {
      setSignupError(err.message || 'Verification failed.');
    } finally {
      setSignupLoading(false);
    }
  };

  const handleRequestParentOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setParentError('');
    setParentMessage('');

    if (parentForm.password !== parentForm.confirmPassword) {
      setParentError('Password and Confirm Password do not match.');
      return;
    }
    if (!parentConsent) {
      setParentError('Please read and accept the Privacy Policy and Terms of Service to continue.');
      return;
    }

    setParentLoading(true);
    try {
      const res = await fetch('/api/auth/register-parent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          step: 'request-otp',
          name: parentForm.name,
          email: parentForm.email,
          phone: parentForm.phone,
          relationship: parentForm.relationship,
          studentRollNumber: parentForm.studentRollNumber,
          studentName: parentForm.studentName,
          password: parentForm.password,
          consentAccepted: parentConsent,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not verify student record.');

      setParentMessage(
        data.message || 'Student record verified! Enter the 6-digit verification code sent to your email.'
      );
      setParentStep('otp');
    } catch (err: any) {
      setParentError(err.message || 'Verification failed.');
    } finally {
      setParentLoading(false);
    }
  };

  const handleVerifyParentOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setParentError('');
    setParentLoading(true);
    try {
      const res = await fetch('/api/auth/register-parent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          step: 'verify-otp',
          email: parentForm.email,
          code: parentOtpCode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Parent OTP verification failed.');

      setLinkedStudentSummary(
        data.linkedStudentName
          ? `${data.linkedStudentName} (${data.linkedStudentRollNumber || parentForm.studentRollNumber.toUpperCase()})`
          : ''
      );
      setParentMessage(data.message || 'Parent account activated!');
      setParentStep('activated');
      setTimeout(() => {
        window.location.href = data.redirectUrl || '/parent';
      }, 900);
    } catch (err: any) {
      setParentError(err.message || 'Verification failed.');
    } finally {
      setParentLoading(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 pt-16">
      <Navbar />
      <PageHeaderNav breadcrumbs={[{ label: 'Admissions & Account Setup' }]} />

      <main className="flex-grow w-full">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
        {/* Navigation Tabs: Self-Registration, Batch Admissions, Status Lookup */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 rounded-2xl bg-slate-200/80 p-1.5 max-w-3xl mx-auto mb-8 shadow-inner border border-slate-300/60">
          <button
            type="button"
            onClick={() => setActiveTab('register')}
            className={`flex items-center justify-center space-x-2 py-3 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'register'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles className="w-4 h-4 text-teal-600" />
            <span>Batch Enrollment</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('signup')}
            className={`flex items-center justify-center space-x-2 py-3 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'signup'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserPlus className="w-4 h-4 text-teal-600" />
            <span>Create Account (OTP)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('status')}
            className={`flex items-center justify-center space-x-2 py-3 px-3 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
              activeTab === 'status'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Key className="w-4 h-4 text-teal-600" />
            <span>Application Status</span>
          </button>
        </div>

        {/* TAB 0: PUBLIC SELF-SERVICE ACCOUNT CREATION WITH EMAIL OTP */}
        {activeTab === 'signup' && (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden max-w-2xl mx-auto mb-6">
            <div className="bg-gradient-to-r from-brand-navy via-slate-900 to-teal-900 text-white p-6 sm:p-8">
              <div className="flex items-center space-x-2 text-xs font-bold text-teal-300 uppercase tracking-wider mb-1">
                <Mail className="w-4 h-4 text-teal-300" />
                <span>
                  {signupAccountType === 'PARENT'
                    ? 'Verified Family Onboarding'
                    : 'Verified Open Learner Onboarding'}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                Create Your Pragathi Learnspaces Account
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
                {signupAccountType === 'PARENT'
                  ? 'Link your Parent / Guardian account to an active enrolled student record via mobile & Email OTP verification.'
                  : 'Register with Email OTP verification and create a secure password to access Open Learner courses and labs immediately.'}
              </p>

              {/* Account Role Selector: Open Learner vs Parent / Guardian */}
              <div className="grid grid-cols-2 gap-2 mt-5 bg-white/10 p-1 rounded-xl border border-white/15">
                <button
                  type="button"
                  onClick={() => setSignupAccountType('LEARNER')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                    signupAccountType === 'LEARNER'
                      ? 'bg-white text-brand-navy shadow-sm'
                      : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  Open Learner Account
                </button>
                <button
                  type="button"
                  onClick={() => setSignupAccountType('PARENT')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold transition cursor-pointer ${
                    signupAccountType === 'PARENT'
                      ? 'bg-white text-brand-navy shadow-sm'
                      : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  Parent / Guardian Account
                </button>
              </div>
            </div>

            {signupAccountType === 'PARENT' ? (
              <div className="p-6 sm:p-8 space-y-5">
                {parentError && (
                  <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm flex items-start space-x-2.5">
                    <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    <span>{parentError}</span>
                  </div>
                )}

                {parentStep === 'activated' ? (
                  <div className="text-center py-6 space-y-4">
                    <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto border border-emerald-200">
                      <CheckCircle2 className="w-9 h-9" />
                    </div>
                    <h2 className="text-xl font-black text-slate-900">Parent Account Linked!</h2>
                    <p className="text-sm text-slate-600">
                      {parentMessage} {linkedStudentSummary ? `Verified Student: ${linkedStudentSummary}` : ''}
                    </p>
                    <p className="text-xs text-teal-700 font-semibold">Redirecting to your Parent &amp; Guardian Portal...</p>
                  </div>
                ) : parentStep === 'otp' ? (
                  <form onSubmit={handleVerifyParentOtp} className="space-y-4">
                    <div className="p-4 rounded-2xl bg-teal-50 border border-teal-200 text-xs sm:text-sm text-teal-900">
                      {parentMessage}
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        6-Digit Email Verification Code *
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        required
                        maxLength={6}
                        value={parentOtpCode}
                        onChange={(e) => setParentOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="123456"
                        className="w-full text-center tracking-[0.4em] font-mono font-black text-xl py-3 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                      />
                    </div>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <button
                        type="submit"
                        disabled={parentLoading || parentOtpCode.length !== 6}
                        className="flex-1 py-3 px-5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-sm font-bold transition disabled:opacity-50 cursor-pointer"
                      >
                        {parentLoading ? 'Verifying & Linking...' : 'Verify OTP & Activate Parent Account'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setParentStep('details');
                          setParentOtpCode('');
                        }}
                        className="py-3 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                      >
                        Edit Details
                      </button>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleRequestParentOtp} className="space-y-4">
                    <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-3">
                      <p className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-indigo-700" />
                        <span>Step 1: Verify Enrolled Pragathi Student Record</span>
                      </p>
                      <div className="grid sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">Student ID / Roll No *</label>
                          <input
                            type="text"
                            required
                            value={parentForm.studentRollNumber}
                            onChange={(e) => setParentForm({ ...parentForm, studentRollNumber: e.target.value })}
                            placeholder="e.g. PRG001"
                            className="w-full text-xs sm:text-sm px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">Student Full Name *</label>
                          <input
                            type="text"
                            required
                            value={parentForm.studentName}
                            onChange={(e) => setParentForm({ ...parentForm, studentName: e.target.value })}
                            placeholder="Full name as enrolled"
                            className="w-full text-xs sm:text-sm px-3 py-2 bg-white border border-slate-300 rounded-xl"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1">Registered Mobile *</label>
                          <input
                            type="tel"
                            required
                            maxLength={10}
                            value={parentForm.phone}
                            onChange={(e) => setParentForm({ ...parentForm, phone: e.target.value })}
                            placeholder="10-digit family mobile"
                            className="w-full text-xs sm:text-sm px-3 py-2 bg-white border border-slate-300 rounded-xl font-mono"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Parent Full Name *</label>
                        <input
                          type="text"
                          required
                          value={parentForm.name}
                          onChange={(e) => setParentForm({ ...parentForm, name: e.target.value })}
                          placeholder="e.g. Srinivas Reddy"
                          className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Parent Email *</label>
                        <input
                          type="email"
                          required
                          value={parentForm.email}
                          onChange={(e) => setParentForm({ ...parentForm, email: e.target.value })}
                          placeholder="parent@example.com"
                          className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Relationship</label>
                        <select
                          value={parentForm.relationship}
                          onChange={(e) => setParentForm({ ...parentForm, relationship: e.target.value })}
                          className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                        >
                          <option value="Parent / Guardian">Parent / Guardian</option>
                          <option value="Mother">Mother</option>
                          <option value="Father">Father</option>
                          <option value="Lawful Guardian">Lawful Guardian</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Create Password *</label>
                        <input
                          type="password"
                          required
                          minLength={8}
                          value={parentForm.password}
                          onChange={(e) => setParentForm({ ...parentForm, password: e.target.value })}
                          placeholder="Min 8 chars, letters + numbers"
                          className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Confirm Password *</label>
                        <input
                          type="password"
                          required
                          minLength={8}
                          value={parentForm.confirmPassword}
                          onChange={(e) => setParentForm({ ...parentForm, confirmPassword: e.target.value })}
                          placeholder="Re-enter password"
                          className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                        />
                      </div>
                    </div>

                    <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        required
                        checked={parentConsent}
                        onChange={(e) => setParentConsent(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                      />
                      <span className="leading-relaxed">
                        <strong>Privacy Policy &amp; Terms Acknowledgment *:</strong> I verify that I am the parent or lawful guardian of the enrolled student above and agree to the{' '}
                        <Link href="/privacy-policy" target="_blank" rel="noopener noreferrer" className="text-teal-700 underline">
                          Privacy Policy
                        </Link>{' '}
                        and{' '}
                        <Link href="/terms-of-service" target="_blank" rel="noopener noreferrer" className="text-teal-700 underline">
                          Terms of Service
                        </Link>
                        .
                      </span>
                    </label>

                    <button
                      type="submit"
                      disabled={parentLoading}
                      className="w-full py-3.5 px-6 rounded-xl text-white text-sm font-bold bg-gradient-to-r from-brand-navy to-indigo-700 hover:from-slate-900 hover:to-indigo-800 transition shadow-md flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>{parentLoading ? 'Verifying & Sending OTP...' : 'Verify Student & Send Email Code'}</span>
                    </button>

                    <p className="text-center text-xs text-slate-500 pt-1">
                      Already have a Parent account?{' '}
                      <Link href="/login?role=parent" className="font-bold text-indigo-700 hover:underline">
                        Sign in to Parent Portal
                      </Link>
                    </p>
                  </form>
                )}
              </div>
            ) : (
            <div className="p-6 sm:p-8 space-y-5">
              {signupError && (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm flex items-start space-x-2.5">
                  <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <span>{signupError}</span>
                </div>
              )}

              {signupStep === 'activated' ? (
                <div className="text-center py-6 space-y-4">
                  <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto border border-emerald-200">
                    <CheckCircle2 className="w-9 h-9" />
                  </div>
                  <h2 className="text-xl font-black text-slate-900">Account Activated!</h2>
                  <p className="text-sm text-slate-600">
                    {signupMessage} {activatedRoll ? `Assigned Student ID: ${activatedRoll}` : ''}
                  </p>
                  <p className="text-xs text-teal-700 font-semibold">Redirecting to your Open Learner Portal...</p>
                </div>
              ) : signupStep === 'otp' ? (
                <form onSubmit={handleVerifySignupOtp} className="space-y-4">
                  <div className="p-4 rounded-2xl bg-teal-50 border border-teal-200 text-xs sm:text-sm text-teal-900">
                    {signupMessage}
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      6-Digit Email Verification Code *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      required
                      maxLength={6}
                      value={signupOtpCode}
                      onChange={(e) => setSignupOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="123456"
                      className="w-full text-center tracking-[0.4em] font-mono font-black text-xl py-3 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                    />
                  </div>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <button
                      type="submit"
                      disabled={signupLoading || signupOtpCode.length !== 6}
                      className="flex-1 py-3 px-5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold transition disabled:opacity-50 cursor-pointer"
                    >
                      {signupLoading ? 'Verifying & Activating...' : 'Verify OTP & Activate Account'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSignupStep('details');
                        setSignupOtpCode('');
                      }}
                      className="py-3 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                    >
                      Edit Details
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleRequestSignupOtp} className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Full Name *</label>
                      <input
                        type="text"
                        required
                        value={signupForm.name}
                        onChange={(e) => setSignupForm({ ...signupForm, name: e.target.value })}
                        placeholder="e.g. Ananya Reddy"
                        className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Email Address *</label>
                      <input
                        type="email"
                        required
                        value={signupForm.email}
                        onChange={(e) => setSignupForm({ ...signupForm, email: e.target.value })}
                        placeholder="learner@example.com"
                        className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Mobile (Optional)</label>
                      <input
                        type="tel"
                        maxLength={10}
                        value={signupForm.phone}
                        onChange={(e) => setSignupForm({ ...signupForm, phone: e.target.value })}
                        placeholder="9876543210"
                        className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500 focus:outline-hidden font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Grade / Track</label>
                      <select
                        value={signupForm.classGrade}
                        onChange={(e) => setSignupForm({ ...signupForm, classGrade: e.target.value })}
                        className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                      >
                        <option value="">Select Track</option>
                        <option value="6">Grade 6</option>
                        <option value="7">Grade 7</option>
                        <option value="8">Grade 8</option>
                        <option value="9">Grade 9</option>
                        <option value="10">Grade 10</option>
                        <option value="11">Grade 11</option>
                        <option value="12">Grade 12</option>
                        <option value="Corporate / Higher Ed">Corporate / Higher Ed</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">City</label>
                      <input
                        type="text"
                        value={signupForm.location}
                        onChange={(e) => setSignupForm({ ...signupForm, location: e.target.value })}
                        placeholder="Hyderabad"
                        className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Create Password *</label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={signupForm.password}
                        onChange={(e) => setSignupForm({ ...signupForm, password: e.target.value })}
                        placeholder="Min 8 chars, letters + numbers"
                        className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">Confirm Password *</label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={signupForm.confirmPassword}
                        onChange={(e) => setSignupForm({ ...signupForm, confirmPassword: e.target.value })}
                        placeholder="Re-enter password"
                        className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                      />
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600 flex items-center space-x-2">
                    <Lock className="w-4 h-4 text-teal-600 shrink-0" />
                    <span>Protected by encrypted HMAC-SHA256 Email OTP verification and rate limiting.</span>
                  </div>

                  {/* Legal Links & Explicit Consent Controls */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs text-slate-700">
                    <p className="text-[11px] text-slate-600 leading-relaxed">
                      Before creating an account, please review our{' '}
                      <Link
                        href="/privacy-policy"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-teal-700 underline hover:text-teal-900"
                      >
                        Privacy Policy
                      </Link>{' '}
                      and{' '}
                      <Link
                        href="/terms-of-service"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-teal-700 underline hover:text-teal-900"
                      >
                        Terms of Service
                      </Link>
                      .
                    </p>

                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={signupIsMinor || ['6', '7', '8', '9', '10', '11', '12'].includes(signupForm.classGrade)}
                        onChange={(e) => {
                          setSignupIsMinor(e.target.checked);
                          if (!e.target.checked) setSignupGuardianConsent(false);
                        }}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                      />
                      <span className="leading-relaxed">
                        The registrant is under 18 years of age (requires separate Parent / Lawful Guardian consent).
                      </span>
                    </label>

                    {(signupIsMinor || ['6', '7', '8', '9', '10', '11', '12'].includes(signupForm.classGrade)) && (
                      <div className="pl-6 space-y-2.5 pt-1 border-l-2 border-teal-200">
                        <div className="grid sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              Parent / Lawful Guardian Full Name *
                            </label>
                            <input
                              type="text"
                              required
                              value={signupGuardianName}
                              onChange={(e) => setSignupGuardianName(e.target.value)}
                              placeholder="Full name of parent or lawful guardian"
                              className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              Parent / Lawful Guardian Email *
                            </label>
                            <input
                              type="email"
                              required
                              value={signupGuardianEmail}
                              onChange={(e) => setSignupGuardianEmail(e.target.value)}
                              placeholder="parent.guardian@example.com"
                              className="w-full text-xs px-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:outline-hidden"
                            />
                          </div>
                        </div>
                        <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 leading-snug">
                          Checking this box alone does not activate a minor account. The verification code will be sent to the Parent / Lawful Guardian email above for approval.
                        </p>
                        <label className="flex items-start gap-2.5 cursor-pointer">
                          <input
                            type="checkbox"
                            required
                            checked={signupGuardianConsent}
                            onChange={(e) => setSignupGuardianConsent(e.target.checked)}
                            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                          />
                          <span className="leading-relaxed">
                            <strong>Parental / Lawful Guardian Consent *:</strong> I confirm that I am the parent or lawful guardian named above and provide separate explicit consent for processing the minor&apos;s educational information under the{' '}
                            <Link
                              href="/privacy-policy#section-4"
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-teal-700 underline"
                            >
                              Children&apos;s Privacy
                            </Link>{' '}
                            section.
                          </span>
                        </label>
                      </div>
                    )}

                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        required
                        checked={signupConsent}
                        onChange={(e) => setSignupConsent(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                      />
                      <span className="leading-relaxed">
                        <strong>Privacy Policy &amp; Terms Acknowledgment *:</strong> I have read and agree to the{' '}
                        <Link
                          href="/privacy-policy"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-teal-700 underline"
                        >
                          Privacy Policy
                        </Link>{' '}
                        and{' '}
                        <Link
                          href="/terms-of-service"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-teal-700 underline"
                        >
                          Terms of Service
                        </Link>
                        .
                      </span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={signupLoading}
                    className="w-full py-3.5 px-6 rounded-xl text-white text-sm font-bold bg-gradient-to-r from-brand-navy to-teal-700 hover:from-slate-900 hover:to-teal-800 transition shadow-md flex items-center justify-center space-x-2 disabled:opacity-50 cursor-pointer"
                  >
                    <Mail className="w-4 h-4" />
                    <span>{signupLoading ? 'Sending Verification OTP...' : 'Send Email Verification Code'}</span>
                  </button>

                  <p className="text-center text-xs text-slate-500 pt-1">
                    Already have a Learner account?{' '}
                    <Link href="/login?role=learner" className="font-bold text-teal-700 hover:underline">
                      Sign in to Open Learner Portal
                    </Link>
                  </p>
                </form>
              )}
            </div>
            )}
          </div>
        )}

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
                    Pragathi Learnspaces protects your existing submission and keeps your place in the verification queue. You can check your approval status anytime in the Application Status tab.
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
                    Thank you, <strong>{submittedName}</strong>. Your enrollment registration has been submitted to Pragathi Learnspaces administrators for review.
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
                    Enroll in Pragathi Learnspaces
                  </h1>
                  <p className="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
                    PRAGATHI LEARNSPACES PRIVATE LIMITED • Fill out the admissions application below to join our 7-module AI, Technology, and Applied Engineering curriculum.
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

                  {/* Separate Explicit Policy & Parental Consent Checkboxes */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs text-slate-700">
                    <p className="text-[11px] text-slate-600">
                      Review our{' '}
                      <Link
                        href="/privacy-policy"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-teal-700 underline hover:text-teal-900"
                      >
                        Privacy Policy
                      </Link>{' '}
                      and{' '}
                      <Link
                        href="/terms-of-service"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-teal-700 underline hover:text-teal-900"
                      >
                        Terms of Service
                      </Link>{' '}
                      before submitting.
                    </p>
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        required
                        checked={regConsent}
                        onChange={(e) => setRegConsent(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                      />
                      <span className="leading-relaxed">
                        <strong>Privacy Policy &amp; Terms *:</strong> I have read and agree to the{' '}
                        <Link
                          href="/privacy-policy"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-teal-700 underline"
                        >
                          Privacy Policy
                        </Link>{' '}
                        and{' '}
                        <Link
                          href="/terms-of-service"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-teal-700 underline"
                        >
                          Terms of Service
                        </Link>
                        .
                      </span>
                    </label>
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        required
                        checked={regGuardianConsent}
                        onChange={(e) => setRegGuardianConsent(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                      />
                      <span className="leading-relaxed">
                        <strong>Parent / Lawful Guardian Consent *:</strong> I confirm that I am the parent or lawful guardian named above and give separate explicit consent for processing the minor student&apos;s personal and educational information under the{' '}
                        <Link
                          href="/privacy-policy#section-4"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-teal-700 underline"
                        >
                          Children&apos;s Privacy Policy
                        </Link>
                        .
                      </span>
                    </label>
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
                Check Application Status
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
                Submitted a Pragathi Learnspaces enrollment? Enter your Registration ID or Student Roll Number below to track approval status safely.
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
                        : 'Please contact admissions on +91 9347758057 or submit a new enrollment application.'}
                    </p>
                  )}
                </div>
              )}

              {/* Quick instructions / Help */}
              <div className="pt-2 border-t border-slate-100 text-center">
                <p className="text-xs text-slate-500">
                  Need help? Contact admissions at{' '}
                  <a href="mailto:pragathilearnspaces@gmail.com" className="font-semibold text-teal-700 underline">
                    pragathilearnspaces@gmail.com
                  </a>{' '}
                  or call{' '}
                  <a href="tel:+919347758057" className="font-semibold text-slate-700 hover:underline">
                    +91 9347758057
                  </a>
                  .
                </p>
              </div>
            </div>
          </div>
        )}
        </div>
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
