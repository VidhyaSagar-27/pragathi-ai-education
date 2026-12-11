'use client';

import React from 'react';
import { ArrowRight, BookOpen, Sparkles, Shield, Cpu, Compass } from 'lucide-react';
import HeroCanvas from './HeroCanvas';

interface HeroProps {
  onOpenRegister?: () => void;
  settings?: {
    heroHeading?: string;
    heroTagline?: string;
    heroDescription?: string;
  };
}

export default function Hero({ onOpenRegister, settings }: HeroProps) {
  const heading = settings?.heroHeading || 'Pragathi Learnspaces';
  const tagline = settings?.heroTagline || 'Empowering Students for the AI-Powered Future';
  const description =
    settings?.heroDescription ||
    'Discover the exciting world of Artificial Intelligence through structured learning, interactive activities, practical understanding, creativity, and future-ready skills.';

  return (
    <section id="hero" className="relative overflow-hidden bg-gradient-to-b from-white via-slate-50 to-teal-50/20 pt-8 pb-20 lg:pt-16 lg:pb-32 border-b border-slate-100">
      {/* Background Neural Canvas */}
      <HeroCanvas />

      {/* Decorative Glow Elements */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-gradient-to-tr from-teal-200/30 via-indigo-100/30 to-purple-200/20 rounded-full blur-3xl pointer-events-none -z-10" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Editorial Column */}
          <div className="lg:col-span-7 text-center lg:text-left">
            <div className="inline-flex flex-wrap items-center justify-center lg:justify-start gap-x-2 gap-y-1 px-4 py-1.5 rounded-full bg-teal-50/90 border border-teal-200/80 text-teal-800 text-xs sm:text-sm font-semibold mb-6 shadow-sm">
              <span className="flex h-2 w-2 rounded-full bg-teal-600 animate-ping mr-0.5" />
              <span>PRAGATHI LEARNSPACES PRIVATE LIMITED</span>
              <span className="text-slate-300 hidden sm:inline">•</span>
              <span className="text-slate-600 font-normal">Corporate AI &amp; Technology Education</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-slate-900 mb-4 leading-[1.08]">
              <span className="block text-brand-navy">{heading}</span>
              <span className="block text-2xl sm:text-3xl lg:text-4xl font-bold mt-2.5 text-gradient-teal">
                {tagline}
              </span>
            </h1>

            <p className="mt-5 text-base sm:text-lg text-slate-600 max-w-2xl mx-auto lg:mx-0 leading-relaxed">
              {description}
            </p>

            {/* Primary Enterprise & Admissions Actions */}
            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3.5">
              <button
                onClick={onOpenRegister}
                className="w-full sm:w-auto inline-flex items-center justify-center px-7 py-3.5 text-sm sm:text-base font-semibold text-white bg-gradient-to-r from-brand-navy via-slate-900 to-teal-700 hover:from-slate-900 hover:to-teal-600 rounded-xl shadow-card hover:shadow-elevated transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-teal-500/50 cursor-pointer"
              >
                <span>Join Batch Admissions</span>
                <ArrowRight className="ml-2 w-4 h-4" />
              </button>

              <a
                href="/register?tab=signup"
                className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3.5 text-sm sm:text-base font-semibold text-teal-900 hover:text-teal-950 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-xl shadow-subtle transition-all duration-200"
              >
                <span>Free Learner Account</span>
              </a>

              <a
                href="/courses"
                className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3.5 text-sm sm:text-base font-semibold text-slate-700 hover:text-teal-800 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl shadow-subtle transition-all duration-200"
              >
                <BookOpen className="mr-2 w-4 h-4 text-teal-600" />
                <span>Courses &amp; LMS</span>
              </a>
            </div>

            {/* 4 Architectural Trust Pillars */}
            <div className="mt-10 pt-8 border-t border-slate-200/80 grid grid-cols-2 sm:grid-cols-4 gap-3 text-left">
              <div className="p-3.5 rounded-xl bg-white/90 border border-slate-200/70 shadow-subtle">
                <div className="w-8 h-8 rounded-lg bg-teal-50 flex items-center justify-center text-teal-700 mb-2">
                  <Sparkles className="w-4 h-4" />
                </div>
                <h4 className="text-xs sm:text-sm font-bold text-slate-900">7-Module Core</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">Search, ML, Vision &amp; GenAI</p>
              </div>
              <div className="p-3.5 rounded-xl bg-white/90 border border-slate-200/70 shadow-subtle">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 flex items-center justify-center text-indigo-700 mb-2">
                  <Cpu className="w-4 h-4" />
                </div>
                <h4 className="text-xs sm:text-sm font-bold text-slate-900">Browser AI Labs</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">Live simulations, zero install</p>
              </div>
              <div className="p-3.5 rounded-xl bg-white/90 border border-slate-200/70 shadow-subtle">
                <div className="w-8 h-8 rounded-lg bg-sky-50 flex items-center justify-center text-sky-700 mb-2">
                  <Compass className="w-4 h-4" />
                </div>
                <h4 className="text-xs sm:text-sm font-bold text-slate-900">Career Internships</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">Fellowships &amp; capstones</p>
              </div>
              <div className="p-3.5 rounded-xl bg-white/90 border border-slate-200/70 shadow-subtle">
                <div className="w-8 h-8 rounded-lg bg-slate-100 flex items-center justify-center text-slate-800 mb-2">
                  <Shield className="w-4 h-4" />
                </div>
                <h4 className="text-xs sm:text-sm font-bold text-slate-900">Verified Registry</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">Tamper-resistant credentials</p>
              </div>
            </div>
          </div>

          {/* Right Enterprise Platform Blueprint Card */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl bg-gradient-to-br from-brand-navy via-slate-900 to-teal-950 text-white p-6 sm:p-8 shadow-elevated border border-slate-800 space-y-5">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-teal-300 block">
                    Unified Learning Ecosystem
                  </span>
                  <h2 className="text-lg font-extrabold text-white mt-0.5">
                    Enterprise Portal Suite
                  </h2>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[11px] font-bold">
                  Multi-Role RBAC
                </span>
              </div>

              <div className="space-y-3 text-xs">
                <a href="/courses" className="block p-3.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 transition">
                  <div className="flex items-center justify-between font-bold text-white">
                    <span>01. Online Courses &amp; Open LMS</span>
                    <ArrowRight className="w-3.5 h-3.5 text-teal-300" />
                  </div>
                  <p className="text-slate-300 mt-1">Self-paced tracks with Email OTP learner profiles.</p>
                </a>

                <a href="/partnerships" className="block p-3.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 transition">
                  <div className="flex items-center justify-between font-bold text-white">
                    <span>02. School Partnerships &amp; Faculty Hub</span>
                    <ArrowRight className="w-3.5 h-3.5 text-teal-300" />
                  </div>
                  <p className="text-slate-300 mt-1">Turnkey curriculum, attendance &amp; grading tools.</p>
                </a>

                <a href="/login?role=PARENT" className="block p-3.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 transition">
                  <div className="flex items-center justify-between font-bold text-white">
                    <span>03. Family &amp; Guardian Portal</span>
                    <ArrowRight className="w-3.5 h-3.5 text-teal-300" />
                  </div>
                  <p className="text-slate-300 mt-1">Transparent attendance, receipts &amp; milestones.</p>
                </a>

                <a href="/internships" className="block p-3.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 transition">
                  <div className="flex items-center justify-between font-bold text-white">
                    <span>04. Projects &amp; Internship Pathways</span>
                    <ArrowRight className="w-3.5 h-3.5 text-teal-300" />
                  </div>
                  <p className="text-slate-300 mt-1">Applied capstones &amp; structured fellowships.</p>
                </a>
              </div>

              <div className="pt-2 flex items-center justify-between text-[11px] text-slate-300 border-t border-white/10">
                <a href="/verify-certificate" className="hover:text-teal-300 font-semibold underline">
                  Verify Certificate ID
                </a>
                <a href="/playground" className="text-teal-300 hover:text-teal-200 font-bold">
                  Launch AI Playground →
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
