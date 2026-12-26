'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  FileText,
  FolderKanban,
  Image as ImageIcon,
  MessageSquare,
  Sparkles,
  Target,
  Users,
  Video,
} from 'lucide-react';
import {
  FEEDBACK_TYPE_LABELS,
  MEDIA_TYPE_LABELS,
  PROJECT_STATUS_LABELS,
} from '@/lib/projects/school';
import type { ProjectProgressStatus, StudentPortalProjectResponse } from '@/lib/projects/types';

const STATUS_STYLES: Record<ProjectProgressStatus, string> = {
  NOT_STARTED: 'bg-slate-100 text-slate-700 border-slate-300',
  IN_PROGRESS: 'bg-amber-50 text-amber-800 border-amber-300',
  COMPLETED: 'bg-emerald-50 text-emerald-800 border-emerald-300',
};

export default function StudentProjectsPage() {
  const [data, setData] = useState<StudentPortalProjectResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/api/student/projects-innovation', { cache: 'no-store' })
      .then((r) => r.json().then((j) => ({ ok: r.ok, j })))
      .then(({ ok, j }) => {
        if (!ok) throw new Error(j.error || 'Failed to load your project.');
        setData(j);
      })
      .catch((err: any) => setError(err.message || 'Unable to load Projects & Innovation.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[360px]">
        <div className="animate-spin rounded-full h-9 w-9 border-b-2 border-teal-600" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-6 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
        {error}
      </div>
    );
  }

  if (!data?.assigned || !data.project) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Projects &amp; Innovation
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Your school team workspace, prototype gallery, mentor feedback, and earned innovation skills.
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-8 sm:p-10 text-center max-w-2xl">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto mb-3">
            <FolderKanban className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">Team Assignment Pending</h2>
          <p className="text-sm text-slate-600 mt-1.5">
            You have not been assigned to a Projects &amp; Innovation team yet. Once your teacher assigns your team and project, all details will appear here automatically.
          </p>
          <Link
            href="/student"
            className="inline-flex items-center gap-1.5 mt-5 px-4 py-2 rounded-xl bg-brand-navy text-white text-xs font-bold hover:bg-slate-900 transition"
          >
            <span>Return to Overview</span>
          </Link>
        </div>
      </div>
    );
  }

  const p = data.project;

  return (
    <div className="space-y-6 max-w-6xl">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-subtle flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-mono font-bold text-teal-700 mb-1">
            <Sparkles className="w-4 h-4" />
            <span>Team {p.teamCode}</span>
            <span>•</span>
            <span>Project {p.projectCode}</span>
            <span>•</span>
            <span className="font-sans text-slate-500">{p.academicYear}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            {p.title}
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            {p.schoolName} {p.teamName ? `• ${p.teamName}` : ''}
          </p>
        </div>

        {/* 4. Current Progress Badge */}
        <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl border text-xs sm:text-sm font-bold self-start md:self-center ${STATUS_STYLES[p.status]}`}>
          {p.status === 'COMPLETED' ? (
            <CheckCircle2 className="w-4 h-4" />
          ) : (
            <Clock className="w-4 h-4" />
          )}
          <span>Progress: {PROJECT_STATUS_LABELS[p.status]}</span>
        </div>
      </div>

      {/* 1. Team Information + 4. Progress + Mentors */}
      <div className="grid md:grid-cols-12 gap-6">
        <div className="md:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-subtle space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Users className="w-4 h-4 text-teal-700" />
            <span>1. Team Information</span>
          </h2>
          <div className="grid sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <div>
              <span className="text-slate-500 block">Team ID</span>
              <span className="font-mono font-bold text-slate-900">{p.teamCode}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Team Leader</span>
              <span className="font-bold text-teal-800">
                {p.leader ? `${p.leader.name} (${p.leader.rollNumber})` : 'Not Assigned'}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">School</span>
              <span className="font-semibold text-slate-800">{p.schoolName}</span>
            </div>
            <div>
              <span className="text-slate-500 block">Academic Year</span>
              <span className="font-semibold text-slate-800">{p.academicYear}</span>
            </div>
          </div>

          <div>
            <p className="text-xs font-bold text-slate-700 mb-2">Team Members ({p.members.length})</p>
            <div className="grid sm:grid-cols-2 gap-2">
              {p.members.map((m) => (
                <div
                  key={m.id}
                  className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                    m.id === p.leader?.id
                      ? 'bg-teal-50/70 border-teal-300'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">{m.name}</p>
                    <p className="text-[11px] text-slate-500 font-mono">
                      {m.rollNumber}{m.classGrade ? ` • Grade ${m.classGrade}` : ''}
                    </p>
                  </div>
                  {m.id === p.leader?.id && (
                    <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-teal-700 text-white shrink-0">
                      Leader
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 4. Progress & Mentors & 7. Skills Earned Summary */}
        <div className="md:col-span-5 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-subtle space-y-3">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-4 h-4 text-teal-700" />
              <span>7. My Skills Earned</span>
            </h2>
            <p className="text-xs text-slate-500">
              Individual innovation skills awarded by your teachers based on your project participation.
            </p>
            {p.mySkills.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-xs text-slate-500">
                No individual skills awarded yet. Keep contributing with your team!
              </div>
            ) : (
              <div className="space-y-2">
                {p.mySkills.map((sk) => (
                  <div key={sk.id} className="p-3 rounded-xl bg-teal-50/70 border border-teal-200">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-teal-900 flex items-center gap-1.5">
                        <Award className="w-3.5 h-3.5" />
                        <span>{sk.skillName}</span>
                      </span>
                      <span className="text-[10px] text-teal-700">By {sk.awardedByName}</span>
                    </div>
                    {sk.notes && <p className="text-[11px] text-slate-700 mt-1">{sk.notes}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-subtle space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Faculty Mentors</h3>
            {p.assignedTeachers.length === 0 ? (
              <p className="text-xs text-slate-500">School Faculty Mentors</p>
            ) : (
              <div className="space-y-1.5">
                {p.assignedTeachers.map((t) => (
                  <p key={t.id} className="text-xs font-semibold text-slate-800">
                    {t.name} <span className="text-slate-400 font-normal">({t.designation})</span>
                  </p>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. Project Information & 3. Project Objectives */}
      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-subtle space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <ClipboardList className="w-4 h-4 text-teal-700" />
            <span>2. Project Information</span>
          </h2>
          <div>
            <h3 className="text-xs font-bold text-slate-500 uppercase">Overview</h3>
            <p className="text-sm text-slate-800 mt-1 whitespace-pre-line">
              {p.overview || 'Details will be updated by your mentor.'}
            </p>
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-500 uppercase">Problem Statement</h3>
            <p className="text-sm text-slate-800 mt-1 whitespace-pre-line">
              {p.problemStatement || 'Pending update.'}
            </p>
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-500 uppercase">Proposed Solution</h3>
            <p className="text-sm text-slate-800 mt-1 whitespace-pre-line">
              {p.proposedSolution || 'Pending update.'}
            </p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-subtle space-y-4">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Target className="w-4 h-4 text-teal-700" />
            <span>3. Project Objectives &amp; Outcome</span>
          </h2>
          <div>
            <h3 className="text-xs font-bold text-slate-500 uppercase">Objectives</h3>
            <p className="text-sm text-slate-800 mt-1 whitespace-pre-line">
              {p.objectives || 'Objectives will appear here once added by your teacher.'}
            </p>
          </div>
          <div>
            <h3 className="text-xs font-bold text-slate-500 uppercase">Expected Outcome</h3>
            <p className="text-sm text-slate-800 mt-1 whitespace-pre-line">
              {p.expectedOutcome || 'Pending update.'}
            </p>
          </div>
        </div>
      </div>

      {/* 5. Project Gallery */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-subtle space-y-4">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <ImageIcon className="w-4 h-4 text-teal-700" />
          <span>5. Project Gallery &amp; Approved Documentation</span>
        </h2>
        {p.gallery.length === 0 ? (
          <div className="p-6 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-xs text-slate-500 text-center">
            Approved project photos, prototype photos, demonstration videos, and documentation will appear here.
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {p.gallery.map((item) => (
              <div key={item.id} className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                {(item.mediaType === 'PROJECT_PHOTO' || item.mediaType === 'PROTOTYPE_PHOTO') && item.mediaUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.mediaUrl} alt={item.title} className="w-full h-40 object-cover bg-slate-100" />
                )}
                {item.mediaType === 'DEMO_VIDEO' && (
                  <div className="h-32 bg-slate-900 text-white flex flex-col items-center justify-center p-3 text-center">
                    <Video className="w-6 h-6 text-teal-400 mb-1" />
                    <a href={item.mediaUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-teal-300 underline inline-flex items-center gap-1">
                      <span>Watch Demonstration</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
                {item.mediaType === 'FINAL_DOCUMENT' && (
                  <div className="h-28 bg-slate-100 flex flex-col items-center justify-center p-3 text-center">
                    <FileText className="w-6 h-6 text-teal-700 mb-1" />
                    <a href={item.mediaUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-teal-700 font-semibold underline inline-flex items-center gap-1">
                      <span>Open Project Document</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                )}
                <div className="p-3">
                  <span className="text-[10px] font-bold uppercase text-teal-700">
                    {MEDIA_TYPE_LABELS[item.mediaType]}
                  </span>
                  <p className="text-sm font-bold text-slate-900">{item.title}</p>
                  {item.caption && <p className="text-xs text-slate-500 mt-0.5">{item.caption}</p>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 6. Teacher Feedback */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-subtle space-y-4">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-teal-700" />
          <span>6. Teacher Feedback</span>
        </h2>
        {p.feedback.length === 0 ? (
          <div className="p-6 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-xs text-slate-500 text-center">
            No teacher feedback has been posted yet.
          </div>
        ) : (
          <div className="space-y-3">
            {p.feedback.map((fb) => (
              <div key={fb.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-teal-100 text-teal-800">
                    {FEEDBACK_TYPE_LABELS[fb.feedbackType]}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {new Date(fb.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <p className="text-sm text-slate-800 whitespace-pre-line pt-1">{fb.comment}</p>
                <p className="text-[11px] text-slate-500">— {fb.authorName}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
