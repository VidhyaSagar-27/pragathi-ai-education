'use client';

import React, { useEffect, useState } from 'react';
import { ShieldCheck, Key, CheckCircle2, AlertCircle, Copy, Check, ArrowRight, Lock } from 'lucide-react';

export default function AdminMfaSetupPage() {
  const [loading, setLoading] = useState(true);
  const [manualSecret, setManualSecret] = useState('');
  const [otpAuthUri, setOtpAuthUri] = useState('');
  const [accountLabel, setAccountLabel] = useState('');
  const [mfaAlreadyEnabled, setMfaAlreadyEnabled] = useState(false);

  const [totpCode, setTotpCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [copiedSecret, setCopiedSecret] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);

  useEffect(() => {
    fetch('/api/auth/mfa/enroll', { cache: 'no-store' })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Unable to load MFA setup.');
        setManualSecret(data.manualSecret || '');
        setOtpAuthUri(data.otpAuthUri || '');
        setAccountLabel(data.accountLabel || '');
        setMfaAlreadyEnabled(Boolean(data.mfaEnabled));
      })
      .catch((err: any) => {
        setError(err.message || 'Could not initialize MFA setup.');
      })
      .finally(() => setLoading(false));
  }, []);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const res = await fetch('/api/auth/mfa/enroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ totpCode: totpCode.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Verification failed.');
      }
      setRecoveryCodes(data.recoveryCodes || []);
    } catch (err: any) {
      setError(err.message || 'Verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-teal-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-lg w-full mx-auto bg-white rounded-3xl shadow-subtle border border-slate-200 p-6 sm:p-8 space-y-6">
        <div className="flex items-center space-x-3 border-b border-slate-100 pb-4">
          <div className="w-12 h-12 rounded-2xl bg-brand-navy text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6 text-teal-400" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
              Mandatory Administrator Security
            </span>
            <h1 className="text-xl font-bold text-slate-900">
              {recoveryCodes ? 'MFA Enabled — Save Recovery Codes' : 'Configure Multi-Factor Authentication'}
            </h1>
          </div>
        </div>

        {error && (
          <div className="p-3.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs flex items-start space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {recoveryCodes ? (
          <div className="space-y-5">
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-900 space-y-1.5">
              <div className="font-bold flex items-center space-x-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Two-Factor Authentication Active</span>
              </div>
              <p>
                Store these single-use backup recovery codes offline in a secure location. Each code works once if you lose access to your authenticator app.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 p-4 bg-slate-900 text-teal-300 rounded-2xl font-mono text-xs sm:text-sm">
              {recoveryCodes.map((code) => (
                <div key={code} className="px-2.5 py-1.5 bg-slate-800 rounded-lg text-center tracking-wider">
                  {code}
                </div>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(recoveryCodes.join('\n'));
                  setCopiedCodes(true);
                  setTimeout(() => setCopiedCodes(false), 2000);
                }}
                className="flex-1 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold flex items-center justify-center space-x-1.5 cursor-pointer"
              >
                {copiedCodes ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                <span>{copiedCodes ? 'Copied Recovery Codes' : 'Copy Recovery Codes'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  window.location.href = '/admin';
                }}
                className="flex-1 py-2.5 px-4 bg-brand-navy hover:bg-slate-900 text-white rounded-xl text-xs font-bold flex items-center justify-center space-x-1.5 cursor-pointer"
              >
                <span>Enter Admin Dashboard</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="text-xs text-slate-600 leading-relaxed space-y-2">
              <p>
                PRAGATHI LEARNSPACES PRIVATE LIMITED requires TOTP multi-factor authentication for all Administrator accounts ({accountLabel || 'Admin'}).
              </p>
              <p>
                Open Google Authenticator, Microsoft Authenticator, 1Password, or Bitwarden and add a time-based (TOTP) account using the setup key below:
              </p>
            </div>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 flex items-center space-x-1">
                  <Key className="w-3.5 h-3.5 text-teal-600" />
                  <span>Authenticator Setup Secret</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(manualSecret);
                    setCopiedSecret(true);
                    setTimeout(() => setCopiedSecret(false), 2000);
                  }}
                  className="text-xs font-bold text-teal-700 hover:text-teal-900 flex items-center space-x-1 cursor-pointer"
                >
                  {copiedSecret ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedSecret ? 'Copied' : 'Copy Secret'}</span>
                </button>
              </div>
              <div className="font-mono text-sm font-bold text-slate-900 bg-white px-3 py-2.5 rounded-xl border border-slate-200 tracking-widest break-all select-all">
                {manualSecret}
              </div>
              {otpAuthUri && (
                <p className="text-[11px] text-slate-500 break-all">
                  URI: <span className="font-mono select-all">{otpAuthUri}</span>
                </p>
              )}
              {mfaAlreadyEnabled && (
                <p className="text-[11px] text-amber-700 font-semibold">
                  Confirming a new code will rotate your existing authenticator secret and regenerate backup codes.
                </p>
              )}
            </div>

            <form onSubmit={handleConfirm} className="space-y-4">
              <div>
                <label htmlFor="mfa-enroll-code" className="block text-xs font-semibold text-slate-700 mb-1">
                  Enter 6-Digit Code from Authenticator App *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    id="mfa-enroll-code"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="000000"
                    className="w-full text-center tracking-[0.4em] font-mono text-lg pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:ring-2 focus:ring-teal-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || totpCode.length !== 6}
                className="w-full py-3 bg-gradient-to-r from-brand-navy to-brand-teal hover:from-slate-900 hover:to-teal-700 text-white rounded-xl text-sm font-bold transition disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Verifying & Activating MFA...' : 'Verify & Activate Administrator MFA'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
