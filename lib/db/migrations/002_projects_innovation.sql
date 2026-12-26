-- Migration: 002_projects_innovation
-- Student Projects & Innovation Management Module (Multi-School, Multi-Year, Role-Scoped)

CREATE TABLE IF NOT EXISTS innovation_projects (
  id TEXT PRIMARY KEY,
  project_code TEXT UNIQUE NOT NULL,
  school_name TEXT NOT NULL,
  school_key TEXT NOT NULL,
  academic_year TEXT NOT NULL,
  title TEXT NOT NULL,
  overview TEXT NOT NULL DEFAULT '',
  problem_statement TEXT NOT NULL DEFAULT '',
  proposed_solution TEXT NOT NULL DEFAULT '',
  objectives TEXT NOT NULL DEFAULT '',
  expected_outcome TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'NOT_STARTED' CHECK (status IN ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED')),
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS project_teams (
  id TEXT PRIMARY KEY,
  team_code TEXT UNIQUE NOT NULL,
  team_name TEXT NOT NULL DEFAULT '',
  project_id TEXT UNIQUE NOT NULL REFERENCES innovation_projects(id) ON DELETE CASCADE,
  school_name TEXT NOT NULL,
  school_key TEXT NOT NULL,
  academic_year TEXT NOT NULL,
  leader_student_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  created_by TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS project_team_members (
  id TEXT PRIMARY KEY,
  team_id TEXT NOT NULL REFERENCES project_teams(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  school_key TEXT NOT NULL,
  academic_year TEXT NOT NULL,
  joined_at TEXT NOT NULL,
  UNIQUE (team_id, student_id),
  UNIQUE (student_id, school_key, academic_year)
);

CREATE TABLE IF NOT EXISTS project_teacher_assignments (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES innovation_projects(id) ON DELETE CASCADE,
  teacher_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  assigned_by TEXT,
  assigned_at TEXT NOT NULL,
  UNIQUE (project_id, teacher_id)
);

CREATE TABLE IF NOT EXISTS project_media (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES innovation_projects(id) ON DELETE CASCADE,
  data_url TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  byte_size INTEGER NOT NULL DEFAULT 0,
  uploaded_by TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS project_gallery_items (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES innovation_projects(id) ON DELETE CASCADE,
  media_type TEXT NOT NULL CHECK (media_type IN ('PROJECT_PHOTO', 'PROTOTYPE_PHOTO', 'DEMO_VIDEO', 'FINAL_DOCUMENT')),
  title TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  media_id TEXT REFERENCES project_media(id) ON DELETE SET NULL,
  external_url TEXT NOT NULL DEFAULT '',
  mime_type TEXT NOT NULL DEFAULT '',
  file_size INTEGER NOT NULL DEFAULT 0,
  is_approved_for_team BOOLEAN NOT NULL DEFAULT TRUE,
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  uploaded_by TEXT,
  uploaded_by_name TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS project_feedback (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES innovation_projects(id) ON DELETE CASCADE,
  feedback_type TEXT NOT NULL CHECK (feedback_type IN ('OBSERVATION', 'SUGGESTION', 'IMPROVEMENT', 'GENERAL')),
  comment TEXT NOT NULL,
  author_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL,
  author_role TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS student_project_skills (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id TEXT NOT NULL REFERENCES innovation_projects(id) ON DELETE CASCADE,
  skill_name TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  awarded_by TEXT REFERENCES users(id) ON DELETE SET NULL,
  awarded_by_name TEXT NOT NULL,
  awarded_at TEXT NOT NULL,
  UNIQUE (student_id, project_id, skill_name)
);

CREATE INDEX IF NOT EXISTS idx_innovation_projects_school_year ON innovation_projects(school_key, academic_year);
CREATE INDEX IF NOT EXISTS idx_project_teams_school_year ON project_teams(school_key, academic_year);
CREATE INDEX IF NOT EXISTS idx_project_team_members_student ON project_team_members(student_id);
CREATE INDEX IF NOT EXISTS idx_project_team_members_team ON project_team_members(team_id);
CREATE INDEX IF NOT EXISTS idx_project_teacher_assign_teacher ON project_teacher_assignments(teacher_id);
CREATE INDEX IF NOT EXISTS idx_project_gallery_project ON project_gallery_items(project_id, is_approved_for_team);
CREATE INDEX IF NOT EXISTS idx_project_feedback_project ON project_feedback(project_id, created_at);
CREATE INDEX IF NOT EXISTS idx_student_project_skills_student ON student_project_skills(student_id, project_id);

INSERT INTO app_sequences (name, last_value) VALUES ('innovation_project_code', 0) ON CONFLICT (name) DO NOTHING;
INSERT INTO app_sequences (name, last_value) VALUES ('innovation_team_code', 0) ON CONFLICT (name) DO NOTHING;
