'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Lock,
  Mail,
  ArrowRight,
  ShieldCheck,
  GraduationCap,
  UserCheck,
  AlertCircle,
  Eye,
  EyeOff,
  HelpCircle,
  CheckCircle2,
  Phone,
  Key,
  Send,
  X,
} from 'lucide-react';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams?.get('callbackUrl') || '';
  const initialError = searchParams?.get('error') || '';

  const emailParam = searchParams?.get('email') || searchParams?.get('identifier') || searchParams?.get('phone') || '';
  const passwordParam = searchParams?.get('password') || searchParams?.get('pwd') || '';

  const roleParam = searchParams?.get('role')?.toUpperCase();
  const initialRole: 'STUDENT' | 'INSTRUCTOR' | 'ADMIN' | 'PARENT' | 'LEARNER' =
    roleParam === 'ADMIN' || callbackUrl.startsWith('/admin')
      ? 'ADMIN'
      : roleParam === 'INSTRUCTOR' || callbackUrl.startsWith('/instructor')
      ? 'INSTRUCTOR'
      : roleParam === 'PARENT' || callbackUrl.startsWith('/parent')
      ? 'PARENT'
      : roleParam === 'LEARNER' || callbackUrl.startsWith('/learner')
      ? 'LEARNER'
      : roleParam === 'STUDENT' || callbackUrl.startsWith('/student')
      ? 'STUDENT'
      : emailParam.toLowerCase().includes('admin')
      ? 'ADMIN'
      : emailParam.toLowerCase().includes('instructor')
      ? 'INSTRUCTOR'
      : 'STUDENT';

  const [roleTab, setRoleTab] = useState<'STUDENT' | 'INSTRUCTOR' | 'ADMIN' | 'PARENT' | 'LEARNER'>(initialRole);
  const [identifier, setIdentifier] = useState(emailParam);
  const [password, setPassword] = useState(passwordParam);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(
    initialError === 'unauthorized_admin'
      ? 'Administrator privileges required to view that page.'
      : initialError === 'unauthorized_instructor' && initialRole === 'INSTRUCTOR'
      ? 'Instructor privileges required to view that page.'
      : initialError === 'unauthorized_student' && initialRole === 'STUDENT'
      ? 'Student access required to view that page.'
      : ''
  );

  // Help & Email OTP Recovery Modal State
  const [helpModalOpen, setHelpModalOpen] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState<'OTP' | 'HELPDESK'>('OTP');
  const [otpIdentifier, setOtpIdentifier] = useState('');
  const [otpStep, setOtpStep] = useState<'REQUEST' | 'VERIFY' | 'RESET' | 'DONE' | 'NO_EMAIL'>('REQUEST');
  const [otpCode, setOtpCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newResetPassword, setNewResetPassword] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);
  const [otpInfo, setOtpInfo] = useState<string | null>(null);
  const [otpError, setOtpError] = useState<string | null>(null);

  // Admin MFA Challenge State
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaMethods, setMfaMethods] = useState<string[]>(['TOTP', 'RECOVERY_CODE']);
  const [mfaMethod, setMfaMethod] = useState<'TOTP' | 'RECOVERY_CODE' | 'EMAIL_OTP'>('TOTP');
  const [mfaCode, setMfaCode] = useState('');
  const [mfaOtpSent, setMfaOtpSent] = useState(false);
  const [mfaLoading, setMfaLoading] = useState(false);

  const [helpName, setHelpName] = useState('');
  const [helpPhone, setHelpPhone] = useState('');
  const [helpEmail, setHelpEmail] = useState('');
  const [helpRole, setHelpRole] = useState<'STUDENT' | 'INSTRUCTOR' | 'APPLICANT'>('STUDENT');
  const [helpType, setHelpType] = useState<
    'PASSWORD_RESET' | 'USER_ID_REQUEST' | 'CREDENTIALS_REQUEST' | 'GENERAL_HELP'
  >('PASSWORD_RESET');
  const [helpMessage, setHelpMessage] = useState('');
  const [helpSubmitting, setHelpSubmitting] = useState(false);
  const [helpSuccess, setHelpSuccess] = useState<string | null>(null);
  const [helpError, setHelpError] = useState<string | null>(null);

  const handleOpenHelpModal = () => {
    setHelpRole(roleTab === 'INSTRUCTOR' ? 'INSTRUCTOR' : 'STUDENT');
    if (identifier.includes('@')) {
      setHelpEmail(identifier);
      setOtpIdentifier(identifier);
    } else if (identifier.replace(/\D/g, '').length >= 10) {
      setHelpPhone(identifier);
    } else if (identifier.trim()) {
      setOtpIdentifier(identifier.trim());
    }
    setRecoveryMode('OTP');
    setOtpStep('REQUEST');
    setOtpCode('');
    setResetToken('');
    setNewResetPassword('');
    setOtpInfo(null);
    setOtpError(null);
    setHelpSuccess(null);
    setHelpError(null);
    setHelpModalOpen(true);
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpBusy(true);
    setOtpError(null);
    setOtpInfo(null);
    try {
      const res = await fetch('/api/auth/otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: otpIdentifier.trim(), purpose: 'PASSWORD_RESET' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not send verification code.');
      if (data.requiresGuardianOrAdminAssist) {
        setOtpStep('NO_EMAIL');
        setOtpInfo(data.message);
      } else {
        setOtpStep('VERIFY');
        setOtpInfo(data.message);
      }
    } catch (err: any) {
      setOtpError(err.message || 'Could not send OTP.');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpBusy(true);
    setOtpError(null);
    try {
      const res = await fetch('/api/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: otpIdentifier.trim(),
          code: otpCode.trim(),
          purpose: 'PASSWORD_RESET',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.resetToken) throw new Error(data.error || 'Invalid verification code.');
      setResetToken(data.resetToken);
      setOtpStep('RESET');
    } catch (err: any) {
      setOtpError(err.message || 'Verification failed.');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleCompleteOtpReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setOtpBusy(true);
    setOtpError(null);
    try {
      const res = await fetch('/api/auth/password-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resetToken, newPassword: newResetPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Password reset failed.');
      setOtpStep('DONE');
      setOtpInfo(data.message);
      setNewResetPassword('');
      setResetToken('');
    } catch (err: any) {
      setOtpError(err.message || 'Password reset failed.');
    } finally {
      setOtpBusy(false);
    }
  };

  const handleSubmitHelpRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setHelpSubmitting(true);
    setHelpError(null);
    setHelpSuccess(null);

    try {
      const res = await fetch('/api/support/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requesterName: helpName,
          requesterRole: helpRole,
          requesterPhone: helpPhone,
          requesterEmail: helpEmail,
          type: helpType,
          subject: `${helpRole} Request: ${helpType.replace(/_/g, ' ')}`,
          message: helpMessage,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to submit request');

      setHelpSuccess(
        data.message ||
          'Your request has been delivered to Pragathi Learnspaces administrators. We will contact you via your registered communication channel.'
      );
    } catch (err: any) {
      setHelpError(err.message || 'Error submitting request. Please try again.');
    } finally {
      setHelpSubmitting(false);
    }
  };

  // Pure role change handler: completely isolates credentials, errors, and UI state
  const handleRoleChange = (newRole: 'STUDENT' | 'INSTRUCTOR' | 'ADMIN' | 'PARENT' | 'LEARNER') => {
    if (newRole === roleTab) return;
    setRoleTab(newRole);
    setIdentifier('');
    setPassword('');
    setShowPassword(false);
    setErrorMessage('');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage('');

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
          role: roleTab,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      if (data.mfaSetupRequired) {
        setIdentifier('');
        setPassword('');
        setLoading(false);
        window.location.href = data.redirectUrl || '/admin/mfa-setup';
        return;
      }

      if (data.mfaRequired) {
        setPassword('');
        setMfaRequired(true);
        setMfaMethods(data.mfaMethods || ['TOTP', 'RECOVERY_CODE']);
        setMfaMethod('TOTP');
        setMfaCode('');
        setMfaOtpSent(false);
        setLoading(false);
        return;
      }

      const userRole = data.user.role;

      // Wipe credentials from React state immediately upon successful sign in
      setIdentifier('');
      setPassword('');

      // Smart role-based destination resolution to prevent redirect loops
      let destination = '/admin';
      if (userRole === 'ADMIN') {
        // Administrator always goes to /admin, unless an explicit /admin subpath was requested
        if (callbackUrl && callbackUrl.startsWith('/admin')) {
          destination = callbackUrl;
        } else {
          destination = '/admin';
        }
      } else if (userRole === 'INSTRUCTOR') {
        if (callbackUrl && callbackUrl.startsWith('/instructor')) {
          destination = callbackUrl;
        } else {
          destination = '/instructor';
        }
      } else {
        if (callbackUrl && callbackUrl.startsWith('/student')) {
          destination = callbackUrl;
        } else {
          destination = '/student';
        }
      }

      setLoading(false);
      window.location.href = destination;
    } catch (err: any) {
      setErrorMessage(err.message || 'Login failed. Please verify credentials.');
      setPassword(''); // Wipe sensitive password field on failure
      setLoading(false);
    }
  };

  const handleVerifyMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    setMfaLoading(true);
    setErrorMessage('');
    try {
      const res = await fetch('/api/auth/mfa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ method: mfaMethod, action: 'verify', code: mfaCode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data?.code === 'MFA_KEY_MISMATCH' && mfaMethods.includes('EMAIL_OTP')) {
          setMfaMethod('EMAIL_OTP');
        }
        throw new Error(data.error || 'MFA verification failed.');
      }
      setMfaCode('');
      window.location.href = callbackUrl && callbackUrl.startsWith('/admin') ? callbackUrl : '/admin';
    } catch (err: any) {
      setErrorMessage(err.message || 'Invalid verification code.');
      setMfaCode('');
      setMfaLoading(false);
    }
  };

  const handleSendMfaEmailOtp = async () => {
    setMfaLoading(true);
    setErrorMessage('');
    try {
      const res = await fetch('/api/auth/mfa/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ method: 'EMAIL_OTP', action: 'send' }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not send Email OTP.');
      setMfaOtpSent(true);
    } catch (err: any) {
      setErrorMessage(err.message || 'Could not send Email OTP.');
    } finally {
      setMfaLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-teal-50/20 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        
        {/* Official Brand Logo - Prominent & High Resolution */}
        <Link href="/" className="inline-block p-2 bg-white rounded-2xl shadow-sm border border-slate-200/80 mb-4 hover:shadow transition">
          <img
            src="/images/logo.png"
            alt="PRAGATHI LEARNSPACES PRIVATE LIMITED Logo"
            className="h-[92px] sm:h-[108px] w-auto object-contain mx-auto"
          />
        </Link>

        <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
          Pragathi Learnspaces Portal
        </h2>
        <p className="mt-2 text-xs sm:text-sm text-slate-500">
          PRAGATHI LEARNSPACES PRIVATE LIMITED • Learn • Explore • Create
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4">
        <div className="bg-white py-8 px-6 sm:px-10 shadow-elevated rounded-2xl border border-slate-200/90">
          
          {/* Role Tabs */}
          <div className="flex rounded-xl bg-slate-100 p-1 mb-2 border border-slate-200">
            <button
              type="button"
              onClick={() => handleRoleChange('STUDENT')}
              className={`flex-1 flex items-center justify-center space-x-1.5 py-2 text-xs font-semibold rounded-lg transition-all ${
                roleTab === 'STUDENT'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 text-teal-600" />
              <span>Student</span>
            </button>

            <button
              type="button"
              onClick={() => handleRoleChange('INSTRUCTOR')}
              className={`flex-1 flex items-center justify-center space-x-1.5 py-2 text-xs font-semibold rounded-lg transition-all ${
                roleTab === 'INSTRUCTOR'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5 text-teal-600" />
              <span>Instructor</span>
            </button>

            <button
              type="button"
              onClick={() => handleRoleChange('ADMIN')}
              className={`flex-1 flex items-center justify-center space-x-1.5 py-2 text-xs font-semibold rounded-lg transition-all ${
                roleTab === 'ADMIN'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 text-brand-purple" />
              <span>Admin</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5 mb-6">
            <button
              type="button"
              onClick={() => handleRoleChange('LEARNER')}
              className={`py-1.5 px-2 text-[11px] font-semibold rounded-lg border transition-all ${
                roleTab === 'LEARNER'
                  ? 'bg-teal-50 text-teal-800 border-teal-300 shadow-2xs'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:text-slate-900'
              }`}
            >
              Open Learner Track
            </button>
            <button
              type="button"
              onClick={() => handleRoleChange('PARENT')}
              className={`py-1.5 px-2 text-[11px] font-semibold rounded-lg border transition-all ${
                roleTab === 'PARENT'
                  ? 'bg-indigo-50 text-indigo-800 border-indigo-300 shadow-2xs'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:text-slate-900'
              }`}
            >
              Parent / Guardian Portal
            </button>
          </div>

          {/* Error Banner */}
          {errorMessage && (
            <div className="mb-5 p-3.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="leading-relaxed">{errorMessage}</div>
            </div>
          )}

          {mfaRequired ? (
            <form onSubmit={handleVerifyMfa} className="space-y-4">
              <div className="p-3.5 bg-teal-50 border border-teal-200 rounded-xl text-xs text-teal-900 space-y-1">
                <p className="font-bold flex items-center space-x-1.5">
                  <ShieldCheck className="w-4 h-4 text-teal-700" />
                  <span>Administrator Two-Factor Verification</span>
                </p>
                <p className="text-teal-800">
                  Enter the 6-digit code from your authenticator app, use a backup recovery code, or request an Email OTP.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => { setMfaMethod('TOTP'); setMfaCode(''); }}
                  className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${mfaMethod === 'TOTP' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}
                >
                  Authenticator
                </button>
                <button
                  type="button"
                  onClick={() => { setMfaMethod('RECOVERY_CODE'); setMfaCode(''); }}
                  className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${mfaMethod === 'RECOVERY_CODE' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}
                >
                  Recovery Code
                </button>
                {mfaMethods.includes('EMAIL_OTP') && (
                  <button
                    type="button"
                    onClick={() => { setMfaMethod('EMAIL_OTP'); setMfaCode(''); }}
                    className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${mfaMethod === 'EMAIL_OTP' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}
                  >
                    Email OTP
                  </button>
                )}
              </div>

              {mfaMethod === 'EMAIL_OTP' && !mfaOtpSent && (
                <button
                  type="button"
                  onClick={handleSendMfaEmailOtp}
                  disabled={mfaLoading}
                  className="w-full py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {mfaLoading ? 'Sending Security Code...' : 'Send 6-Digit Code to Admin Email'}
                </button>
              )}

              {(mfaMethod !== 'EMAIL_OTP' || mfaOtpSent) && (
                <div>
                  <label htmlFor="mfa-code-input" className="block text-xs font-semibold text-slate-700 mb-1">
                    {mfaMethod === 'RECOVERY_CODE' ? 'Single-Use Recovery Code' : '6-Digit Verification Code'}
                  </label>
                  <input
                    id="mfa-code-input"
                    type="text"
                    required
                    value={mfaCode}
                    onChange={(e) => setMfaCode(e.target.value)}
                    placeholder={mfaMethod === 'RECOVERY_CODE' ? 'XXXXXX-XXXXXX' : '000000'}
                    className="w-full text-center font-mono text-base tracking-widest px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => { setMfaRequired(false); setMfaCode(''); setErrorMessage(''); }}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  Back
                </button>
                {(mfaMethod !== 'EMAIL_OTP' || mfaOtpSent) && (
                  <button
                    type="submit"
                    disabled={mfaLoading}
                    className="flex-1 py-2.5 bg-brand-navy hover:bg-slate-900 text-white rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {mfaLoading ? 'Verifying...' : 'Verify & Enter Admin Portal'}
                  </button>
                )}
              </div>
            </form>
          ) : (
          /* Form - Keyed strictly by roleTab to force a pristine unmount/mount cycle and block browser autofill leakage */
          <form
            key={roleTab}
            onSubmit={handleLogin}
            className="space-y-4"
            autoComplete="off"
          >
            <div>
              <label
                htmlFor={`login-identifier-${roleTab.toLowerCase()}`}
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                {roleTab === 'STUDENT'
                  ? 'Login ID / Roll Number'
                  : roleTab === 'INSTRUCTOR'
                  ? 'Instructor Email or Mobile'
                  : roleTab === 'LEARNER'
                  ? 'Learner Registered Email'
                  : roleTab === 'PARENT'
                  ? 'Guardian Email or Mobile'
                  : 'Administrator Email or Mobile'}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  {roleTab === 'STUDENT' ? <Key className="w-4 h-4 text-teal-600" /> : <Mail className="w-4 h-4" />}
                </div>
                <input
                  id={`login-identifier-${roleTab.toLowerCase()}`}
                  name={`login_identifier_${roleTab.toLowerCase()}`}
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  autoComplete="off"
                  placeholder={
                    roleTab === 'STUDENT'
                      ? 'e.g. PRG001'
                      : roleTab === 'INSTRUCTOR'
                      ? 'Faculty email or mobile number'
                      : roleTab === 'LEARNER'
                      ? 'learner@example.com'
                      : roleTab === 'PARENT'
                      ? 'Guardian mobile or email'
                      : 'Administrator email or mobile'
                  }
                  className="w-full text-sm pl-10 pr-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600 transition"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor={`login-password-${roleTab.toLowerCase()}`}
                  className="block text-xs font-semibold text-slate-700"
                >
                  Password
                </label>
                {roleTab === 'STUDENT' && (
                  <span className="text-[11px] text-teal-700 font-medium">
                    Initial password is your registered mobile number
                  </span>
                )}
              </div>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  id={`login-password-${roleTab.toLowerCase()}`}
                  name={`login_password_${roleTab.toLowerCase()}`}
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  placeholder={
                    roleTab === 'STUDENT'
                      ? 'Registered 10-digit mobile number'
                      : '••••••••••••'
                  }
                  className="w-full text-sm pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600 transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-slate-400">Can't sign in?</span>
              <button
                type="button"
                onClick={handleOpenHelpModal}
                className="font-semibold text-teal-700 hover:text-teal-900 hover:underline cursor-pointer flex items-center space-x-1"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Forgot Password or User ID?</span>
              </button>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center space-x-2 py-3 px-4 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-brand-navy to-brand-teal hover:from-slate-900 hover:to-teal-600 transition shadow-sm disabled:opacity-50"
              >
                <span>{loading ? 'Authenticating...' : `Sign In as ${roleTab}`}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
          )}

          {/* Role specific helper notes */}
          <div className="mt-6 pt-6 border-t border-slate-100 text-center">
            {roleTab === 'STUDENT' && (
              <div className="space-y-2">
                <p className="text-xs text-slate-700 leading-relaxed font-medium">
                  Approved student?{' '}
                  <Link href="/register?tab=status" className="font-bold text-teal-700 hover:text-teal-900 underline">
                    Check application approval status
                  </Link>
                </p>
                <p className="text-xs text-slate-500 leading-relaxed">
                  New student?{' '}
                  <Link href="/register" className="font-semibold text-slate-700 hover:text-teal-900 underline">
                    Submit an enrollment registration
                  </Link>
                </p>
              </div>
            )}

            {roleTab === 'INSTRUCTOR' && (
              <p className="text-xs text-slate-500 leading-relaxed">
                Instructor credentials are provisioned directly by Pragathi Learnspaces Administrators.
              </p>
            )}

            {roleTab === 'LEARNER' && (
              <div className="space-y-3">
                <p className="text-xs text-slate-600 leading-relaxed">
                  New to the Open Learner Track? Verify your email with OTP and set a password to start learning.
                </p>
                <Link
                  href="/register?tab=signup&role=learner"
                  className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 px-4 rounded-xl border border-teal-300 bg-teal-50/70 hover:bg-teal-100/80 text-teal-800 text-xs font-bold transition"
                >
                  <span>Create Learner Account</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}

            {roleTab === 'PARENT' && (
              <div className="space-y-3">
                <p className="text-xs text-slate-600 leading-relaxed">
                  Parent or guardian of a Pragathi student? Verify against your student&apos;s enrolled record to activate family access.
                </p>
                <Link
                  href="/register?tab=signup&role=parent"
                  className="inline-flex items-center justify-center gap-1.5 w-full py-2.5 px-4 rounded-xl border border-indigo-300 bg-indigo-50/80 hover:bg-indigo-100 text-indigo-800 text-xs font-bold transition"
                >
                  <span>Create Parent Account</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}

            {roleTab === 'ADMIN' && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-left">
                <p className="text-xs font-semibold text-slate-700 flex items-center space-x-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-brand-purple" />
                  <span>Secure Administrator Access</span>
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  Administrative access is restricted to authorized personnel only. Please sign in with your registered administrator credentials.
                </p>
              </div>
            )}
          </div>

        </div>

        <div className="text-center mt-6">
          <Link href="/" className="text-xs font-semibold text-slate-600 hover:text-teal-700 transition">
            ← Return to Pragathi Learnspaces Home
          </Link>
        </div>
      </div>

      {/* Help & Credential Request Modal */}
      {helpModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-slate-200 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <span className="text-[10px] font-bold text-teal-700 uppercase tracking-wider block">
                  Pragathi Learnspaces Helpdesk
                </span>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">
                  Request Credentials or Assistance
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setHelpModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 font-bold p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setRecoveryMode('OTP')}
                className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${recoveryMode === 'OTP' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}
              >
                Email OTP Reset
              </button>
              <button
                type="button"
                onClick={() => setRecoveryMode('HELPDESK')}
                className={`py-2 rounded-lg text-xs font-bold cursor-pointer ${recoveryMode === 'HELPDESK' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600'}`}
              >
                Guardian / Admin Assist
              </button>
            </div>

            {recoveryMode === 'OTP' ? (
              <div className="space-y-3.5">
                {otpError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center space-x-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{otpError}</span>
                  </div>
                )}
                {otpInfo && (
                  <div className="p-3 bg-teal-50 border border-teal-200 text-teal-900 rounded-xl text-xs">
                    {otpInfo}
                  </div>
                )}

                {otpStep === 'REQUEST' && (
                  <form onSubmit={handleRequestOtp} className="space-y-3">
                    <p className="text-xs text-slate-500">
                      Enter your Roll Number or registered Email address to receive a single-use 6-digit password reset code.
                    </p>
                    <input
                      type="text"
                      required
                      value={otpIdentifier}
                      onChange={(e) => setOtpIdentifier(e.target.value)}
                      placeholder="e.g. PRG001 or name@example.com"
                      className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                    />
                    <button
                      type="submit"
                      disabled={otpBusy}
                      className="w-full py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50"
                    >
                      {otpBusy ? 'Sending Verification Code...' : 'Send Email OTP'}
                    </button>
                  </form>
                )}

                {otpStep === 'VERIFY' && (
                  <form onSubmit={handleVerifyOtp} className="space-y-3">
                    <p className="text-xs text-slate-500">Enter the 6-digit OTP code sent to your email:</p>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="000000"
                      className="w-full text-center font-mono text-base tracking-widest px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                    />
                    <button
                      type="submit"
                      disabled={otpBusy}
                      className="w-full py-2.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50"
                    >
                      {otpBusy ? 'Verifying...' : 'Verify OTP'}
                    </button>
                  </form>
                )}

                {otpStep === 'RESET' && (
                  <form onSubmit={handleCompleteOtpReset} className="space-y-3">
                    <p className="text-xs text-slate-500">Set your new personal password (minimum 8 characters):</p>
                    <input
                      type="password"
                      minLength={8}
                      required
                      value={newResetPassword}
                      onChange={(e) => setNewResetPassword(e.target.value)}
                      placeholder="Enter new password"
                      className="w-full text-xs sm:text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                    />
                    <button
                      type="submit"
                      disabled={otpBusy}
                      className="w-full py-2.5 bg-brand-navy hover:bg-slate-900 text-white text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50"
                    >
                      {otpBusy ? 'Updating Password...' : 'Save New Password'}
                    </button>
                  </form>
                )}

                {otpStep === 'NO_EMAIL' && (
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={() => setRecoveryMode('HELPDESK')}
                      className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl cursor-pointer"
                    >
                      Switch to Guardian / Admin Assisted Recovery
                    </button>
                  </div>
                )}

                {otpStep === 'DONE' && (
                  <button
                    type="button"
                    onClick={() => setHelpModalOpen(false)}
                    className="w-full py-2.5 bg-brand-navy text-white text-xs font-bold rounded-xl cursor-pointer"
                  >
                    Return to Sign In
                  </button>
                )}
              </div>
            ) : helpSuccess ? (
              <div className="space-y-4 py-2">
                <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl space-y-2">
                  <div className="font-bold text-sm flex items-center space-x-1.5">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                    <span>Request Submitted Successfully!</span>
                  </div>
                  <p className="text-xs leading-relaxed text-emerald-900">
                    {helpSuccess}
                  </p>
                  <p className="text-[11px] text-emerald-700 pt-1">
                    The administration will dispatch your credentials directly to your WhatsApp mobile number and email address shortly.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setHelpModalOpen(false)}
                  className="w-full py-2.5 bg-brand-navy hover:bg-slate-900 text-white text-xs font-bold rounded-xl transition cursor-pointer"
                >
                  Back to Sign In
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmitHelpRequest} className="space-y-3.5">
                <p className="text-xs text-slate-500 leading-relaxed">
                  Lost your password or student ID? Submit your registered phone or email, and the admin team will dispatch your access credentials via WhatsApp & Email.
                </p>

                {helpError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-center space-x-2">
                    <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>{helpError}</span>
                  </div>
                )}

                {/* Role selector */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    I am a *
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['STUDENT', 'INSTRUCTOR', 'APPLICANT'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setHelpRole(r)}
                        className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                          helpRole === r
                            ? 'bg-teal-600 text-white border-teal-600 shadow-2xs'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {r.charAt(0) + r.slice(1).toLowerCase()}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Full Name */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={helpName}
                    onChange={(e) => setHelpName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full text-xs sm:text-sm px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                {/* Registered Phone */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Registered WhatsApp Mobile Number *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-2.5 text-xs font-bold text-slate-400">+91</span>
                    <input
                      type="tel"
                      required
                      value={helpPhone}
                      onChange={(e) => setHelpPhone(e.target.value)}
                      placeholder="10-digit mobile number"
                      className="w-full text-xs sm:text-sm pl-12 pr-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500 font-mono"
                    />
                  </div>
                </div>

                {/* Email */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Registered Email (Optional)
                  </label>
                  <input
                    type="email"
                    value={helpEmail}
                    onChange={(e) => setHelpEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full text-xs sm:text-sm px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                {/* Request Type */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    What do you need? *
                  </label>
                  <select
                    value={helpType}
                    onChange={(e) => setHelpType(e.target.value as any)}
                    className="w-full text-xs sm:text-sm px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl font-medium focus:bg-white focus:ring-2 focus:ring-teal-500"
                  >
                    <option value="PASSWORD_RESET">Reset My Password</option>
                    <option value="USER_ID_REQUEST">Send My Student / User ID</option>
                    <option value="CREDENTIALS_REQUEST">Send Both User ID & Password</option>
                    <option value="GENERAL_HELP">Cannot Sign In / General Assistance</option>
                  </select>
                </div>

                {/* Additional Note */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Notes for Administrator (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={helpMessage}
                    onChange={(e) => setHelpMessage(e.target.value)}
                    placeholder="Any extra details e.g. class, school, or error message..."
                    className="w-full text-xs sm:text-sm p-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                <div className="pt-2 flex justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setHelpModalOpen(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={helpSubmitting}
                    className="px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl transition flex items-center space-x-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{helpSubmitting ? 'Submitting...' : 'Submit Request to Admin'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-slate-50">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-teal-600"></div>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
