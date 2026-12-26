'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import PageHeaderNav from '@/components/PageHeaderNav';
import {
  BookOpen,
  Sparkles,
  CheckCircle2,
  ArrowRight,
  Zap,
  Briefcase,
  Cpu,
  ShieldCheck,
  LogOut,
  GraduationCap,
} from 'lucide-react';

export default function LearnerDashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [courses, setCourses] = useState<any[]>([]);
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch('/api/auth/me').then((r) => (r.ok ? r.json() : null)),
      fetch(`/api/courses?_t=${Date.now()}`, { cache: 'no-store' }).then((r) => r.json()),
    ])
      .then(([me, crs]) => {
        if (!me?.authenticated) {
          router.push('/login?callbackUrl=/learner');
          return;
        }
        setUser(me.user);
        setCourses(crs.courses || []);
        setEnrollments(crs.enrollments || []);
      })
      .finally(() => setLoading(false));
  }, [router]);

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

  const completedCourses = enrollments.filter((e) => e.progressPercent >= 100).length;
  const avgProgress =
    enrollments.length > 0
      ? Math.round(enrollments.reduce((s, e) => s + (e.progressPercent || 0), 0) / enrollments.length)
      : 0;

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 pt-16">
      <Navbar />
      <PageHeaderNav
        dashboardHref="/learner"
        dashboardLabel="Learner Dashboard"
        breadcrumbs={[{ label: 'Open Learner Portal' }]}
      />

      <main className="flex-grow w-full">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
        {/* Top Personalized Banner */}
        <div className="rounded-3xl bg-gradient-to-r from-brand-navy via-slate-900 to-teal-900 text-white p-6 sm:p-10 shadow-elevated flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-teal-500/20 text-teal-300 text-xs font-bold border border-teal-400/30">
                Open Learner Portal
              </span>
              {user?.emailVerified && (
                <span className="px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold border border-emerald-400/30 inline-flex items-center space-x-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Email Verified</span>
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-white">
              Welcome, {user?.name || 'Learner'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Your open Pragathi Learnspaces account gives you direct access to self-paced courses, AI Playground labs, capstone showcase submissions, and career fellowships. Paid school cohorts remain separately managed via formal Admissions approval.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/courses"
              className="px-5 py-2.5 bg-teal-400 hover:bg-teal-300 text-slate-950 font-bold rounded-xl text-xs sm:text-sm transition inline-flex items-center space-x-2"
            >
              <BookOpen className="w-4 h-4" />
              <span>Browse Online Courses</span>
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white font-semibold rounded-xl text-xs sm:text-sm border border-white/20 transition inline-flex items-center space-x-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <span className="text-xs font-semibold text-slate-500">Available Open Courses</span>
            <p className="text-3xl font-black text-slate-900 mt-1">{courses.length}</p>
            <span className="text-[11px] text-teal-700 font-semibold">Self-paced tracks</span>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <span className="text-xs font-semibold text-slate-500">Active Enrollments</span>
            <p className="text-3xl font-black text-slate-900 mt-1">{enrollments.length}</p>
            <span className="text-[11px] text-indigo-700 font-semibold">{completedCourses} Completed</span>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <span className="text-xs font-semibold text-slate-500">Average Progress</span>
            <p className="text-3xl font-black text-emerald-700 mt-1">{avgProgress}%</p>
            <span className="text-[11px] text-slate-500">Saved to your profile</span>
          </div>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
            <span className="text-xs font-semibold text-slate-500">Batch Status</span>
            <p className="text-base font-black text-slate-900 mt-2">Open Learner Track</p>
            <Link href="/register?tab=register" className="text-[11px] text-teal-700 font-bold hover:underline">
              Apply for School Cohort →
            </Link>
          </div>
        </div>

        {/* Open Course Progress Cards */}
        <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-black text-slate-900">Your Online Learning Tracks</h2>
              <p className="text-xs text-slate-500 mt-0.5">Pick up where you left off across self-paced modules.</p>
            </div>
            <Link href="/courses" className="text-xs font-bold text-teal-700 hover:underline inline-flex items-center space-x-1">
              <span>Full Course Catalog</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {courses.map((c) => {
              const enr = enrollments.find((e) => e.courseId === c.id);
              const pct = enr?.progressPercent || 0;
              return (
                <div key={c.id} className="p-5 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 font-bold">
                      {c.category}
                    </span>
                    <span className="font-mono font-bold text-slate-700">{pct}%</span>
                  </div>
                  <h3 className="font-bold text-slate-900 text-base">{c.title}</h3>
                  <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-teal-500 to-emerald-500"
                      style={{ width: `${Math.max(4, pct)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between pt-1 text-xs">
                    <span className="text-slate-500">{c.durationLabel}</span>
                    <Link href="/courses" className="font-bold text-teal-700 hover:underline inline-flex items-center space-x-1">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{pct > 0 ? 'Continue Lessons' : 'Start Learning'}</span>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Ecosystem Shortcuts */}
        <div className="grid md:grid-cols-3 gap-5">
          <Link href="/playground" className="bg-white p-6 rounded-2xl border border-slate-200 hover:border-teal-500 transition space-y-2">
            <Zap className="w-6 h-6 text-amber-500" />
            <h3 className="font-bold text-slate-900">AI Playground Labs</h3>
            <p className="text-xs text-slate-500">Experiment live with neurons, prompt workflows, and vision filters.</p>
          </Link>
          <Link href="/projects" className="bg-white p-6 rounded-2xl border border-slate-200 hover:border-teal-500 transition space-y-2">
            <Cpu className="w-6 h-6 text-teal-600" />
            <h3 className="font-bold text-slate-900">Project Showcase</h3>
            <p className="text-xs text-slate-500">Publish capstone demos and inspect peer AI implementations.</p>
          </Link>
          <Link href="/internships" className="bg-white p-6 rounded-2xl border border-slate-200 hover:border-teal-500 transition space-y-2">
            <Briefcase className="w-6 h-6 text-indigo-600" />
            <h3 className="font-bold text-slate-900">Internships &amp; Careers</h3>
            <p className="text-xs text-slate-500">Apply for AI teaching fellowships and engineering roles.</p>
          </Link>
        </div>

        <div className="bg-teal-50 border border-teal-200 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start space-x-3">
            <GraduationCap className="w-6 h-6 text-teal-700 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-bold text-slate-900">Looking for Official Instructor-Led School Cohort Access?</h4>
              <p className="text-xs text-slate-600 mt-0.5">
                Paid foundation batch seats require explicit formal application review and administrator approval.
              </p>
            </div>
          </div>
          <Link
            href="/register?tab=register"
            className="px-4 py-2.5 bg-teal-700 hover:bg-teal-800 text-white rounded-xl text-xs font-bold shrink-0 inline-flex items-center space-x-1.5"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Submit Batch Admissions Form</span>
          </Link>
        </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
