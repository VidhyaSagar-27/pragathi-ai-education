-- Production Runtime Grants for 002_projects_innovation
-- Execute as database owner (neondb_owner) after applying 002_projects_innovation.sql

GRANT SELECT, INSERT, UPDATE, DELETE ON
  innovation_projects,
  project_teams,
  project_team_members,
  project_teacher_assignments,
  project_media,
  project_gallery_items,
  project_feedback,
  student_project_skills
TO pragathi_runtime;
