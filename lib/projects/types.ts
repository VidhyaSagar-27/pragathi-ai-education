export type ProjectProgressStatus = 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';

export type ProjectGalleryMediaType =
  | 'PROJECT_PHOTO'
  | 'PROTOTYPE_PHOTO'
  | 'DEMO_VIDEO'
  | 'FINAL_DOCUMENT';

export type ProjectFeedbackType =
  | 'OBSERVATION'
  | 'SUGGESTION'
  | 'IMPROVEMENT'
  | 'GENERAL';

export interface ProjectStudentSummary {
  id: string;
  name: string;
  rollNumber: string;
  classGrade: string;
  section?: string;
  schoolName: string;
  schoolKey: string;
  joinedAt?: string;
  isLeader?: boolean;
}

export interface ProjectTeacherSummary {
  id: string;
  name: string;
  designation: string;
  assignedSchools: string[];
}

export interface ProjectGalleryEntry {
  id: string;
  projectId: string;
  mediaType: ProjectGalleryMediaType;
  title: string;
  caption: string;
  mediaId?: string;
  mediaUrl: string;
  mimeType: string;
  fileSize: number;
  isApprovedForTeam: boolean;
  isPublic: boolean;
  uploadedBy: string;
  uploadedByName: string;
  createdAt: string;
}

export interface ProjectFeedbackEntry {
  id: string;
  projectId: string;
  feedbackType: ProjectFeedbackType;
  comment: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentEarnedSkill {
  id: string;
  studentId: string;
  studentName?: string;
  studentRollNumber?: string;
  projectId: string;
  skillName: string;
  notes: string;
  awardedBy: string;
  awardedByName: string;
  awardedAt: string;
}

export interface InnovationProjectBundle {
  id: string;
  projectCode: string;
  teamId: string;
  teamCode: string;
  teamName: string;
  schoolName: string;
  schoolKey: string;
  academicYear: string;
  title: string;
  overview: string;
  problemStatement: string;
  proposedSolution: string;
  objectives: string;
  expectedOutcome: string;
  status: ProjectProgressStatus;
  isPublic: boolean;
  leaderStudentId: string | null;
  members: ProjectStudentSummary[];
  assignedTeachers: Array<{ id: string; name: string; designation: string; assignedAt: string }>;
  gallery: ProjectGalleryEntry[];
  feedback: ProjectFeedbackEntry[];
  skills: StudentEarnedSkill[];
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentPortalProjectResponse {
  assigned: boolean;
  schemaReady: boolean;
  student?: ProjectStudentSummary;
  project?: {
    id: string;
    projectCode: string;
    teamId: string;
    teamCode: string;
    teamName: string;
    schoolName: string;
    academicYear: string;
    title: string;
    overview: string;
    problemStatement: string;
    proposedSolution: string;
    objectives: string;
    expectedOutcome: string;
    status: ProjectProgressStatus;
    leader: ProjectStudentSummary | null;
    members: ProjectStudentSummary[];
    assignedTeachers: Array<{ id: string; name: string; designation: string }>;
    gallery: ProjectGalleryEntry[];
    feedback: ProjectFeedbackEntry[];
    mySkills: StudentEarnedSkill[];
  };
}
