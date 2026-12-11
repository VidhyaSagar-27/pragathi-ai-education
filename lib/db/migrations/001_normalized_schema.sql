-- Pragathi Learnspaces Normalized PostgreSQL Schema (Phase 2)
-- Company: PRAGATHI LEARNSPACES PRIVATE LIMITED
-- Safe idempotent DDL executed in isolated staging first; production migration requires explicit approval.

CREATE TABLE IF NOT EXISTS platform_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  settings JSONB NOT NULL,
  global_revocation_epoch INT NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS families (
  id TEXT PRIMARY KEY,
  family_code TEXT,
  primary_guardian_name TEXT,
  primary_phone TEXT,
  primary_email TEXT,
  student_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  data JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_families_phone ON families (primary_phone);
CREATE INDEX IF NOT EXISTS idx_families_email ON families (LOWER(primary_email));

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  phone TEXT,
  roll_number TEXT,
  must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  is_super_admin BOOLEAN NOT NULL DEFAULT FALSE,
  session_version INT NOT NULL DEFAULT 1,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  verified_email TEXT,
  last_password_changed_at TEXT,
  last_login TEXT,
  mfa JSONB,
  student_details JSONB,
  instructor_details JSONB,
  parent_details JSONB,
  learner_details JSONB,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_users_role_status ON users (role, status);
CREATE INDEX IF NOT EXISTS idx_users_roll_number ON users (LOWER(roll_number));
CREATE INDEX IF NOT EXISTS idx_users_email ON users (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_users_phone ON users (phone);

CREATE TABLE IF NOT EXISTS registrations (
  id TEXT PRIMARY KEY,
  registration_id TEXT,
  student_name TEXT NOT NULL,
  status TEXT NOT NULL,
  email TEXT,
  mobile_number TEXT,
  student_id TEXT,
  assigned_email TEXT,
  family_id TEXT,
  created_at TEXT NOT NULL,
  approved_at TEXT,
  data JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_registrations_status ON registrations (status);
CREATE INDEX IF NOT EXISTS idx_registrations_reg_id ON registrations (LOWER(registration_id));
CREATE INDEX IF NOT EXISTS idx_registrations_student_id ON registrations (LOWER(student_id));
CREATE INDEX IF NOT EXISTS idx_registrations_mobile ON registrations (mobile_number);

CREATE TABLE IF NOT EXISTS attendance_records (
  id TEXT PRIMARY KEY,
  attendance_date TEXT NOT NULL,
  student_id TEXT NOT NULL,
  student_roll_number TEXT NOT NULL DEFAULT '',
  student_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL,
  remarks TEXT NOT NULL DEFAULT '',
  marked_by TEXT NOT NULL,
  marked_by_name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CONSTRAINT uq_attendance_date_student UNIQUE (attendance_date, student_id)
);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance_records (attendance_date DESC);
CREATE INDEX IF NOT EXISTS idx_attendance_student ON attendance_records (student_id, attendance_date DESC);

CREATE TABLE IF NOT EXISTS fee_profiles (
  student_id TEXT PRIMARY KEY,
  total_fee NUMERIC(12, 2) NOT NULL DEFAULT 1350,
  concession_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  concession_reason TEXT NOT NULL DEFAULT '',
  amount_paid NUMERIC(12, 2) NOT NULL DEFAULT 0,
  amount_pending NUMERIC(12, 2) NOT NULL DEFAULT 1350,
  status TEXT NOT NULL DEFAULT 'PENDING',
  last_payment_date TEXT,
  next_payment_date TEXT,
  fee_notes TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_fee_profiles_status ON fee_profiles (status);

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  receipt_number TEXT NOT NULL,
  student_id TEXT NOT NULL,
  student_roll_number TEXT NOT NULL DEFAULT '',
  student_name TEXT NOT NULL DEFAULT '',
  amount NUMERIC(12, 2) NOT NULL,
  payment_date TEXT NOT NULL,
  payment_method TEXT NOT NULL,
  transaction_id TEXT,
  recorded_by TEXT NOT NULL,
  recorded_by_name TEXT NOT NULL,
  notes TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_payments_student ON payments (student_id, payment_date DESC);
CREATE INDEX IF NOT EXISTS idx_payments_receipt ON payments (receipt_number);
CREATE INDEX IF NOT EXISTS idx_payments_created ON payments (created_at DESC);

CREATE TABLE IF NOT EXISTS certificates (
  id TEXT PRIMARY KEY,
  student_id TEXT,
  roll_number TEXT,
  certificate_code TEXT,
  issued_at TEXT,
  data JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_certificates_code ON certificates (LOWER(certificate_code));
CREATE INDEX IF NOT EXISTS idx_certificates_student ON certificates (student_id);

CREATE TABLE IF NOT EXISTS curriculum_modules (
  id INT PRIMARY KEY,
  number INT NOT NULL,
  title TEXT NOT NULL,
  data JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_modules_number ON curriculum_modules (number);

CREATE TABLE IF NOT EXISTS study_materials (
  id TEXT PRIMARY KEY,
  module_id INT,
  created_at TEXT,
  data JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_materials_module ON study_materials (module_id);

CREATE TABLE IF NOT EXISTS video_lessons (
  id TEXT PRIMARY KEY,
  module_id INT,
  created_at TEXT,
  data JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_videos_module ON video_lessons (module_id);

CREATE TABLE IF NOT EXISTS quizzes (
  id TEXT PRIMARY KEY,
  module_id INT,
  created_at TEXT,
  data JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_quizzes_module ON quizzes (module_id);

CREATE TABLE IF NOT EXISTS quiz_submissions (
  id TEXT PRIMARY KEY,
  quiz_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  submitted_at TEXT,
  data JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_quiz_sub_student ON quiz_submissions (student_id, submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_quiz_sub_quiz ON quiz_submissions (quiz_id);

CREATE TABLE IF NOT EXISTS assignments (
  id TEXT PRIMARY KEY,
  module_id INT,
  created_at TEXT,
  data JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_assignments_module ON assignments (module_id);

CREATE TABLE IF NOT EXISTS assignment_submissions (
  id TEXT PRIMARY KEY,
  assignment_id TEXT NOT NULL,
  student_id TEXT NOT NULL,
  submitted_at TEXT,
  data JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_assign_sub_student ON assignment_submissions (student_id, submitted_at DESC);

CREATE TABLE IF NOT EXISTS cms_items (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TEXT,
  data JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_cms_items_kind ON cms_items (kind, sort_order);

CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY,
  created_at TEXT,
  data JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS support_inquiries (
  id TEXT PRIMARY KEY,
  status TEXT,
  created_at TEXT,
  data JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS notifications_log (
  id TEXT PRIMARY KEY,
  created_at TEXT,
  data JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS in_app_notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  created_at TEXT,
  data JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_in_app_notif_user ON in_app_notifications (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS automation_logs (
  id TEXT PRIMARY KEY,
  created_at TEXT,
  data JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  performed_by TEXT,
  timestamp TEXT NOT NULL,
  data JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_timestamp ON audit_logs (timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs (action);

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  data JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS duplicate_logs (
  id TEXT PRIMARY KEY,
  created_at TEXT,
  data JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS help_requests (
  id TEXT PRIMARY KEY,
  created_at TEXT,
  data JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS pending_signups (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  phone TEXT,
  class_grade TEXT,
  school_name TEXT,
  parent_name TEXT,
  location TEXT,
  password_hash TEXT NOT NULL,
  expires_at BIGINT NOT NULL,
  created_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pending_signups_expires ON pending_signups (expires_at);

CREATE TABLE IF NOT EXISTS revoked_tokens (
  jti TEXT PRIMARY KEY,
  user_id TEXT,
  revoked_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL,
  reason TEXT
);
CREATE INDEX IF NOT EXISTS idx_revoked_tokens_expires ON revoked_tokens (expires_at);

CREATE TABLE IF NOT EXISTS otp_challenges (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  identifier TEXT NOT NULL,
  email TEXT NOT NULL,
  purpose TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  expires_at BIGINT NOT NULL,
  attempts INT NOT NULL DEFAULT 0,
  max_attempts INT NOT NULL DEFAULT 5,
  used BOOLEAN NOT NULL DEFAULT FALSE,
  created_at BIGINT NOT NULL,
  last_sent_at BIGINT NOT NULL,
  send_count_window_start BIGINT NOT NULL,
  send_count_in_window INT NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_otp_email_purpose ON otp_challenges (LOWER(email), purpose, used);
CREATE INDEX IF NOT EXISTS idx_otp_expires ON otp_challenges (expires_at);

CREATE TABLE IF NOT EXISTS rate_limit_buckets (
  key TEXT PRIMARY KEY,
  count INT NOT NULL,
  reset_at BIGINT NOT NULL,
  locked_until BIGINT
);
CREATE INDEX IF NOT EXISTS idx_rate_limit_reset ON rate_limit_buckets (reset_at);

CREATE TABLE IF NOT EXISTS courses (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL,
  level TEXT NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 0,
  data JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_courses_published ON courses (is_published, sort_order);

CREATE TABLE IF NOT EXISTS course_enrollments (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  progress_percent INT NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  data JSONB NOT NULL,
  CONSTRAINT uq_course_user UNIQUE (course_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_course_enrollments_user ON course_enrollments (user_id);

CREATE TABLE IF NOT EXISTS internships (
  id TEXT PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'OPEN',
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  data JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS internship_applications (
  id TEXT PRIMARY KEY,
  internship_id TEXT NOT NULL,
  email TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'SUBMITTED',
  created_at TEXT NOT NULL,
  data JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_intern_app_email ON internship_applications (LOWER(email));

CREATE TABLE IF NOT EXISTS student_projects (
  id TEXT PRIMARY KEY,
  category TEXT NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TEXT NOT NULL,
  data JSONB NOT NULL
);

CREATE TABLE IF NOT EXISTS crm_leads (
  id TEXT PRIMARY KEY,
  source TEXT NOT NULL,
  stage TEXT NOT NULL DEFAULT 'NEW',
  priority TEXT NOT NULL DEFAULT 'MEDIUM',
  assigned_to TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  data JSONB NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_crm_leads_stage ON crm_leads (stage, updated_at DESC);

CREATE TABLE IF NOT EXISTS service_catalog (
  id TEXT PRIMARY KEY,
  sort_order INT NOT NULL DEFAULT 0,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  data JSONB NOT NULL
);
