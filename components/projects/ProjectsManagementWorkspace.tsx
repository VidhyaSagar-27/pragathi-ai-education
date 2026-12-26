'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  ExternalLink,
  FileText,
  FolderKanban,
  Image as ImageIcon,
  MessageSquare,
  Plus,
  Search,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  Video,
  X,
} from 'lucide-react';
import {
  DEFAULT_ACADEMIC_YEAR,
  DEFAULT_SCHOOL_NAME,
  FEEDBACK_TYPE_LABELS,
  MEDIA_TYPE_LABELS,
  PREDEFINED_INNOVATION_SKILLS,
  PROJECT_STATUS_LABELS,
} from '@/lib/projects/school';
import type {
  InnovationProjectBundle,
  ProjectFeedbackType,
  ProjectGalleryMediaType,
  ProjectProgressStatus,
  ProjectStudentSummary,
  ProjectTeacherSummary,
} from '@/lib/projects/types';

interface Props {
  mode: 'admin' | 'instructor';
}

interface ProjectsApiResponse {
  schemaReady: boolean;
  projects: InnovationProjectBundle[];
  eligibleStudents: ProjectStudentSummary[];
  teachers: ProjectTeacherSummary[];
  authorizedSchools: string[];
  availableSchools: string[];
  academicYears: string[];
}

const STATUS_BADGE_STYLES: Record<ProjectProgressStatus, string> = {
  NOT_STARTED: 'bg-slate-100 text-slate-700 border-slate-300',
  IN_PROGRESS: 'bg-amber-50 text-amber-800 border-amber-300',
  COMPLETED: 'bg-emerald-50 text-emerald-800 border-emerald-300',
};

export default function ProjectsManagementWorkspace({ mode }: Props) {
  const [data, setData] = useState<ProjectsApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const [schoolFilter, setSchoolFilter] = useState<string>('');
  const [yearFilter, setYearFilter] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'gallery' | 'feedback' | 'skills'>('overview');

  // Create Modal State
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newForm, setNewForm] = useState({
    schoolName: DEFAULT_SCHOOL_NAME,
    academicYear: DEFAULT_ACADEMIC_YEAR,
    projectCode: '',
    teamCode: '',
    teamName: '',
    title: '',
    status: 'NOT_STARTED' as ProjectProgressStatus,
    overview: '',
    problemStatement: '',
    proposedSolution: '',
    objectives: '',
    expectedOutcome: '',
    memberIds: [] as string[],
    leaderStudentId: '',
    assignedTeacherIds: [] as string[],
  });
  const [createStudentSearch, setCreateStudentSearch] = useState('');

  // Teacher School Permissions Modal (Admin Only)
  const [teacherPermOpen, setTeacherPermOpen] = useState(false);
  const [permTeacherId, setPermTeacherId] = useState('');
  const [permSchoolsInput, setPermSchoolsInput] = useState<string[]>([]);
  const [customPermSchool, setCustomPermSchool] = useState('');

  // Edit Form State (synced with selectedProject)
  const [editForm, setEditForm] = useState({
    teamName: '',
    title: '',
    status: 'NOT_STARTED' as ProjectProgressStatus,
    overview: '',
    problemStatement: '',
    proposedSolution: '',
    objectives: '',
    expectedOutcome: '',
    assignedTeacherIds: [] as string[],
  });

  // Dynamic Team Member & Leader Management State
  const [addMembersOpen, setAddMembersOpen] = useState(false);
  const [addMemberSearch, setAddMemberSearch] = useState('');
  const [selectedAddStudentIds, setSelectedAddStudentIds] = useState<string[]>([]);
  const [allowTransferOnAdd, setAllowTransferOnAdd] = useState(false);

  const [removeConfirmTarget, setRemoveConfirmTarget] = useState<ProjectStudentSummary | null>(null);
  const [replacementLeaderId, setReplacementLeaderId] = useState('');

  const [changeLeaderMode, setChangeLeaderMode] = useState(false);
  const [pendingLeaderId, setPendingLeaderId] = useState('');

  // Gallery Upload Form
  const [galleryForm, setGalleryForm] = useState({
    mediaType: 'PROJECT_PHOTO' as ProjectGalleryMediaType,
    title: '',
    caption: '',
    dataUrl: '',
    externalUrl: '',
    fileName: '',
    isApprovedForTeam: true,
  });

  // Feedback Form
  const [feedbackForm, setFeedbackForm] = useState({
    feedbackType: 'OBSERVATION' as ProjectFeedbackType,
    comment: '',
  });

  // Individual Skill Award Form
  const [skillForm, setSkillForm] = useState({
    studentId: '',
    skillName: PREDEFINED_INNOVATION_SKILLS[0] as string,
    customSkill: '',
    notes: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (schoolFilter) params.set('school', schoolFilter);
      if (yearFilter) params.set('academicYear', yearFilter);
      const res = await fetch(`/api/projects-innovation?${params.toString()}`, { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || 'Failed to load Projects & Innovation data.');
      }
      setData(json);
      if (json.projects?.length > 0) {
        setSelectedProjectId((prev) =>
          prev && json.projects.some((p: InnovationProjectBundle) => p.id === prev)
            ? prev
            : json.projects[0].id
        );
      } else {
        setSelectedProjectId(null);
      }
    } catch (err: any) {
      setError(err.message || 'Unable to load Projects & Innovation.');
    } finally {
      setLoading(false);
    }
  }, [schoolFilter, yearFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedProject = useMemo(
    () => data?.projects.find((p) => p.id === selectedProjectId) || null,
    [data, selectedProjectId]
  );

  useEffect(() => {
    if (!selectedProject) return;
    setEditForm({
      teamName: selectedProject.teamName,
      title: selectedProject.title,
      status: selectedProject.status,
      overview: selectedProject.overview,
      problemStatement: selectedProject.problemStatement,
      proposedSolution: selectedProject.proposedSolution,
      objectives: selectedProject.objectives,
      expectedOutcome: selectedProject.expectedOutcome,
      assignedTeacherIds: selectedProject.assignedTeachers.map((t) => t.id),
    });
    setPendingLeaderId(selectedProject.leaderStudentId || '');
    setChangeLeaderMode(false);
    setSkillForm((prev) => ({
      ...prev,
      studentId:
        selectedProject.members.some((m) => m.id === prev.studentId)
          ? prev.studentId
          : selectedProject.members[0]?.id || '',
    }));
  }, [selectedProject]);

  // Map studentId -> current teamCode for reassignment clarity
  const studentTeamMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of data?.projects || []) {
      for (const m of p.members) {
        map.set(m.id, `${p.teamCode} (${p.projectCode})`);
      }
    }
    return map;
  }, [data]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = data?.projects || [];
    if (!q) return list;
    return list.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.projectCode.toLowerCase().includes(q) ||
        p.teamCode.toLowerCase().includes(q) ||
        p.teamName.toLowerCase().includes(q) ||
        p.members.some(
          (m) =>
            m.name.toLowerCase().includes(q) ||
            m.rollNumber.toLowerCase().includes(q)
        )
    );
  }, [data, searchQuery]);

  const counts = useMemo(() => {
    const list = data?.projects || [];
    return {
      total: list.length,
      notStarted: list.filter((p) => p.status === 'NOT_STARTED').length,
      inProgress: list.filter((p) => p.status === 'IN_PROGRESS').length,
      completed: list.filter((p) => p.status === 'COMPLETED').length,
    };
  }, [data]);

  const flashNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 4500);
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/projects-innovation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...newForm,
          leaderStudentId: newForm.leaderStudentId || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to create project.');
      setCreateOpen(false);
      setNewForm({
        schoolName: data?.authorizedSchools[0] || DEFAULT_SCHOOL_NAME,
        academicYear: DEFAULT_ACADEMIC_YEAR,
        projectCode: '',
        teamCode: '',
        teamName: '',
        title: '',
        status: 'NOT_STARTED',
        overview: '',
        problemStatement: '',
        proposedSolution: '',
        objectives: '',
        expectedOutcome: '',
        memberIds: [],
        leaderStudentId: '',
        assignedTeacherIds: [],
      });
      flashNotice(`Created team ${json.teamCode} and project ${json.projectCode}.`);
      await loadData();
      setSelectedProjectId(json.projectId);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProjectUpdates = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    setSaving(true);
    setError('');
    try {
      const payload: Record<string, any> = {
        teamName: editForm.teamName,
        title: editForm.title,
        status: editForm.status,
        overview: editForm.overview,
        problemStatement: editForm.problemStatement,
        proposedSolution: editForm.proposedSolution,
        objectives: editForm.objectives,
        expectedOutcome: editForm.expectedOutcome,
      };
      if (mode === 'admin') {
        payload.assignedTeacherIds = editForm.assignedTeacherIds;
      }
      const res = await fetch(`/api/projects-innovation/${selectedProject.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update project.');
      flashNotice(`Saved updates to ${selectedProject.teamCode} (${selectedProject.projectCode}).`);
      await loadData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const applyUpdatedProjectState = (updatedProject: InnovationProjectBundle) => {
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        projects: prev.projects.map((p) => (p.id === updatedProject.id ? updatedProject : p)),
      };
    });
  };

  const handleAddMembersSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || selectedAddStudentIds.length === 0) return;
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/projects-innovation/${selectedProject.id}/members`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentIds: selectedAddStudentIds,
          allowTransfer: allowTransferOnAdd,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to add team members.');
      if (json.project) applyUpdatedProjectState(json.project);
      setAddMembersOpen(false);
      setSelectedAddStudentIds([]);
      setAddMemberSearch('');
      setAllowTransferOnAdd(false);
      flashNotice(
        `Added ${json.addedStudentIds?.length || 1} member(s) to ${selectedProject.teamCode}.`
      );
      await loadData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmRemoveMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject || !removeConfirmTarget) return;
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/projects-innovation/${selectedProject.id}/members`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          studentId: removeConfirmTarget.id,
          newLeaderStudentId: replacementLeaderId || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to remove team member.');
      if (json.project) applyUpdatedProjectState(json.project);
      const removedName = removeConfirmTarget.name;
      setRemoveConfirmTarget(null);
      setReplacementLeaderId('');
      flashNotice(`Removed ${removedName} from ${selectedProject.teamCode}.`);
      await loadData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleChangeLeaderSubmit = async () => {
    if (!selectedProject || !pendingLeaderId) return;
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/projects-innovation/${selectedProject.id}/leader`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ leaderStudentId: pendingLeaderId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to change team leader.');
      if (json.project) applyUpdatedProjectState(json.project);
      setChangeLeaderMode(false);
      flashNotice(`Updated team leader for ${selectedProject.teamCode}.`);
      await loadData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProject = async () => {
    if (!selectedProject || mode !== 'admin') return;
    if (
      !confirm(
        `Delete project ${selectedProject.projectCode} and team ${selectedProject.teamCode}? Student accounts will NOT be deleted.`
      )
    ) {
      return;
    }
    setSaving(true);
    setError('');
    try {
      const res = await fetch(`/api/projects-innovation/${selectedProject.id}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to delete project.');
      flashNotice(`Deleted project ${selectedProject.projectCode}.`);
      setSelectedProjectId(null);
      await loadData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setGalleryForm((prev) => ({
          ...prev,
          dataUrl: reader.result as string,
          fileName: file.name,
          title: prev.title || file.name.replace(/\.[^.]+$/, ''),
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleUploadGallery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/projects-innovation/gallery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: selectedProject.id,
          mediaType: galleryForm.mediaType,
          title: galleryForm.title,
          caption: galleryForm.caption,
          dataUrl: galleryForm.dataUrl || undefined,
          externalUrl: galleryForm.externalUrl || undefined,
          isApprovedForTeam: galleryForm.isApprovedForTeam,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to upload gallery item.');
      setGalleryForm({
        mediaType: galleryForm.mediaType,
        title: '',
        caption: '',
        dataUrl: '',
        externalUrl: '',
        fileName: '',
        isApprovedForTeam: true,
      });
      flashNotice('Gallery material saved.');
      await loadData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleGalleryApproval = async (itemId: string, nextValue: boolean) => {
    setError('');
    try {
      const res = await fetch('/api/projects-innovation/gallery', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: itemId, isApprovedForTeam: nextValue }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update visibility.');
      await loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleDeleteGallery = async (itemId: string) => {
    if (!confirm('Remove this material from the project gallery?')) return;
    setError('');
    try {
      const res = await fetch(`/api/projects-innovation/gallery?id=${encodeURIComponent(itemId)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error || 'Failed to remove gallery item.');
      }
      await loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleAddFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/projects-innovation/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: selectedProject.id,
          feedbackType: feedbackForm.feedbackType,
          comment: feedbackForm.comment,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to add feedback.');
      setFeedbackForm({ feedbackType: feedbackForm.feedbackType, comment: '' });
      flashNotice('Teacher feedback added.');
      await loadData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteFeedback = async (id: string) => {
    setError('');
    try {
      const res = await fetch(`/api/projects-innovation/feedback?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error || 'Failed to delete feedback.');
      }
      await loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleAwardSkill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProject) return;
    const chosenSkill =
      skillForm.skillName === '__CUSTOM__'
        ? skillForm.customSkill.trim()
        : skillForm.skillName;
    if (!chosenSkill || !skillForm.studentId) {
      setError('Please select a team member and skill.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/projects-innovation/skills', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: selectedProject.id,
          studentId: skillForm.studentId,
          skillName: chosenSkill,
          notes: skillForm.notes,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to award skill.');
      setSkillForm((prev) => ({ ...prev, customSkill: '', notes: '' }));
      flashNotice(`Awarded "${chosenSkill}" individually to ${json.skill?.studentName || 'student'}.`);
      await loadData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleRevokeSkill = async (skillId: string) => {
    setError('');
    try {
      const res = await fetch(`/api/projects-innovation/skills?id=${encodeURIComponent(skillId)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error || 'Failed to remove skill.');
      }
      await loadData();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const openTeacherPermissions = (teacher?: ProjectTeacherSummary) => {
    const first = teacher || data?.teachers[0];
    setPermTeacherId(first?.id || '');
    setPermSchoolsInput(first?.assignedSchools || []);
    setTeacherPermOpen(true);
  };

  const handleSaveTeacherSchools = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!permTeacherId) return;
    setSaving(true);
    setError('');
    try {
      const res = await fetch('/api/projects-innovation/teachers', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teacherId: permTeacherId,
          assignedSchools: permSchoolsInput,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save teacher school permissions.');
      flashNotice('Updated teacher school authorization.');
      setTeacherPermOpen(false);
      await loadData();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const canCreateProjects =
    mode === 'admin' || (data?.authorizedSchools && data.authorizedSchools.length > 0);

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center min-h-[360px]">
        <div className="animate-spin rounded-full h-9 w-9 border-b-2 border-teal-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-teal-700 mb-1">
            <Sparkles className="w-4 h-4" />
            <span>{mode === 'admin' ? 'Administrator Workspace' : 'Faculty Mentor Workspace'}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Projects &amp; Innovation
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Manage school project teams, assign existing students, track progress, share materials, record feedback, and award individual student skills.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === 'admin' && (
            <button
              type="button"
              onClick={() => openTeacherPermissions()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs sm:text-sm font-semibold text-slate-700 transition cursor-pointer"
            >
              <Shield className="w-4 h-4 text-teal-700" />
              <span>Teacher School Access</span>
            </button>
          )}
          <button
            type="button"
            disabled={!canCreateProjects || data?.schemaReady === false}
            onClick={() => {
              setNewForm((prev) => ({
                ...prev,
                schoolName: data?.authorizedSchools[0] || DEFAULT_SCHOOL_NAME,
              }));
              setCreateOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand-navy hover:bg-slate-900 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-semibold shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4 text-teal-400" />
            <span>New Project &amp; Team</span>
          </button>
        </div>
      </div>

      {/* Schema Pending Banner */}
      {data && !data.schemaReady && (
        <div className="p-5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-sm">
          <p className="font-bold">Database Setup Required for Projects &amp; Innovation</p>
          <p className="text-xs text-amber-800 mt-1">
            The normalized Projects &amp; Innovation schema migration (<code className="font-mono">002_projects_innovation.sql</code>) has not been applied on the active database yet. Existing accounts and portal functionality remain intact.
          </p>
        </div>
      )}

      {/* Instructor Unauthorized Notice */}
      {mode === 'instructor' && data?.schemaReady && data.authorizedSchools.length === 0 && data.projects.length === 0 && (
        <div className="p-5 rounded-2xl bg-slate-100 border border-slate-200 text-slate-700 text-sm">
          <p className="font-bold text-slate-900">No School or Project Assignments Yet</p>
          <p className="text-xs text-slate-600 mt-1">
            Ask an Administrator to assign your school authorization or assign you to specific projects in <span className="font-semibold">Admin → Projects &amp; Innovation → Teacher School Access</span>.
          </p>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs sm:text-sm flex items-center justify-between gap-2">
          <span>{error}</span>
          <button type="button" onClick={() => setError('')} className="text-rose-600 hover:text-rose-800 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs sm:text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs font-semibold text-slate-500">Total Teams &amp; Projects</span>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{counts.total}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs font-semibold text-slate-500">Not Started</span>
          <p className="text-2xl font-extrabold text-slate-700 mt-1">{counts.notStarted}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs font-semibold text-slate-500">In Progress</span>
          <p className="text-2xl font-extrabold text-amber-700 mt-1">{counts.inProgress}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
          <span className="text-xs font-semibold text-slate-500">Completed</span>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1">{counts.completed}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 grid sm:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search team ID, project ID, title, or student..."
            className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-teal-500"
          />
        </div>
        <select
          value={schoolFilter}
          onChange={(e) => setSchoolFilter(e.target.value)}
          className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-teal-500"
        >
          <option value="">All Authorized Schools</option>
          {(data?.authorizedSchools || []).map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
        <select
          value={yearFilter}
          onChange={(e) => setYearFilter(e.target.value)}
          className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-teal-500"
        >
          <option value="">All Academic Years</option>
          {(data?.academicYears || [DEFAULT_ACADEMIC_YEAR]).map((y) => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
      </div>

      {/* Main Split View */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* Teams List */}
        <div className="lg:col-span-4 space-y-3">
          {filteredProjects.length === 0 ? (
            <div className="bg-white p-8 rounded-2xl border border-dashed border-slate-300 text-center text-xs text-slate-500">
              <FolderKanban className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="font-semibold text-slate-700">No project teams found</p>
              <p className="mt-1">Create your first team &amp; project using the button above.</p>
            </div>
          ) : (
            filteredProjects.map((p) => {
              const active = p.id === selectedProject?.id;
              const leader = p.members.find((m) => m.id === p.leaderStudentId);
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedProjectId(p.id)}
                  className={`w-full text-left p-4 rounded-2xl border transition cursor-pointer ${
                    active
                      ? 'bg-teal-50/60 border-teal-500 shadow-sm'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-[11px] font-mono font-bold text-teal-800 bg-teal-100/70 px-2 py-0.5 rounded-md">
                      {p.teamCode} • {p.projectCode}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${STATUS_BADGE_STYLES[p.status]}`}>
                      {PROJECT_STATUS_LABELS[p.status]}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-900 line-clamp-2">{p.title}</p>
                  <p className="text-[11px] text-slate-500 mt-1 truncate">{p.schoolName} ({p.academicYear})</p>
                  <div className="flex items-center justify-between text-[11px] text-slate-600 mt-2.5 pt-2 border-t border-slate-100">
                    <span>{p.members.length} member{p.members.length === 1 ? '' : 's'}</span>
                    <span className="truncate max-w-[160px]">
                      Leader: <span className="font-semibold text-slate-800">{leader?.name || 'Not set'}</span>
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Selected Project Detail Panel */}
        <div className="lg:col-span-8">
          {selectedProject ? (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-subtle overflow-hidden">
              {/* Top Summary Bar */}
              <div className="p-5 sm:p-6 border-b border-slate-200 bg-slate-50/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono font-bold text-teal-700 mb-1">
                    <span>Team {selectedProject.teamCode}</span>
                    <span>•</span>
                    <span>Project {selectedProject.projectCode}</span>
                    <span>•</span>
                    <span className="font-sans text-slate-600">{selectedProject.academicYear}</span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900">{selectedProject.title}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">{selectedProject.schoolName}</p>
                </div>
                <span className={`text-xs font-bold px-3 py-1 rounded-full border self-start sm:self-center ${STATUS_BADGE_STYLES[selectedProject.status]}`}>
                  {PROJECT_STATUS_LABELS[selectedProject.status]}
                </span>
              </div>

              {/* Navigation Tabs */}
              <div className="flex overflow-x-auto border-b border-slate-200 px-4 sm:px-6 bg-white">
                {[
                  { id: 'overview', label: 'Team & Project', icon: Edit3 },
                  { id: 'gallery', label: `Gallery (${selectedProject.gallery.length})`, icon: ImageIcon },
                  { id: 'feedback', label: `Feedback (${selectedProject.feedback.length})`, icon: MessageSquare },
                  { id: 'skills', label: `Skills (${selectedProject.skills.length})`, icon: Award },
                ].map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id as any)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-3 text-xs sm:text-sm font-semibold border-b-2 whitespace-nowrap transition cursor-pointer ${
                        active
                          ? 'border-teal-600 text-teal-700'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Tab Content */}
              <div className="p-5 sm:p-6">
                {activeTab === 'overview' && (
                  <form onSubmit={handleSaveProjectUpdates} className="space-y-5">
                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Project Title</label>
                        <input
                          type="text"
                          required
                          value={editForm.title}
                          onChange={(e) => setEditForm((p) => ({ ...p, title: e.target.value }))}
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-teal-500"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Team Name</label>
                        <input
                          type="text"
                          value={editForm.teamName}
                          onChange={(e) => setEditForm((p) => ({ ...p, teamName: e.target.value }))}
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-teal-500"
                        />
                      </div>
                    </div>

                    {/* Progress Status Selector */}
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1.5">Project Progress Status</label>
                      <div className="grid grid-cols-3 gap-2">
                        {(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED'] as ProjectProgressStatus[]).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={() => setEditForm((p) => ({ ...p, status: st }))}
                            className={`py-2 px-3 rounded-xl text-xs font-bold border transition cursor-pointer ${
                              editForm.status === st
                                ? 'bg-brand-navy text-white border-brand-navy shadow-xs'
                                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                            }`}
                          >
                            {PROJECT_STATUS_LABELS[st]}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Descriptions */}
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Project Overview</label>
                        <textarea
                          rows={2}
                          value={editForm.overview}
                          onChange={(e) => setEditForm((p) => ({ ...p, overview: e.target.value }))}
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-teal-500"
                        />
                      </div>
                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">Problem Statement</label>
                          <textarea
                            rows={2}
                            value={editForm.problemStatement}
                            onChange={(e) => setEditForm((p) => ({ ...p, problemStatement: e.target.value }))}
                            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-teal-500"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">Proposed Solution</label>
                          <textarea
                            rows={2}
                            value={editForm.proposedSolution}
                            onChange={(e) => setEditForm((p) => ({ ...p, proposedSolution: e.target.value }))}
                            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-teal-500"
                          />
                        </div>
                      </div>
                      <div className="grid sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">Project Objectives</label>
                          <textarea
                            rows={2}
                            value={editForm.objectives}
                            onChange={(e) => setEditForm((p) => ({ ...p, objectives: e.target.value }))}
                            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-teal-500"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">Expected Outcome</label>
                          <textarea
                            rows={2}
                            value={editForm.expectedOutcome}
                            onChange={(e) => setEditForm((p) => ({ ...p, expectedOutcome: e.target.value }))}
                            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-teal-500"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Dynamic Team Members & Leader Management */}
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <h3 className="text-xs sm:text-sm font-bold text-slate-900 flex items-center gap-1.5">
                            <Users className="w-4 h-4 text-teal-700" />
                            <span>Current Team Members ({selectedProject.members.length})</span>
                          </h3>
                          <p className="text-[11px] text-slate-500 mt-0.5">
                            Leader:{' '}
                            <span className="font-semibold text-teal-800">
                              {selectedProject.members.find((m) => m.id === selectedProject.leaderStudentId)?.name || 'Not assigned'}
                            </span>
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setPendingLeaderId(selectedProject.leaderStudentId || selectedProject.members[0]?.id || '');
                              setChangeLeaderMode((v) => !v);
                            }}
                            disabled={selectedProject.members.length === 0}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-50 text-xs font-semibold text-slate-700 transition cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5 text-teal-700" />
                            <span>Change Leader</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setSelectedAddStudentIds([]);
                              setAddMemberSearch('');
                              setAllowTransferOnAdd(false);
                              setAddMembersOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold shadow-xs transition cursor-pointer"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>Add Member</span>
                          </button>
                        </div>
                      </div>

                      {changeLeaderMode && selectedProject.members.length > 0 && (
                        <div className="p-3 rounded-xl bg-white border border-teal-200 flex flex-col sm:flex-row sm:items-center gap-2">
                          <select
                            value={pendingLeaderId}
                            onChange={(e) => setPendingLeaderId(e.target.value)}
                            aria-label="Select new team leader"
                            className="flex-1 px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-lg bg-white"
                          >
                            <option value="">-- Select Team Leader --</option>
                            {selectedProject.members.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.name} ({m.rollNumber})
                              </option>
                            ))}
                          </select>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={!pendingLeaderId || saving}
                              onClick={handleChangeLeaderSubmit}
                              className="px-3.5 py-1.5 rounded-lg bg-brand-navy hover:bg-slate-900 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                            >
                              {saving ? 'Updating...' : 'Save Leader'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setChangeLeaderMode(false)}
                              className="px-2.5 py-1.5 rounded-lg text-xs text-slate-600 hover:bg-slate-100 cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}

                      {selectedProject.members.length === 0 ? (
                        <div className="p-4 rounded-lg bg-white border border-dashed border-slate-300 text-xs text-slate-500 text-center">
                          No students assigned to this team yet. Click <span className="font-semibold text-teal-700">Add Member</span> to add students.
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {selectedProject.members.map((member) => {
                            const isLeader = member.id === selectedProject.leaderStudentId;
                            return (
                              <div
                                key={member.id}
                                className={`p-2.5 sm:p-3 rounded-xl border bg-white flex items-center justify-between gap-2 ${
                                  isLeader ? 'border-teal-300 bg-teal-50/30' : 'border-slate-200'
                                }`}
                              >
                                <div className="min-w-0">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                                      {member.name}
                                    </span>
                                    {isLeader && (
                                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-teal-700 text-white">
                                        Team Leader
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                                    {member.rollNumber}
                                    {member.classGrade ? ` • Grade ${member.classGrade}` : ''}
                                  </p>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setRemoveConfirmTarget(member);
                                    const remaining = selectedProject.members.filter((m) => m.id !== member.id);
                                    setReplacementLeaderId(remaining[0]?.id || '');
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 text-xs font-semibold shrink-0 transition cursor-pointer"
                                  title={`Remove ${member.name} from team`}
                                >
                                  <UserMinus className="w-3.5 h-3.5" />
                                  <span>Remove Member</span>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Assigned Teachers (Admin Only) */}
                    {mode === 'admin' && data && data.teachers.length > 0 && (
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                        <label className="block text-xs font-bold text-slate-800">
                          Assigned Faculty Mentors (Project-Level Access)
                        </label>
                        <div className="flex flex-wrap gap-2">
                          {data.teachers.map((t) => {
                            const checked = editForm.assignedTeacherIds.includes(t.id);
                            return (
                              <label
                                key={t.id}
                                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
                                  checked
                                    ? 'bg-teal-50 border-teal-400 text-teal-900 font-semibold'
                                    : 'bg-white border-slate-200 text-slate-700'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(e) => {
                                    const on = e.target.checked;
                                    setEditForm((prev) => ({
                                      ...prev,
                                      assignedTeacherIds: on
                                        ? [...prev.assignedTeacherIds, t.id]
                                        : prev.assignedTeacherIds.filter((x) => x !== t.id),
                                    }));
                                  }}
                                />
                                <span>{t.name}</span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <button
                        type="submit"
                        disabled={saving}
                        className="px-5 py-2.5 bg-brand-navy hover:bg-slate-900 disabled:opacity-60 text-white text-xs sm:text-sm font-bold rounded-xl shadow-sm transition cursor-pointer"
                      >
                        {saving ? 'Saving...' : 'Save Team & Project Details'}
                      </button>

                      {mode === 'admin' && (
                        <button
                          type="button"
                          onClick={handleDeleteProject}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 rounded-xl border border-rose-200 transition cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete Project</span>
                        </button>
                      )}
                    </div>
                  </form>
                )}

                {activeTab === 'gallery' && (
                  <div className="space-y-6">
                    <form onSubmit={handleUploadGallery} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        <Upload className="w-4 h-4 text-teal-700" />
                        <span>Upload Project Material</span>
                      </h3>
                      <div className="grid sm:grid-cols-2 gap-3">
                        <select
                          value={galleryForm.mediaType}
                          onChange={(e) =>
                            setGalleryForm((p) => ({
                              ...p,
                              mediaType: e.target.value as ProjectGalleryMediaType,
                              dataUrl: '',
                              externalUrl: '',
                              fileName: '',
                            }))
                          }
                          className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white"
                        >
                          {Object.entries(MEDIA_TYPE_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>{label}</option>
                          ))}
                        </select>
                        <input
                          type="text"
                          required
                          value={galleryForm.title}
                          onChange={(e) => setGalleryForm((p) => ({ ...p, title: e.target.value }))}
                          placeholder="Material title"
                          className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white"
                        />
                      </div>

                      <input
                        type="text"
                        value={galleryForm.caption}
                        onChange={(e) => setGalleryForm((p) => ({ ...p, caption: e.target.value }))}
                        placeholder="Short description / caption (optional)"
                        className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white"
                      />

                      <div className="grid sm:grid-cols-2 gap-3 items-center">
                        <label className="block text-xs font-medium text-slate-700">
                          Upload File ({galleryForm.mediaType === 'DEMO_VIDEO' ? 'MP4/WebM <=8MB' : galleryForm.mediaType === 'FINAL_DOCUMENT' ? 'PDF/Image <=5MB' : 'JPEG/PNG/WebP <=3MB'})
                          <input
                            type="file"
                            accept={
                              galleryForm.mediaType === 'DEMO_VIDEO'
                                ? 'video/mp4,video/webm'
                                : galleryForm.mediaType === 'FINAL_DOCUMENT'
                                  ? 'application/pdf,image/jpeg,image/png,image/webp'
                                  : 'image/jpeg,image/png,image/webp'
                            }
                            onChange={handleFileInputChange}
                            className="mt-1 block w-full text-xs text-slate-600"
                          />
                        </label>

                        {(galleryForm.mediaType === 'DEMO_VIDEO' || galleryForm.mediaType === 'FINAL_DOCUMENT') && (
                          <div>
                            <label className="block text-xs font-medium text-slate-700 mb-1">
                              Or Secure HTTPS Link
                            </label>
                            <input
                              type="url"
                              value={galleryForm.externalUrl}
                              onChange={(e) => setGalleryForm((p) => ({ ...p, externalUrl: e.target.value }))}
                              placeholder="https://..."
                              className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white"
                            />
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={galleryForm.isApprovedForTeam}
                            onChange={(e) =>
                              setGalleryForm((p) => ({ ...p, isApprovedForTeam: e.target.checked }))
                            }
                          />
                          <span>Approved for team students to view</span>
                        </label>

                        <button
                          type="submit"
                          disabled={saving}
                          className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold rounded-xl transition cursor-pointer"
                        >
                          {saving ? 'Uploading...' : 'Add Material'}
                        </button>
                      </div>
                    </form>

                    {selectedProject.gallery.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-6">No project materials uploaded yet.</p>
                    ) : (
                      <div className="grid sm:grid-cols-2 gap-4">
                        {selectedProject.gallery.map((item) => (
                          <div key={item.id} className="rounded-xl border border-slate-200 overflow-hidden bg-white flex flex-col justify-between">
                            {(item.mediaType === 'PROJECT_PHOTO' || item.mediaType === 'PROTOTYPE_PHOTO') && item.mediaUrl && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={item.mediaUrl} alt={item.title} className="w-full h-40 object-cover bg-slate-100" />
                            )}
                            {item.mediaType === 'DEMO_VIDEO' && (
                              <div className="h-32 bg-slate-900 text-white flex flex-col items-center justify-center p-3 text-center">
                                <Video className="w-6 h-6 text-teal-400 mb-1" />
                                <a href={item.mediaUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-teal-300 underline inline-flex items-center gap-1">
                                  <span>Open Video</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              </div>
                            )}
                            {item.mediaType === 'FINAL_DOCUMENT' && (
                              <div className="h-28 bg-slate-100 text-slate-700 flex flex-col items-center justify-center p-3 text-center">
                                <FileText className="w-6 h-6 text-teal-700 mb-1" />
                                <a href={item.mediaUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-teal-700 font-semibold underline inline-flex items-center gap-1">
                                  <span>View Document</span>
                                  <ExternalLink className="w-3 h-3" />
                                </a>
                              </div>
                            )}

                            <div className="p-3 space-y-2">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <span className="text-[10px] font-bold uppercase text-teal-700">
                                    {MEDIA_TYPE_LABELS[item.mediaType]}
                                  </span>
                                  <p className="text-sm font-bold text-slate-900">{item.title}</p>
                                  {item.caption && <p className="text-xs text-slate-500 mt-0.5">{item.caption}</p>}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteGallery(item.id)}
                                  className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                                  title="Delete material"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
                                <span className={item.isApprovedForTeam ? 'text-emerald-700 font-semibold' : 'text-amber-700 font-semibold'}>
                                  {item.isApprovedForTeam ? 'Visible to Team' : 'Hidden Draft'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleToggleGalleryApproval(item.id, !item.isApprovedForTeam)}
                                  className="text-teal-700 hover:underline font-semibold cursor-pointer"
                                >
                                  {item.isApprovedForTeam ? 'Hide from Team' : 'Approve for Team'}
                                </button>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'feedback' && (
                  <div className="space-y-5">
                    <form onSubmit={handleAddFeedback} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-slate-900">Add Teacher Feedback</h3>
                        <select
                          value={feedbackForm.feedbackType}
                          onChange={(e) =>
                            setFeedbackForm((p) => ({
                              ...p,
                              feedbackType: e.target.value as ProjectFeedbackType,
                            }))
                          }
                          className="px-3 py-1.5 text-xs border border-slate-200 rounded-xl bg-white"
                        >
                          {Object.entries(FEEDBACK_TYPE_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>{label}</option>
                          ))}
                        </select>
                      </div>
                      <textarea
                        rows={3}
                        required
                        value={feedbackForm.comment}
                        onChange={(e) => setFeedbackForm((p) => ({ ...p, comment: e.target.value }))}
                        placeholder="Write observation, suggestion, or improvement recommendation..."
                        className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white"
                      />
                      <button
                        type="submit"
                        disabled={saving}
                        className="px-4 py-2 bg-brand-navy hover:bg-slate-900 text-white text-xs font-bold rounded-xl transition cursor-pointer"
                      >
                        {saving ? 'Posting...' : 'Post Feedback'}
                      </button>
                    </form>

                    {selectedProject.feedback.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-6">No teacher feedback recorded yet.</p>
                    ) : (
                      <div className="space-y-3">
                        {selectedProject.feedback.map((fb) => (
                          <div key={fb.id} className="p-4 rounded-xl border border-slate-200 bg-white space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-teal-50 text-teal-800">
                                {FEEDBACK_TYPE_LABELS[fb.feedbackType]}
                              </span>
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] text-slate-400">
                                  {new Date(fb.createdAt).toLocaleDateString()}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteFeedback(fb.id)}
                                  className="text-slate-400 hover:text-rose-600 cursor-pointer"
                                  title="Delete feedback"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                            <p className="text-sm text-slate-800 whitespace-pre-line">{fb.comment}</p>
                            <p className="text-[11px] text-slate-500">By {fb.authorName}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === 'skills' && (
                  <div className="space-y-5">
                    <form onSubmit={handleAwardSkill} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                      <h3 className="text-sm font-bold text-slate-900">Award Individual Student Skill</h3>
                      <p className="text-[11px] text-slate-500">
                        Skills are awarded individually per student contribution — never automatically copied to the whole team.
                      </p>
                      <div className="grid sm:grid-cols-2 gap-3">
                        <select
                          required
                          value={skillForm.studentId}
                          onChange={(e) => setSkillForm((p) => ({ ...p, studentId: e.target.value }))}
                          className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white"
                        >
                          <option value="">-- Select Team Student --</option>
                          {selectedProject.members.map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.name} ({m.rollNumber}){m.isLeader ? ' — Leader' : ''}
                            </option>
                          ))}
                        </select>
                        <select
                          value={skillForm.skillName}
                          onChange={(e) => setSkillForm((p) => ({ ...p, skillName: e.target.value }))}
                          className="px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white"
                        >
                          {PREDEFINED_INNOVATION_SKILLS.map((sk) => (
                            <option key={sk} value={sk}>{sk}</option>
                          ))}
                          <option value="__CUSTOM__">Custom Skill...</option>
                        </select>
                      </div>
                      {skillForm.skillName === '__CUSTOM__' && (
                        <input
                          type="text"
                          required
                          value={skillForm.customSkill}
                          onChange={(e) => setSkillForm((p) => ({ ...p, customSkill: e.target.value }))}
                          placeholder="Enter custom skill name"
                          className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white"
                        />
                      )}
                      <input
                        type="text"
                        value={skillForm.notes}
                        onChange={(e) => setSkillForm((p) => ({ ...p, notes: e.target.value }))}
                        placeholder="Contribution evidence note (optional)"
                        className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white"
                      />
                      <button
                        type="submit"
                        disabled={saving || selectedProject.members.length === 0}
                        className="px-4 py-2 bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs font-bold rounded-xl transition cursor-pointer"
                      >
                        {saving ? 'Awarding...' : 'Award Skill to Student'}
                      </button>
                    </form>

                    {selectedProject.members.length === 0 ? (
                      <p className="text-xs text-slate-500">Assign students to this team first before awarding skills.</p>
                    ) : (
                      <div className="space-y-3">
                        {selectedProject.members.map((member) => {
                          const stuSkills = selectedProject.skills.filter((s) => s.studentId === member.id);
                          return (
                            <div key={member.id} className="p-3.5 rounded-xl border border-slate-200 bg-white">
                              <div className="flex items-center justify-between gap-2 mb-2">
                                <span className="text-xs font-bold text-slate-900">
                                  {member.name} <span className="text-slate-400 font-mono">({member.rollNumber})</span>
                                </span>
                                <span className="text-[11px] text-slate-500">
                                  {stuSkills.length} skill{stuSkills.length === 1 ? '' : 's'}
                                </span>
                              </div>
                              {stuSkills.length === 0 ? (
                                <p className="text-[11px] text-slate-400">No individual skills awarded yet.</p>
                              ) : (
                                <div className="flex flex-wrap gap-1.5">
                                  {stuSkills.map((sk) => (
                                    <span
                                      key={sk.id}
                                      title={sk.notes || `Awarded by ${sk.awardedByName}`}
                                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-[11px] font-semibold"
                                    >
                                      <Award className="w-3 h-3" />
                                      <span>{sk.skillName}</span>
                                      <button
                                        type="button"
                                        onClick={() => handleRevokeSkill(sk.id)}
                                        className="text-teal-600 hover:text-rose-600 cursor-pointer"
                                        title="Remove skill"
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-sm text-slate-500">
              Select a team from the left panel or create a new project team to get started.
            </div>
          )}
        </div>
      </div>

      {/* Create Project & Team Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold text-slate-900">Create New Project &amp; Team</h2>
              <button type="button" onClick={() => setCreateOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateProject} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">School Name</label>
                  <select
                    value={newForm.schoolName}
                    onChange={(e) => setNewForm((p) => ({ ...p, schoolName: e.target.value }))}
                    className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white"
                  >
                    {(data?.authorizedSchools || [DEFAULT_SCHOOL_NAME]).map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Academic Year</label>
                  <input
                    type="text"
                    required
                    value={newForm.academicYear}
                    onChange={(e) => setNewForm((p) => ({ ...p, academicYear: e.target.value }))}
                    placeholder="2026-27"
                    className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Team ID (blank = auto PRG-T001)</label>
                  <input
                    type="text"
                    value={newForm.teamCode}
                    onChange={(e) => setNewForm((p) => ({ ...p, teamCode: e.target.value }))}
                    placeholder="Auto PRG-Txxx"
                    className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Project ID (blank = auto PRG-P001)</label>
                  <input
                    type="text"
                    value={newForm.projectCode}
                    onChange={(e) => setNewForm((p) => ({ ...p, projectCode: e.target.value }))}
                    placeholder="Auto PRG-Pxxx"
                    className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Team Name</label>
                  <input
                    type="text"
                    value={newForm.teamName}
                    onChange={(e) => setNewForm((p) => ({ ...p, teamName: e.target.value }))}
                    placeholder="e.g., Innovators Squad"
                    className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Project Title *</label>
                <input
                  type="text"
                  required
                  value={newForm.title}
                  onChange={(e) => setNewForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="e.g., Smart Rainwater Sensor for Campus Garden"
                  className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl"
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Problem Statement</label>
                  <textarea
                    rows={2}
                    value={newForm.problemStatement}
                    onChange={(e) => setNewForm((p) => ({ ...p, problemStatement: e.target.value }))}
                    className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Proposed Solution</label>
                  <textarea
                    rows={2}
                    value={newForm.proposedSolution}
                    onChange={(e) => setNewForm((p) => ({ ...p, proposedSolution: e.target.value }))}
                    className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              {/* Select Members */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-800">
                    Select School Students ({newForm.memberIds.length} chosen)
                  </span>
                  <input
                    type="text"
                    value={createStudentSearch}
                    onChange={(e) => setCreateStudentSearch(e.target.value)}
                    placeholder="Search name or PRG roll..."
                    className="px-2.5 py-1 text-xs border border-slate-200 rounded-lg bg-white"
                  />
                </div>
                <div className="max-h-40 overflow-y-auto grid sm:grid-cols-2 gap-1.5">
                  {(data?.eligibleStudents || [])
                    .filter(
                      (s) =>
                        !createStudentSearch.trim() ||
                        s.name.toLowerCase().includes(createStudentSearch.toLowerCase()) ||
                        s.rollNumber.toLowerCase().includes(createStudentSearch.toLowerCase())
                    )
                    .map((s) => {
                      const checked = newForm.memberIds.includes(s.id);
                      const assigned = studentTeamMap.get(s.id);
                      return (
                        <label
                          key={s.id}
                          className={`flex items-center justify-between gap-1.5 p-2 rounded-lg border text-xs cursor-pointer ${
                            checked ? 'bg-teal-50 border-teal-400' : 'bg-white border-slate-200'
                          }`}
                        >
                          <span className="flex items-center gap-1.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                const on = e.target.checked;
                                setNewForm((prev) => ({
                                  ...prev,
                                  memberIds: on
                                    ? [...prev.memberIds, s.id]
                                    : prev.memberIds.filter((x) => x !== s.id),
                                  leaderStudentId:
                                    !on && prev.leaderStudentId === s.id ? '' : prev.leaderStudentId,
                                }));
                              }}
                            />
                            <span className="truncate">{s.name} ({s.rollNumber})</span>
                          </span>
                          {assigned && (
                            <span className="text-[10px] text-amber-700 shrink-0">{assigned.split(' ')[0]}</span>
                          )}
                        </label>
                      );
                    })}
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Team Leader</label>
                  <select
                    value={newForm.leaderStudentId}
                    onChange={(e) => setNewForm((p) => ({ ...p, leaderStudentId: e.target.value }))}
                    className="w-full px-3 py-1.5 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white"
                  >
                    <option value="">-- Optional: Select Team Leader --</option>
                    {(data?.eligibleStudents || [])
                      .filter((s) => newForm.memberIds.includes(s.id))
                      .map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.rollNumber})
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-brand-navy hover:bg-slate-900 text-white text-xs sm:text-sm font-bold rounded-xl cursor-pointer"
                >
                  {saving ? 'Creating...' : 'Create Project & Team'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Members Modal */}
      {addMembersOpen && selectedProject && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto shadow-xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <UserPlus className="w-4 h-4 text-teal-700" />
                  <span>Add Members to {selectedProject.teamCode}</span>
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedProject.title} • {selectedProject.schoolName}
                </p>
              </div>
              <button type="button" onClick={() => setAddMembersOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddMembersSubmit} className="space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={addMemberSearch}
                  onChange={(e) => setAddMemberSearch(e.target.value)}
                  placeholder="Search by student name, roll ID (PRG...), or grade..."
                  className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-teal-500"
                />
              </div>

              <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                {(() => {
                  const currentIds = new Set(selectedProject.members.map((m) => m.id));
                  const q = addMemberSearch.trim().toLowerCase();
                  const candidates = (data?.eligibleStudents || []).filter(
                    (s) =>
                      s.schoolKey === selectedProject.schoolKey &&
                      !currentIds.has(s.id) &&
                      (!q ||
                        s.name.toLowerCase().includes(q) ||
                        s.rollNumber.toLowerCase().includes(q) ||
                        s.classGrade.toLowerCase().includes(q))
                  );
                  if (candidates.length === 0) {
                    return (
                      <p className="text-xs text-slate-500 text-center py-6">
                        No matching unassigned school students found.
                      </p>
                    );
                  }
                  return candidates.map((stu) => {
                    const checked = selectedAddStudentIds.includes(stu.id);
                    const otherTeam = studentTeamMap.get(stu.id);
                    return (
                      <label
                        key={stu.id}
                        className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border text-xs cursor-pointer ${
                          checked
                            ? 'bg-teal-50 border-teal-400 text-slate-900'
                            : 'bg-white border-slate-200 text-slate-700'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const on = e.target.checked;
                              setSelectedAddStudentIds((prev) =>
                                on ? [...prev, stu.id] : prev.filter((x) => x !== stu.id)
                              );
                            }}
                          />
                          <span className="truncate font-semibold">{stu.name}</span>
                          <span className="text-slate-400 font-mono shrink-0">
                            {stu.rollNumber}{stu.classGrade ? ` • Cl ${stu.classGrade}` : ''}
                          </span>
                        </span>
                        {otherTeam && (
                          <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded shrink-0">
                            In {otherTeam.split(' ')[0]}
                          </span>
                        )}
                      </label>
                    );
                  });
                })()}
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={allowTransferOnAdd}
                  onChange={(e) => setAllowTransferOnAdd(e.target.checked)}
                />
                <span>Allow transferring students who already belong to another team</span>
              </label>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
                <span className="text-xs text-slate-500 font-medium">
                  {selectedAddStudentIds.length} student{selectedAddStudentIds.length === 1 ? '' : 's'} selected
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setAddMembersOpen(false)}
                    className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving || selectedAddStudentIds.length === 0}
                    className="px-4 py-2 bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white text-xs sm:text-sm font-bold rounded-xl cursor-pointer"
                  >
                    {saving ? 'Adding...' : 'Add Selected Members'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Remove Member Confirmation Modal */}
      {removeConfirmTarget && selectedProject && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <UserMinus className="w-4 h-4 text-rose-600" />
                <span>Confirm Member Removal</span>
              </h2>
              <button
                type="button"
                onClick={() => {
                  setRemoveConfirmTarget(null);
                  setReplacementLeaderId('');
                }}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmRemoveMember} className="space-y-4">
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                Remove <span className="font-bold text-slate-900">{removeConfirmTarget.name}</span> ({removeConfirmTarget.rollNumber}) from team{' '}
                <span className="font-mono font-bold text-teal-800">{selectedProject.teamCode}</span>?
              </p>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                Only their team membership and private team access will be removed. Their student account, attendance, fees, feedback history, and previously awarded skills are preserved.
              </div>

              {selectedProject.leaderStudentId === removeConfirmTarget.id &&
                selectedProject.members.filter((m) => m.id !== removeConfirmTarget.id).length > 0 && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 space-y-2">
                    <label className="block text-xs font-bold text-amber-950">
                      This student is the current Team Leader. Select a replacement leader before removing:
                    </label>
                    <select
                      required
                      value={replacementLeaderId}
                      onChange={(e) => setReplacementLeaderId(e.target.value)}
                      className="w-full px-3 py-2 text-xs sm:text-sm border border-amber-300 rounded-lg bg-white"
                    >
                      <option value="">-- Select New Team Leader --</option>
                      {selectedProject.members
                        .filter((m) => m.id !== removeConfirmTarget.id)
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.rollNumber})
                          </option>
                        ))}
                    </select>
                  </div>
                )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setRemoveConfirmTarget(null);
                    setReplacementLeaderId('');
                  }}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    saving ||
                    (selectedProject.leaderStudentId === removeConfirmTarget.id &&
                      selectedProject.members.filter((m) => m.id !== removeConfirmTarget.id).length > 0 &&
                      !replacementLeaderId)
                  }
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs sm:text-sm font-bold rounded-xl cursor-pointer"
                >
                  {saving ? 'Removing...' : 'Confirm Remove Member'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Teacher School Access Modal (Admin Only) */}
      {mode === 'admin' && teacherPermOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-teal-700" />
                <span>Authorize Schools for Teachers</span>
              </h2>
              <button type="button" onClick={() => setTeacherPermOpen(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTeacherSchools} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Select Instructor</label>
                <select
                  value={permTeacherId}
                  onChange={(e) => {
                    const tid = e.target.value;
                    setPermTeacherId(tid);
                    const found = data?.teachers.find((t) => t.id === tid);
                    setPermSchoolsInput(found?.assignedSchools || []);
                  }}
                  className="w-full px-3 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-white"
                >
                  {(data?.teachers || []).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.designation})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">Authorized Schools</label>
                {(data?.availableSchools || [DEFAULT_SCHOOL_NAME]).map((school) => {
                  const checked = permSchoolsInput.includes(school);
                  return (
                    <label key={school} className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const on = e.target.checked;
                          setPermSchoolsInput((prev) =>
                            on ? Array.from(new Set([...prev, school])) : prev.filter((x) => x !== school)
                          );
                        }}
                      />
                      <span className="font-medium text-slate-800">{school}</span>
                    </label>
                  );
                })}

                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={customPermSchool}
                    onChange={(e) => setCustomPermSchool(e.target.value)}
                    placeholder="Add another partner school..."
                    className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-xl"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const s = customPermSchool.trim();
                      if (!s) return;
                      setPermSchoolsInput((prev) => Array.from(new Set([...prev, s])));
                      setCustomPermSchool('');
                    }}
                    className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-xs font-semibold rounded-xl cursor-pointer"
                  >
                    Add
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTeacherPermOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-brand-navy text-white text-xs font-bold rounded-xl cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Authorization'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
