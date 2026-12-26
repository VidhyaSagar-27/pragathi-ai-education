'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  FileQuestion,
  ClipboardList,
  Video,
  Award,
  Bell,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  Zap,
  ShieldCheck,
  Trophy,
  Flame,
  Star,
  Lock,
  Key,
  ShieldAlert,
  CalendarCheck,
  CreditCard,
  AlertTriangle,
  Receipt,
  QrCode,
  Printer,
  X,
  Copy,
  Check,
} from 'lucide-react';

export default function StudentDashboardPage() {
  const [data, setData] = useState<{
    user: any;
    materials: any[];
    videos: any[];
    quizzes: any[];
    submissions: any[];
    announcements: any[];
    certificates: any[];
  }>({
    user: null,
    materials: [],
    videos: [],
    quizzes: [],
    submissions: [],
    announcements: [],
    certificates: [],
  });

  const [records, setRecords] = useState<{
    attendance: any;
    fees: any;
  } | null>(null);

  const [loading, setLoading] = useState(true);

  // Student Fee UPI & Receipt View State
  const [studentUpiModalOpen, setStudentUpiModalOpen] = useState(false);
  const [studentReceiptsModalOpen, setStudentReceiptsModalOpen] = useState(false);
  const [activeStudentReceipt, setActiveStudentReceipt] = useState<any>(null);
  const [copiedStudentUpi, setCopiedStudentUpi] = useState(false);

  // Forced First-Login Password Change State
  const [changePwModalOpen, setChangePwModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwSubmitting, setPwSubmitting] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch('/api/auth/me?t=' + Date.now()).then((r) => r.json()),
      fetch('/api/content/materials?t=' + Date.now()).then((r) => r.json()),
      fetch('/api/content/videos?t=' + Date.now()).then((r) => r.json()),
      fetch('/api/content/quizzes?t=' + Date.now()).then((r) => r.json()),
      fetch('/api/student/submissions?t=' + Date.now()).then((r) => r.json()),
      fetch('/api/content/announcements?t=' + Date.now()).then((r) => r.json()),
      fetch('/api/student/certificates?t=' + Date.now()).then((r) => r.json()).catch(() => ({ certificates: [] })),
      fetch('/api/student/records?t=' + Date.now()).then((r) => r.json()).catch(() => null),
    ])
      .then(([me, mat, vid, qz, sub, anc, cert, recs]) => {
        setData({
          user: me.user,
          materials: mat.materials || [],
          videos: vid.videos || [],
          quizzes: qz.quizzes || [],
          submissions: sub.submissions || [],
          announcements: anc.announcements || [],
          certificates: cert.certificates || [],
        });
        if (recs && recs.attendance && recs.fees) {
          setRecords(recs);
        }
        if (me.user?.mustChangePassword) {
          setChangePwModalOpen(true);
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error('Error loading student dashboard data', err);
        setLoading(false);
      });
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-teal-600"></div>
      </div>
    );
  }

  const completedCount = data.submissions.length;
  const passedCount = data.submissions.filter((s) => s.passed).length;
  const averageScore =
    completedCount > 0
      ? Math.round(
          data.submissions.reduce((acc, curr) => acc + (curr.percentage || 0), 0) / completedCount
        )
      : 0;

  const curriculumProgressPercent = Math.min(100, Math.round((passedCount / 7) * 100));
  const attemptedQuizIds = new Set(data.submissions.map((s) => s.quizId));
  const nextRecommendedQuiz = (data.quizzes || []).find((q) => !attemptedQuizIds.has(q.id));
  const emailVerified = Boolean(data.user?.emailVerified);

  const badges = [
    {
      id: 'pioneer',
      name: 'AI Pioneer',
      desc: 'Enrolled in Foundation Program',
      icon: Sparkles,
      color: 'bg-teal-50 text-teal-700 border-teal-200',
      unlocked: true,
    },
    {
      id: 'quiz_ace',
      name: 'Exam Ace',
      desc: 'Passed first module exam',
      icon: Trophy,
      color: 'bg-amber-50 text-amber-700 border-amber-200',
      unlocked: passedCount >= 1,
    },
    {
      id: 'neural_scholar',
      name: 'Neural Scholar',
      desc: 'Achieved 80%+ exam score',
      icon: Star,
      color: 'bg-indigo-50 text-indigo-700 border-indigo-200',
      unlocked: averageScore >= 80,
    },
    {
      id: 'certified',
      name: 'Certified Innovator',
      desc: 'Earned official credential',
      icon: Award,
      color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      unlocked: data.certificates.length > 0 || passedCount >= 1,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Welcome Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-brand-navy via-slate-900 to-teal-900 text-white p-6 sm:p-10 shadow-elevated">
        <div className="relative z-10 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-teal-500/20 text-teal-300 text-xs font-semibold border border-teal-500/30">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>Pragathi Learnspaces Foundation Program</span>
            </div>

            {(data.user?.rollNumber || data.user?.studentDetails?.rollNumber || data.user?.studentDetails?.studentId) && (
              <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-teal-400 text-slate-950 text-xs font-black font-mono shadow-xs">
                <span>Roll No: {data.user.rollNumber || data.user.studentDetails?.rollNumber || data.user.studentDetails?.studentId}</span>
              </div>
            )}

            {data.user?.studentDetails?.classGrade && (
              <div className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full bg-white/10 text-slate-200 text-xs font-semibold border border-white/20">
                <span>Grade {data.user.studentDetails.classGrade}</span>
              </div>
            )}
          </div>

          <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
            Welcome back, {data.user?.name || 'Student'}!
          </h1>
          <p className="text-slate-300 text-xs sm:text-sm mt-2 leading-relaxed max-w-2xl">
            You are enrolled in the official 7-module AI curriculum. Track your progress, launch interactive AI simulations, and earn verified certificates.
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/student/modules"
              className="inline-flex items-center space-x-2 px-4 py-2.5 bg-teal-500 hover:bg-teal-400 text-slate-950 rounded-xl text-xs sm:text-sm font-bold transition shadow-xs"
            >
              <BookOpen className="w-4 h-4" />
              <span>Explore 7 Modules</span>
            </Link>

            <Link
              href="/student/quizzes"
              className="inline-flex items-center space-x-2 px-4 py-2.5 bg-white/15 hover:bg-white/25 text-white rounded-xl text-xs sm:text-sm font-bold transition border border-white/20"
            >
              <FileQuestion className="w-4 h-4 text-teal-300" />
              <span>Take Assessment</span>
            </Link>

            <Link
              href="/student/playground"
              className="inline-flex items-center space-x-2 px-4 py-2.5 bg-white/15 hover:bg-white/25 text-white rounded-xl text-xs sm:text-sm font-bold transition border border-white/20"
            >
              <Zap className="w-4 h-4 text-amber-300" />
              <span>AI Playground Lab</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Curriculum Mastery Progress Bar & Personalized Next Step */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center space-x-2">
            <Flame className="w-5 h-5 text-amber-500" />
            <h3 className="text-sm font-black text-slate-900 uppercase tracking-wide">
              Curriculum Mastery Progress
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                emailVerified
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border border-amber-200'
              }`}
            >
              {emailVerified ? 'Email Verified ✓' : 'Email Verification Recommended'}
            </span>
            <span className="text-xs font-black text-teal-700 font-mono">
              {passedCount} / 7 Modules Completed ({curriculumProgressPercent}%)
            </span>
          </div>
        </div>

        <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-teal-500 to-emerald-500 rounded-full transition-all duration-500"
            style={{ width: `${Math.max(5, curriculumProgressPercent)}%` }}
          />
        </div>

        <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <p className="text-slate-600">
            <strong className="text-slate-900">Recommended Next Step:</strong>{' '}
            {nextRecommendedQuiz
              ? `Attempt "${nextRecommendedQuiz.title}" to advance your assessment score.`
              : `Review study modules, explore AI Playground simulations, or download your certificates.`}
          </p>
          <Link
            href={nextRecommendedQuiz ? '/student/quizzes' : '/student/playground'}
            className="inline-flex items-center space-x-1 font-bold text-teal-700 hover:text-teal-900 shrink-0"
          >
            <span>{nextRecommendedQuiz ? 'Start Recommended Quiz' : 'Launch AI Playground'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Attendance & Fees Overview Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
        {/* Attendance Card */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <div className="p-2 bg-teal-50 text-teal-700 rounded-xl">
                  <CalendarCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Class Attendance</h3>
                  <p className="text-[11px] text-slate-500">Official classroom session tracking</p>
                </div>
              </div>
              {records?.attendance?.percentage !== null && records?.attendance?.percentage !== undefined ? (
                <span className={`px-2.5 py-1 rounded-full text-xs font-black ${
                  records.attendance.percentage >= 75
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-rose-100 text-rose-800'
                }`}>
                  {records.attendance.percentage}% Rate
                </span>
              ) : (
                <span className="text-xs text-slate-400 font-medium">New Batch</span>
              )}
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 bg-slate-50 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-slate-400">Classes Held</span>
                <p className="text-lg font-black text-slate-800 mt-0.5">{records?.attendance?.totalClasses ?? 0}</p>
              </div>
              <div className="p-2.5 bg-emerald-50 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-emerald-700">Present</span>
                <p className="text-lg font-black text-emerald-700 mt-0.5">{records?.attendance?.presentCount ?? 0}</p>
              </div>
              <div className="p-2.5 bg-rose-50 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-rose-700">Absent</span>
                <p className="text-lg font-black text-rose-700 mt-0.5">{records?.attendance?.absentCount ?? 0}</p>
              </div>
            </div>

            {records?.attendance?.percentage !== null && records?.attendance?.percentage !== undefined && records.attendance.percentage < 75 && (
              <div className="mt-3 p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center space-x-1.5 font-medium">
                <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                <span>Attendance warning: Below 75% standard threshold</span>
              </div>
            )}
          </div>
          <p className="text-[11px] text-slate-400 mt-4 text-right">Updated per class session</p>
        </div>

        {/* Fees & Payment Card */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <div className="p-2 bg-indigo-50 text-indigo-700 rounded-xl">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">Fee & Payment Status</h3>
                  <p className="text-[11px] text-slate-500">Foundation program enrollment fees</p>
                </div>
              </div>
              <span className={`px-2.5 py-1 rounded-full text-xs font-black ${
                records?.fees?.status === 'PAID'
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                  : records?.fees?.status === 'PARTIALLY_PAID'
                  ? 'bg-amber-100 text-amber-800 border border-amber-200'
                  : 'bg-rose-100 text-rose-800 border border-rose-200'
              }`}>
                {records?.fees?.status === 'PAID'
                  ? 'PAID IN FULL'
                  : records?.fees?.status === 'PARTIALLY_PAID'
                  ? 'PARTIALLY PAID'
                  : 'PENDING'}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 bg-slate-50 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-slate-400">Total Program Fee</span>
                <p className="text-lg font-black text-slate-800 mt-0.5">
                  ₹{(records?.fees?.totalFee ?? 1350).toLocaleString('en-IN')}
                </p>
                {(records?.fees?.concessionAmount ?? 0) > 0 && (
                  <span className="text-[10px] font-bold text-amber-700 block mt-0.5">
                    -₹{records?.fees?.concessionAmount} disc.
                  </span>
                )}
              </div>
              <div className="p-2.5 bg-emerald-50 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-emerald-700">Amount Paid</span>
                <p className="text-lg font-black text-emerald-700 mt-0.5">
                  ₹{(records?.fees?.amountPaid ?? 0).toLocaleString('en-IN')}
                </p>
              </div>
              <div className="p-2.5 bg-rose-50 rounded-xl">
                <span className="text-[10px] uppercase font-bold text-rose-700">Balance Pending</span>
                <p className="text-lg font-black text-rose-700 mt-0.5">
                  ₹{(records?.fees?.amountPending ?? 1350).toLocaleString('en-IN')}
                </p>
              </div>
            </div>

            {/* Quick Action Buttons */}
            <div className="flex items-center gap-2 mt-4">
              {(records?.fees?.amountPending ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={() => setStudentUpiModalOpen(true)}
                  className="flex-1 py-2 px-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 shadow-2xs cursor-pointer"
                >
                  <QrCode className="w-4 h-4" />
                  <span>Pay via UPI QR</span>
                </button>
              )}

              {records?.fees?.payments && records.fees.payments.length > 0 && (
                <button
                  type="button"
                  onClick={() => setStudentReceiptsModalOpen(true)}
                  className="py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1.5 cursor-pointer"
                >
                  <Receipt className="w-4 h-4 text-teal-600" />
                  <span>Receipts ({records.fees.payments.length})</span>
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <span className="text-slate-500 font-medium">
              {records?.fees?.lastPaymentDate
                ? `Last payment: ${records.fees.lastPaymentDate}`
                : 'No payments recorded'}
            </span>
            <span className="font-bold text-teal-700">Official Pragathi Learnspaces Student</span>
          </div>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Core Modules</span>
            <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">7</p>
          <p className="text-[11px] text-teal-700 mt-1 font-semibold">Handwritten Syllabus</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Study Materials</span>
            <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-700 flex items-center justify-center">
              <ClipboardList className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">{data.materials.length}</p>
          <p className="text-[11px] text-slate-500 mt-1 font-medium">Notes & Datasets</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Exam Attempts</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
              <FileQuestion className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">{completedCount}</p>
          <p className="text-[11px] text-emerald-700 mt-1 font-bold">{passedCount} Passed</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 uppercase">Average Score</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-2">
            {completedCount > 0 ? `${averageScore}%` : '—'}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 font-medium">Auto-Graded Performance</p>
        </div>
      </div>

      {/* Gamified Achievement Badges */}
      <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Trophy className="w-5 h-5 text-amber-500" />
            <h3 className="text-base font-black text-slate-900">Student Achievement Badges</h3>
          </div>
          <span className="text-xs text-slate-400 font-semibold">Earn badges as you master AI</span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {badges.map((b) => {
            const Icon = b.icon;
            return (
              <div
                key={b.id}
                className={`p-4 rounded-2xl border flex flex-col items-center text-center transition ${
                  b.unlocked ? b.color : 'bg-slate-50 border-slate-200 opacity-45'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-white/80 shadow-xs flex items-center justify-center mb-2">
                  <Icon className="w-5 h-5" />
                </div>
                <h4 className="font-bold text-xs text-slate-900">{b.name}</h4>
                <p className="text-[10px] text-slate-500 mt-0.5">{b.desc}</p>
                <span
                  className={`mt-2 text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                    b.unlocked ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  {b.unlocked ? 'Unlocked' : 'In Progress'}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Announcements if any */}
      {data.announcements.length > 0 && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center space-x-2 text-slate-900 font-bold text-base mb-4">
            <Bell className="w-5 h-5 text-teal-600" />
            <h3>Latest Announcements</h3>
          </div>
          <div className="space-y-3">
            {data.announcements.map((anc) => (
              <div key={anc.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between mb-1">
                  <h4 className="text-sm font-bold text-slate-900">{anc.title}</h4>
                  <span className="text-[11px] text-slate-400 font-mono">
                    {new Date(anc.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{anc.message}</p>
                <div className="mt-2 text-[11px] text-teal-700 font-medium">Posted by {anc.authorName}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick Launch Cards */}
      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between hover:border-slate-300 transition">
          <div>
            <div className="w-10 h-10 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center mb-3">
              <BookOpen className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900">7 Foundation Syllabus Modules</h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Browse module topics, learning outcomes, and assigned reading materials.
            </p>
          </div>
          <div className="mt-5 pt-4 border-t border-slate-100">
            <Link
              href="/student/modules"
              className="inline-flex items-center space-x-1.5 text-xs font-bold text-teal-700 hover:text-teal-900"
            >
              <span>View Curriculum</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between hover:border-slate-300 transition">
          <div>
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center mb-3">
              <FileQuestion className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Interactive Quiz Challenges</h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Test your understanding with multi-mode questions, timer, and instant scorecards.
            </p>
          </div>
          <div className="mt-5 pt-4 border-t border-slate-100">
            <Link
              href="/student/quizzes"
              className="inline-flex items-center space-x-1.5 text-xs font-bold text-indigo-700 hover:text-indigo-900"
            >
              <span>Launch Quiz Center</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between hover:border-slate-300 transition">
          <div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center mb-3">
              <Zap className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Interactive AI Playground</h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Simulate neural networks, test prompt sampling temperatures, and explore image convolutions.
            </p>
          </div>
          <div className="mt-5 pt-4 border-t border-slate-100">
            <Link
              href="/student/playground"
              className="inline-flex items-center space-x-1.5 text-xs font-bold text-amber-700 hover:text-amber-900"
            >
              <span>Open AI Playground</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between hover:border-slate-300 transition">
          <div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center mb-3">
              <Award className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900">Projects &amp; Innovation</h3>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              View your team, project progress, approved gallery, mentor feedback, and earned skills.
            </p>
          </div>
          <div className="mt-5 pt-4 border-t border-slate-100">
            <Link
              href="/student/projects"
              className="inline-flex items-center space-x-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-900"
            >
              <span>Open My Project</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* Forced First-Login Password Change Modal */}
      {changePwModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-xs">
          <div className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-teal-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-4 bg-gradient-to-r from-teal-700 to-slate-900 text-white">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-lg bg-teal-500/20 flex items-center justify-center border border-teal-400/30">
                  <Key className="w-4 h-4 text-teal-300" />
                </div>
                <div>
                  <h3 className="text-base font-bold">Create Your Secure Password</h3>
                  <p className="text-xs text-teal-200">First-time student security setup</p>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-3.5 bg-teal-50 border border-teal-200 rounded-xl text-teal-900 text-xs leading-relaxed">
                Welcome to <strong>Pragathi Learnspaces</strong>! For your account security, please create a new personal password to replace your registered mobile number.
              </div>

              {pwSuccess ? (
                <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-bold flex items-center space-x-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <span>Password updated successfully! Welcome to your student portal.</span>
                </div>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (newPassword.length < 6) {
                      setPwError('Password must be at least 6 characters.');
                      return;
                    }
                    if (newPassword !== confirmPassword) {
                      setPwError('Passwords do not match.');
                      return;
                    }
                    setPwSubmitting(true);
                    setPwError(null);
                    try {
                      const res = await fetch('/api/auth/profile', {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ password: newPassword }),
                      });
                      const json = await res.json();
                      if (!res.ok) throw new Error(json.error || 'Failed to update password');
                      setPwSuccess(true);
                      setData((prev) => ({
                        ...prev,
                        user: { ...prev.user, mustChangePassword: false },
                      }));
                      setTimeout(() => setChangePwModalOpen(false), 1500);
                    } catch (err: any) {
                      setPwError(err.message || 'Could not update password');
                    } finally {
                      setPwSubmitting(false);
                    }
                  }}
                  className="space-y-4"
                >
                  {pwError && (
                    <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs">
                      {pwError}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      New Password (minimum 6 characters) *
                    </label>
                    <input
                      type="password"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Confirm New Password *
                    </label>
                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={pwSubmitting}
                      className="w-full py-3 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs rounded-xl shadow-xs transition disabled:opacity-50 cursor-pointer"
                    >
                      {pwSubmitting ? 'Saving Password...' : 'Save Password & Continue'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* STUDENT UPI PAYMENT MODAL */}
      {studentUpiModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 text-center animate-scaleIn">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center space-x-2 text-left">
                <div className="p-2 bg-indigo-50 rounded-xl text-indigo-700">
                  <QrCode className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-slate-900">Scan & Pay via UPI</h3>
                  <p className="text-[11px] text-slate-500">Google Pay • PhonePe • Paytm</p>
                </div>
              </div>
              <button
                onClick={() => setStudentUpiModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=4&data=${encodeURIComponent(
                    `upi://pay?pa=9618611522@ybl&pn=${encodeURIComponent('PRAGATHI LEARNSPACES PRIVATE LIMITED')}&am=${records?.fees?.amountPending || 1350}&cu=INR&tn=${encodeURIComponent(`Fee for ${data.user?.name || 'Student'}`)}`
                  )}`}
                  alt="UPI QR Code"
                  className="w-48 h-48 mx-auto rounded-xl shadow-xs"
                />
                <div className="mt-2.5 text-base font-black text-slate-900">
                  Pending: ₹{(records?.fees?.amountPending || 1350).toLocaleString('en-IN')}
                </div>
                <p className="text-xs font-mono font-bold text-indigo-800">9618611522@ybl</p>
                <p className="text-[10px] text-slate-400 uppercase tracking-widest font-bold">
                  PRAGATHI LEARNSPACES PRIVATE LIMITED
                </p>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => {
                    const upiString = `upi://pay?pa=9618611522@ybl&pn=${encodeURIComponent('PRAGATHI LEARNSPACES PRIVATE LIMITED')}&am=${records?.fees?.amountPending || 1350}&cu=INR&tn=${encodeURIComponent(`Fee for ${data.user?.name || 'Student'}`)}`;
                    navigator.clipboard.writeText(upiString);
                    setCopiedStudentUpi(true);
                    setTimeout(() => setCopiedStudentUpi(false), 2000);
                  }}
                  className="flex-1 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition flex items-center justify-center space-x-1 cursor-pointer"
                >
                  {copiedStudentUpi ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedStudentUpi ? 'Copied!' : 'Copy UPI Link'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStudentUpiModalOpen(false)}
                  className="flex-1 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STUDENT RECEIPTS MODAL */}
      {studentReceiptsModalOpen && records?.fees?.payments && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 animate-scaleIn max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center space-x-2">
                <div className="p-2 bg-teal-50 rounded-xl text-teal-700">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Your Fee Receipts</h3>
                  <p className="text-xs text-slate-500">Official proof of payment records</p>
                </div>
              </div>
              <button
                onClick={() => setStudentReceiptsModalOpen(false)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5">
              {records?.fees?.payments?.map((p: any) => (
                <div
                  key={p.id}
                  className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center space-x-2">
                      <span className="font-mono text-xs font-black text-teal-800">
                        {p.receiptNumber || p.id}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                        {p.paymentMethod}
                      </span>
                    </div>
                    <p className="text-sm font-black text-slate-900 mt-1">
                      ₹{Number(p.amount).toLocaleString('en-IN')}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Paid on: {p.paymentDate}
                    </p>
                    {p.transactionId && (
                      <p className="text-[10px] font-mono text-slate-400 mt-0.5">
                        Ref: {p.transactionId}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveStudentReceipt(p);
                    }}
                    className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition flex items-center space-x-1 cursor-pointer shrink-0"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    <span>View</span>
                  </button>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100 mt-4">
              <button
                type="button"
                onClick={() => setStudentReceiptsModalOpen(false)}
                className="px-5 py-2 bg-slate-100 text-slate-700 text-xs font-bold rounded-xl hover:bg-slate-200 transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INDIVIDUAL PRINTABLE RECEIPT MODAL FOR STUDENT */}
      {activeStudentReceipt && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 animate-scaleIn">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4 no-print">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Official Fee Receipt
              </span>
              <button
                onClick={() => setActiveStudentReceipt(null)}
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 border-2 border-dashed border-slate-300 rounded-2xl bg-white space-y-4">
              <div className="text-center pb-4 border-b border-slate-200">
                <img
                  src="/images/logo.png"
                  alt="Pragathi Learnspaces"
                  className="h-12 w-auto mx-auto object-contain mb-1"
                />
                <h2 className="text-lg font-black text-slate-900 tracking-tight">PRAGATHI LEARNSPACES PRIVATE LIMITED</h2>
                <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">
                  Official Fee Payment Receipt
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold">Receipt Number</span>
                  <p className="font-mono font-bold text-slate-900">
                    {activeStudentReceipt.receiptNumber || activeStudentReceipt.id}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-slate-400 text-[10px] uppercase font-bold">Payment Date</span>
                  <p className="font-bold text-slate-900">{activeStudentReceipt.paymentDate}</p>
                </div>
                <div>
                  <span className="text-slate-400 text-[10px] uppercase font-bold">Student Name</span>
                  <p className="font-bold text-slate-900 text-sm">
                    {activeStudentReceipt.studentName || data.user?.name}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-slate-400 text-[10px] uppercase font-bold">Roll Number</span>
                  <p className="font-mono font-black text-teal-800 text-sm">
                    {activeStudentReceipt.studentRollNumber || data.user?.rollNumber}
                  </p>
                </div>
              </div>

              <div className="p-3.5 bg-teal-50/80 border border-teal-200 rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold text-teal-800 uppercase">Amount Paid</span>
                  <p className="text-xs text-teal-600 font-medium">
                    {activeStudentReceipt.paymentMethod} Payment
                  </p>
                </div>
                <p className="text-2xl font-black text-teal-900">
                  ₹{Number(activeStudentReceipt.amount).toLocaleString('en-IN')}
                </p>
              </div>

              {activeStudentReceipt.transactionId && (
                <div className="text-xs">
                  <span className="text-slate-400 text-[10px] uppercase font-bold">Transaction / UTR Reference</span>
                  <p className="font-mono text-slate-700">{activeStudentReceipt.transactionId}</p>
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
                <span>Recorded By: {activeStudentReceipt.recordedByName || 'Finance Office'}</span>
                <span className="font-bold text-emerald-700">✓ Verified Official</span>
              </div>
            </div>

            <div className="flex items-center justify-end space-x-2 mt-5 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-xl shadow-xs hover:bg-slate-800 transition flex items-center space-x-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Print Receipt</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveStudentReceipt(null)}
                className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-bold rounded-xl hover:bg-slate-200 transition cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
