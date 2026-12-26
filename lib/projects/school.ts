import type { User } from '@/lib/db/types';
import type {
  ProjectFeedbackType,
  ProjectGalleryMediaType,
  ProjectProgressStatus,
  ProjectStudentSummary,
  ProjectTeacherSummary,
} from './types';

export const DEFAULT_SCHOOL_NAME = 'Sree Ramakrishna Vidyalayam E.M. High School';
export const DEFAULT_SCHOOL_KEY = 'sree_ramakrishna_vidyalayam';
export const DEFAULT_ACADEMIC_YEAR = '2026-27';

export const PREDEFINED_INNOVATION_SKILLS = [
  'Problem Solving',
  'Creativity',
  'Teamwork',
  'Critical Thinking',
  'Research Skills',
  'Practical Innovation',
  'Technical Skills',
  'Communication',
] as const;

export const PROJECT_STATUS_LABELS: Record<ProjectProgressStatus, string> = {
  NOT_STARTED: 'Not Started',
  IN_PROGRESS: 'In Progress',
  COMPLETED: 'Completed',
};

export const MEDIA_TYPE_LABELS: Record<ProjectGalleryMediaType, string> = {
  PROJECT_PHOTO: 'Project Photograph',
  PROTOTYPE_PHOTO: 'Prototype Photograph',
  DEMO_VIDEO: 'Demonstration Video',
  FINAL_DOCUMENT: 'Final Documentation',
};

export const FEEDBACK_TYPE_LABELS: Record<ProjectFeedbackType, string> = {
  OBSERVATION: 'Observation',
  SUGGESTION: 'Suggestion',
  IMPROVEMENT: 'Improvement Recommendation',
  GENERAL: 'General Feedback',
};

/**
 * Normalizes minor spelling/punctuation differences across school records
 * (e.g., "Sri Rama Krishna Vidyalayam", "Sree Ramakrishna Vidyalayam E.M. High School")
 * into one stable canonical key without altering stored user records.
 */
export function normalizeSchoolKey(raw?: string | null): string {
  const cleaned = String(raw || '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!cleaned) return '';

  const compact = cleaned
    .replace(/\b(e\s*m|english\s+medium|high\s+school|school|hs)\b/g, ' ')
    .replace(/\brama\s+krishna\b/g, 'ramakrishna')
    .replace(/\b(sri|shri|sree)\b/g, 'sree')
    .replace(/\s+/g, ' ')
    .trim();

  if (
    compact.includes('ramakrishna vidyalayam') ||
    compact.includes('ramakrishnavidyalayam')
  ) {
    return DEFAULT_SCHOOL_KEY;
  }

  return compact.replace(/\s+/g, '_') || cleaned.replace(/\s+/g, '_');
}

export function canonicalizeSchoolName(raw?: string | null): string {
  const key = normalizeSchoolKey(raw);
  if (!key || key === DEFAULT_SCHOOL_KEY) {
    return DEFAULT_SCHOOL_NAME;
  }
  return String(raw || '').trim();
}

export function normalizeAcademicYear(raw?: string | null): string {
  const cleaned = String(raw || '')
    .replace(/[–—]/g, '-')
    .replace(/\s+/g, '')
    .trim();
  return cleaned || DEFAULT_ACADEMIC_YEAR;
}

/**
 * Projects strictly non-PII student metadata needed for team membership and display.
 * Never exposes email, phone, DOB, address, parent contact, fee data, or biometrics.
 */
export function toProjectStudentSummary(user: User, extra?: { joinedAt?: string; isLeader?: boolean }): ProjectStudentSummary {
  const rawSchool = user.studentDetails?.schoolName || DEFAULT_SCHOOL_NAME;
  return {
    id: user.id,
    name: user.name,
    rollNumber:
      user.rollNumber ||
      user.studentDetails?.rollNumber ||
      user.studentDetails?.studentId ||
      '',
    classGrade: user.studentDetails?.classGrade || '',
    section: user.studentDetails?.section || undefined,
    schoolName: rawSchool,
    schoolKey: normalizeSchoolKey(rawSchool) || DEFAULT_SCHOOL_KEY,
    ...(extra?.joinedAt ? { joinedAt: extra.joinedAt } : {}),
    ...(extra?.isLeader !== undefined ? { isLeader: extra.isLeader } : {}),
  };
}

export function toProjectTeacherSummary(user: User): ProjectTeacherSummary {
  return {
    id: user.id,
    name: user.name,
    designation: user.instructorDetails?.designation || 'Faculty Mentor',
    assignedSchools: Array.isArray(user.instructorDetails?.assignedSchools)
      ? user.instructorDetails!.assignedSchools!.map((s) => canonicalizeSchoolName(s))
      : [],
  };
}
