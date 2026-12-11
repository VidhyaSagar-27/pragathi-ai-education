'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import PageHeaderNav from '@/components/PageHeaderNav';
import {
  BookOpen,
  Clock,
  CheckCircle2,
  Circle,
  Sparkles,
  ArrowRight,
  Layers,
  Lock,
  PlayCircle,
  ShieldCheck,
} from 'lucide-react';

export default function CoursesPage() {
  const [courses, setCourses] = useState<any[]>([]);
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [user, setUser] = useState<any>(null);
  const [activeCourseId, setActiveCourseId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [savingLesson, setSavingLesson] = useState<string | null>(null);
  const [notice, setNotice] = useState<string>('');

  const loadData = async () => {
    try {
      const [coursesRes, meRes] = await Promise.all([
        fetch(`/api/courses?_t=${Date.now()}`, { cache: 'no-store' }).then((r) => r.json()),
        fetch('/api/auth/me').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      ]);
      const list = coursesRes.courses || [];
      setCourses(list);
      setEnrollments(coursesRes.enrollments || []);
      if (list.length > 0 && !activeCourseId) {
        setActiveCourseId(list[0].id);
      }
      if (meRes?.authenticated) {
        setUser(meRes.user);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleLesson = async (courseId: string, lessonId: string, currentlyCompleted: boolean) => {
    if (!user) {
      window.location.href = '/register?tab=signup';
      return;
    }
    setSavingLesson(lessonId);
    setNotice('');
    try {
      const res = await fetch('/api/courses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseId, lessonId, completed: !currentlyCompleted }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not update lesson progress');
      setEnrollments((prev) => {
        const filtered = prev.filter((e) => e.courseId !== courseId);
        return [...filtered, data.enrollment];
      });
      setNotice(`Saved progress (${data.enrollment.progressPercent}% complete).`);
    } catch (err: any) {
      setNotice(err.message || 'Progress update failed.');
    } finally {
      setSavingLesson(null);
    }
  };

  const activeCourse = courses.find((c) => c.id === activeCourseId) || courses[0];
  const activeEnrollment = enrollments.find((e) => e.courseId === activeCourse?.id);
  const completedSet = new Set<string>(activeEnrollment?.completedLessonIds || []);

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <Navbar />

      <main className="flex-grow">
        {/* Hero */}
        <section className="bg-gradient-to-br from-brand-navy via-slate-900 to-teal-950 text-white py-12 sm:py-16 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto space-y-6">
            <PageHeaderNav
              variant="dark"
              breadcrumbs={[{ label: 'Online Courses' }]}
            />
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
              <div className="max-w-2xl space-y-4">
                <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-teal-500/15 border border-teal-400/30 text-teal-300 text-xs font-bold uppercase tracking-wider">
                  <BookOpen className="w-4 h-4" />
                  <span>Pragathi Learnspaces Online Learning</span>
                </div>
                <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white leading-tight">
                  Structured Online Courses
                </h1>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  Explore approved self-paced learning modules curated by PRAGATHI LEARNSPACES PRIVATE LIMITED. Verify a learner account to save progress — completely separate from instructor-led school batches.
                </p>
              </div>

              <div className="bg-white/10 border border-white/15 backdrop-blur-xs rounded-2xl p-6 max-w-sm space-y-3">
                <div className="flex items-center space-x-2 text-xs font-bold text-teal-300 uppercase">
                  <ShieldCheck className="w-4 h-4" />
                  <span>{user ? `Signed in as ${user.name}` : 'Learner Account Track'}</span>
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">
                  {user
                    ? `Account Role: ${user.role}. Your completed lesson checkpoints are saved safely in your account.`
                    : 'Create an Email-verified learner account to save course progress independently of school batch admissions.'}
                </p>
                <div className="flex flex-wrap gap-2 pt-1">
                  {user ? (
                    <Link
                      href={user.role === 'LEARNER' ? '/learner' : user.role === 'STUDENT' ? '/student' : user.role === 'INSTRUCTOR' ? '/instructor' : user.role === 'PARENT' ? '/parent' : '/admin'}
                      className="px-4 py-2 bg-teal-400 hover:bg-teal-300 text-slate-950 rounded-xl text-xs font-bold transition"
                    >
                      Open My Dashboard
                    </Link>
                  ) : (
                    <Link
                      href="/register?tab=signup"
                      className="px-4 py-2 bg-teal-400 hover:bg-teal-300 text-slate-950 rounded-xl text-xs font-bold transition inline-flex items-center space-x-1.5"
                    >
                      <span>Create Learner Account</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Course Selector + Lesson Player */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          {loading ? (
            <div className="flex justify-center py-16">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-teal-600" />
            </div>
          ) : courses.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-8 sm:p-12 text-center max-w-2xl mx-auto space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-teal-50 text-teal-700 border border-teal-100 flex items-center justify-center mx-auto">
                <BookOpen className="w-7 h-7" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                No Online Courses Published Yet
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Online course programs will appear here once reviewed and published by PRAGATHI LEARNSPACES PRIVATE LIMITED. In the meantime, you can explore the 7-module foundation syllabus or practice in the interactive playground.
              </p>
              <div className="pt-2 flex flex-wrap justify-center gap-3">
                <Link
                  href="/curriculum"
                  className="px-5 py-2.5 bg-brand-navy hover:bg-slate-900 text-white rounded-xl text-xs font-bold transition"
                >
                  Explore 7-Module Syllabus
                </Link>
                <Link
                  href="/playground"
                  className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-bold transition"
                >
                  Open AI Playground
                </Link>
                <Link
                  href="/contact"
                  className="px-5 py-2.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-bold transition"
                >
                  Contact Office
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid lg:grid-cols-12 gap-8 items-start">
              {/* Left Course Cards */}
              <div className="lg:col-span-5 space-y-4">
                <h2 className="text-sm font-black uppercase tracking-wider text-slate-500">
                  Published Tracks ({courses.length})
                </h2>
                {courses.map((course) => {
                  const enr = enrollments.find((e) => e.courseId === course.id);
                  const isActive = activeCourse?.id === course.id;
                  return (
                    <button
                      key={course.id}
                      type="button"
                      onClick={() => setActiveCourseId(course.id)}
                      className={`w-full text-left p-5 rounded-2xl border transition cursor-pointer ${
                        isActive
                          ? 'bg-white border-teal-600 shadow-card ring-2 ring-teal-500/15'
                          : 'bg-white/80 border-slate-200 hover:border-teal-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-teal-800 border border-teal-200">
                          {course.category}
                        </span>
                        <span className="text-[11px] font-semibold text-slate-500">{course.level}</span>
                      </div>
                      <h3 className="font-bold text-slate-900 text-base">{course.title}</h3>
                      <p className="text-xs text-slate-500 mt-1 line-clamp-2">{course.subtitle}</p>
                      <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                        <span className="inline-flex items-center space-x-1 text-slate-500">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{course.durationLabel}</span>
                        </span>
                        {enr ? (
                          <span className="font-bold text-emerald-700">{enr.progressPercent}% complete</span>
                        ) : (
                          <span className="font-semibold text-teal-700">Open Track</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Right Interactive Syllabus & Lesson Checklist */}
              {activeCourse && (
                <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
                  <div className="space-y-2 border-b border-slate-100 pb-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-teal-700 uppercase tracking-wider flex items-center space-x-1.5">
                        <Layers className="w-4 h-4" />
                        <span>{activeCourse.category} • {activeCourse.level}</span>
                      </span>
                      <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                        {activeEnrollment ? `${activeEnrollment.progressPercent}% Completed` : '0% Completed'}
                      </span>
                    </div>
                    <h2 className="text-2xl font-black text-slate-900">{activeCourse.title}</h2>
                    <p className="text-sm text-slate-600 leading-relaxed">{activeCourse.subtitle}</p>

                    <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden mt-3">
                      <div
                        className="h-full bg-gradient-to-r from-teal-500 to-emerald-500 transition-all duration-300"
                        style={{ width: `${Math.max(4, activeEnrollment?.progressPercent || 0)}%` }}
                      />
                    </div>
                  </div>

                  {notice && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                      {notice}
                    </div>
                  )}

                  <div className="space-y-4">
                    {(activeCourse.lessons || []).map((lesson: any, idx: number) => {
                      const isDone = completedSet.has(lesson.id);
                      return (
                        <div
                          key={lesson.id}
                          className={`p-4 sm:p-5 rounded-2xl border transition ${
                            isDone ? 'bg-emerald-50/40 border-emerald-200' : 'bg-slate-50/80 border-slate-200'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-4">
                            <div className="space-y-1.5">
                              <div className="flex items-center space-x-2 text-xs font-bold text-slate-500">
                                <span>Lesson 0{idx + 1}</span>
                                <span>•</span>
                                <span>{lesson.durationMinutes} mins</span>
                              </div>
                              <h3 className="text-sm sm:text-base font-bold text-slate-900">{lesson.title}</h3>
                              <p className="text-xs text-slate-600 leading-relaxed">{lesson.summary}</p>
                              <div className="pt-1.5 text-xs text-teal-800 font-medium">
                                <strong>Key Takeaway:</strong> {lesson.keyTakeaway}
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={savingLesson === lesson.id}
                              onClick={() => toggleLesson(activeCourse.id, lesson.id, isDone)}
                              className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition cursor-pointer ${
                                isDone
                                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                  : 'bg-white border border-slate-300 text-slate-700 hover:border-teal-600 hover:text-teal-800'
                              }`}
                            >
                              {isDone ? (
                                <CheckCircle2 className="w-4 h-4" />
                              ) : user ? (
                                <Circle className="w-4 h-4" />
                              ) : (
                                <Lock className="w-3.5 h-3.5" />
                              )}
                              <span>{isDone ? 'Completed' : user ? 'Mark Done' : 'Sign In to Track'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <Link
                      href="/playground"
                      className="inline-flex items-center space-x-2 px-4 py-2.5 bg-brand-navy hover:bg-slate-900 text-white rounded-xl text-xs font-bold transition"
                    >
                      <PlayCircle className="w-4 h-4 text-teal-300" />
                      <span>Practice in Interactive AI Playground</span>
                    </Link>

                    <Link
                      href="/register"
                      className="inline-flex items-center space-x-1.5 text-xs font-bold text-teal-700 hover:text-teal-900"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Need Instructor-Led School Batch? Apply for Admissions</span>
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
