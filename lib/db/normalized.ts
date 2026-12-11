import { getSqlClient, runSqlTransaction, invalidateDbCache, getNextAtomicSequence } from './index';
import type {
  DatabaseSchema,
  User,
  StudentRegistration,
  AttendanceRecord,
  AttendanceStatus,
  PaymentRecord,
  PaymentMethod,
  FeePaymentStatus,
  StudentFeeRecord,
  Family,
  CertificateItem,
  ModuleItem,
  StudyMaterial,
  VideoItem,
  Quiz,
  QuizSubmission,
  Assignment,
  StudentAssignmentSubmission,
  Announcement,
  ContactMessage,
  NotificationLog,
  InAppNotification,
  AutomationLog,
  AuditLogEntry,
  PushSubscriptionItem,
  DuplicateAttemptLog,
  AdminHelpRequest,
  RevokedTokenEntry,
  OtpChallengeRecord,
  RateLimitDbBucket,
  PendingSignupRecord,
} from './types';

let normalizedActiveCache: { active: boolean; checkedAt: number } | null = null;
const NORMALIZED_ACTIVE_TTL_MS = 15_000;
const NORMALIZED_INACTIVE_TTL_MS = 1_000;

export function resetNormalizedDetectionCache(): void {
  normalizedActiveCache = null;
}

export async function hasNormalizedTables(forceCheck = false): Promise<boolean> {
  const now = Date.now();
  const ttl = normalizedActiveCache?.active ? NORMALIZED_ACTIVE_TTL_MS : NORMALIZED_INACTIVE_TTL_MS;
  if (!forceCheck && normalizedActiveCache && now - normalizedActiveCache.checkedAt < ttl) {
    return normalizedActiveCache.active;
  }
  try {
    const sql = getSqlClient();
    const regCheck = await sql`
      SELECT
        to_regclass('public.users') IS NOT NULL AS has_users,
        to_regclass('public.platform_settings') IS NOT NULL AS has_settings
    `;
    const hasSchema = Boolean(regCheck?.[0]?.has_users && regCheck?.[0]?.has_settings);
    if (!hasSchema) {
      normalizedActiveCache = { active: false, checkedAt: now };
      return false;
    }
    const rowCheck = await sql`SELECT 1 AS ok FROM platform_settings WHERE id = 'default' LIMIT 1`;
    const active = Boolean(rowCheck && rowCheck.length > 0);
    normalizedActiveCache = { active, checkedAt: now };
    return active;
  } catch {
    normalizedActiveCache = { active: false, checkedAt: now };
    return false;
  }
}

function parseJsonVal<T>(val: any): T {
  if (typeof val === 'string') return JSON.parse(val) as T;
  return val as T;
}

export async function loadNormalizedDatabase(): Promise<DatabaseSchema | null> {
  const active = await hasNormalizedTables();
  if (!active) return null;

  const sql = getSqlClient();
  const [
    settingsRows,
    userRows,
    familyRows,
    regRows,
    attendanceRows,
    feeRows,
    paymentRows,
    certRows,
    moduleRows,
    materialRows,
    videoRows,
    quizRows,
    quizSubRows,
    assignmentRows,
    assignSubRows,
    cmsRows,
    announcementRows,
    messageRows,
    notifRows,
    inAppRows,
    automationRows,
    auditRows,
    pushRows,
    dupRows,
    helpRows,
    pendingRows,
    revokedRows,
    otpRows,
    rlRows,
    courseRows,
    courseEnrollRows,
    internshipRows,
    internshipAppRows,
    projectRows,
    crmRows,
    serviceRows,
  ] = await Promise.all([
    sql`SELECT settings, global_revocation_epoch FROM platform_settings WHERE id = 'default' LIMIT 1`,
    sql`SELECT * FROM users ORDER BY created_at ASC, id ASC`,
    sql`SELECT data FROM families`,
    sql`SELECT data FROM registrations ORDER BY created_at DESC`,
    sql`SELECT * FROM attendance_records ORDER BY attendance_date DESC, id ASC`,
    sql`SELECT * FROM fee_profiles`,
    sql`SELECT * FROM payments ORDER BY created_at DESC, id ASC`,
    sql`SELECT data FROM certificates`,
    sql`SELECT data FROM curriculum_modules ORDER BY number ASC`,
    sql`SELECT data FROM study_materials`,
    sql`SELECT data FROM video_lessons`,
    sql`SELECT data FROM quizzes`,
    sql`SELECT data FROM quiz_submissions`,
    sql`SELECT data FROM assignments`,
    sql`SELECT data FROM assignment_submissions`,
    sql`SELECT kind, data FROM cms_items ORDER BY sort_order ASC, id ASC`,
    sql`SELECT data FROM announcements`,
    sql`SELECT data FROM support_inquiries`,
    sql`SELECT data FROM notifications_log`,
    sql`SELECT data FROM in_app_notifications`,
    sql`SELECT data FROM automation_logs`,
    sql`SELECT data FROM audit_logs ORDER BY timestamp DESC`,
    sql`SELECT data FROM push_subscriptions`,
    sql`SELECT data FROM duplicate_logs`,
    sql`SELECT data FROM help_requests`,
    sql`SELECT * FROM pending_signups`,
    sql`SELECT * FROM revoked_tokens`,
    sql`SELECT * FROM otp_challenges`,
    sql`SELECT * FROM rate_limit_buckets`,
    sql`SELECT data FROM courses ORDER BY sort_order ASC`,
    sql`SELECT data FROM course_enrollments`,
    sql`SELECT data FROM internships`,
    sql`SELECT data FROM internship_applications ORDER BY created_at DESC`,
    sql`SELECT data FROM student_projects ORDER BY created_at DESC`,
    sql`SELECT data FROM crm_leads ORDER BY updated_at DESC`,
    sql`SELECT data FROM service_catalog ORDER BY sort_order ASC`,
  ]);

  if (!settingsRows || settingsRows.length === 0) return null;

  const feeByStudent = new Map<string, any>();
  for (const fp of feeRows || []) {
    feeByStudent.set(fp.student_id, fp);
  }

  const users: User[] = (userRows || []).map((r: any) => {
    const u: User = {
      id: r.id,
      name: r.name,
      email: r.email || undefined,
      passwordHash: r.password_hash,
      role: r.role,
      status: r.status,
      phone: r.phone || undefined,
      rollNumber: r.roll_number || undefined,
      mustChangePassword: Boolean(r.must_change_password),
      isSuperAdmin: Boolean(r.is_super_admin),
      sessionVersion: Number(r.session_version ?? 1),
      emailVerified: Boolean(r.email_verified),
      verifiedEmail: r.verified_email || undefined,
      lastPasswordChangedAt: r.last_password_changed_at || undefined,
      lastLogin: r.last_login || undefined,
      mfa: r.mfa ? parseJsonVal(r.mfa) : undefined,
      studentDetails: r.student_details ? parseJsonVal(r.student_details) : undefined,
      instructorDetails: r.instructor_details ? parseJsonVal(r.instructor_details) : undefined,
      parentDetails: r.parent_details ? parseJsonVal(r.parent_details) : undefined,
      learnerDetails: r.learner_details ? parseJsonVal(r.learner_details) : undefined,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };

    const fp = feeByStudent.get(u.id);
    if (fp && u.studentDetails) {
      const feeRec: StudentFeeRecord = {
        totalFee: Number(fp.total_fee),
        concessionAmount: Number(fp.concession_amount),
        concessionReason: fp.concession_reason || '',
        amountPaid: Number(fp.amount_paid),
        amountPending: Number(fp.amount_pending),
        status: fp.status as FeePaymentStatus,
        lastPaymentDate: fp.last_payment_date || undefined,
        nextPaymentDate: fp.next_payment_date || undefined,
        feeNotes: fp.fee_notes || '',
      };
      u.studentDetails.feeRecord = feeRec;
    }
    return u;
  });

  const activities: any[] = [];
  const gallery: any[] = [];
  const achievements: any[] = [];
  const testimonials: any[] = [];
  const partnerships: any[] = [];
  for (const row of cmsRows || []) {
    const item = parseJsonVal<any>(row.data);
    if (row.kind === 'ACTIVITY') activities.push(item);
    else if (row.kind === 'GALLERY') gallery.push(item);
    else if (row.kind === 'ACHIEVEMENT') achievements.push(item);
    else if (row.kind === 'TESTIMONIAL') testimonials.push(item);
    else if (row.kind === 'PARTNERSHIP') partnerships.push(item);
  }

  const attendance: AttendanceRecord[] = (attendanceRows || []).map((a: any) => ({
    id: a.id,
    date: a.attendance_date,
    studentId: a.student_id,
    studentRollNumber: a.student_roll_number || '',
    studentName: a.student_name || '',
    status: a.status as AttendanceStatus,
    remarks: a.remarks || '',
    markedBy: a.marked_by,
    markedByName: a.marked_by_name,
    createdAt: a.created_at,
    updatedAt: a.updated_at,
  }));

  const payments: PaymentRecord[] = (paymentRows || []).map((p: any) => ({
    id: p.id,
    receiptNumber: p.receipt_number,
    studentId: p.student_id,
    studentRollNumber: p.student_roll_number || '',
    studentName: p.student_name || '',
    amount: Number(p.amount),
    paymentDate: p.payment_date,
    paymentMethod: p.payment_method as PaymentMethod,
    transactionId: p.transaction_id || undefined,
    recordedBy: p.recorded_by,
    recordedByName: p.recorded_by_name,
    notes: p.notes || undefined,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
  }));

  const rateLimitBuckets: Record<string, RateLimitDbBucket> = {};
  for (const b of rlRows || []) {
    rateLimitBuckets[b.key] = {
      count: Number(b.count),
      resetAt: Number(b.reset_at),
      lockedUntil: b.locked_until !== null && b.locked_until !== undefined ? Number(b.locked_until) : undefined,
    };
  }

  const pendingSignups: PendingSignupRecord[] = (pendingRows || []).map((ps: any) => ({
    id: ps.id,
    email: ps.email,
    name: ps.name,
    phone: ps.phone || undefined,
    classGrade: ps.class_grade || undefined,
    schoolName: ps.school_name || undefined,
    parentName: ps.parent_name || undefined,
    location: ps.location || undefined,
    passwordHash: ps.password_hash,
    expiresAt: Number(ps.expires_at),
    createdAt: Number(ps.created_at),
  }));

  const revokedTokens: RevokedTokenEntry[] = (revokedRows || []).map((rt: any) => ({
    jti: rt.jti,
    exp: Number(rt.expires_at),
  }));

  const otpChallenges: OtpChallengeRecord[] = (otpRows || []).map((c: any) => ({
    id: c.id,
    userId: c.user_id || undefined,
    identifier: c.identifier,
    email: c.email,
    purpose: c.purpose,
    codeHash: c.code_hash,
    salt: c.salt,
    expiresAt: Number(c.expires_at),
    attempts: Number(c.attempts),
    maxAttempts: Number(c.max_attempts),
    used: Boolean(c.used),
    createdAt: Number(c.created_at),
    lastSentAt: Number(c.last_sent_at),
    sendCountWindowStart: Number(c.send_count_window_start),
    sendCountInWindow: Number(c.send_count_in_window),
  }));

  return {
    settings: parseJsonVal(settingsRows[0].settings),
    globalRevocationEpoch: Number(settingsRows[0].global_revocation_epoch || 1),
    users,
    families: (familyRows || []).map((r: any) => parseJsonVal<Family>(r.data)),
    registrations: (regRows || []).map((r: any) => parseJsonVal<StudentRegistration>(r.data)),
    attendance,
    payments,
    certificates: (certRows || []).map((r: any) => parseJsonVal<CertificateItem>(r.data)),
    modules: (moduleRows || []).map((r: any) => parseJsonVal<ModuleItem>(r.data)),
    materials: (materialRows || []).map((r: any) => parseJsonVal<StudyMaterial>(r.data)),
    videos: (videoRows || []).map((r: any) => parseJsonVal<VideoItem>(r.data)),
    quizzes: (quizRows || []).map((r: any) => parseJsonVal<Quiz>(r.data)),
    quizSubmissions: (quizSubRows || []).map((r: any) => parseJsonVal<QuizSubmission>(r.data)),
    assignments: (assignmentRows || []).map((r: any) => parseJsonVal<Assignment>(r.data)),
    assignmentSubmissions: (assignSubRows || []).map((r: any) => parseJsonVal<StudentAssignmentSubmission>(r.data)),
    activities,
    gallery,
    achievements,
    testimonials,
    partnerships,
    announcements: (announcementRows || []).map((r: any) => parseJsonVal<Announcement>(r.data)),
    messages: (messageRows || []).map((r: any) => parseJsonVal<ContactMessage>(r.data)),
    notifications: (notifRows || []).map((r: any) => parseJsonVal<NotificationLog>(r.data)),
    inAppNotifications: (inAppRows || []).map((r: any) => parseJsonVal<InAppNotification>(r.data)),
    automationLogs: (automationRows || []).map((r: any) => parseJsonVal<AutomationLog>(r.data)),
    auditLogs: (auditRows || []).map((r: any) => parseJsonVal<AuditLogEntry>(r.data)),
    pushSubscriptions: (pushRows || []).map((r: any) => parseJsonVal<PushSubscriptionItem>(r.data)),
    duplicateLogs: (dupRows || []).map((r: any) => parseJsonVal<DuplicateAttemptLog>(r.data)),
    helpRequests: (helpRows || []).map((r: any) => parseJsonVal<AdminHelpRequest>(r.data)),
    pendingSignups,
    revokedTokens,
    otpChallenges,
    rateLimitBuckets,
    courses: (courseRows || []).map((r: any) => parseJsonVal<any>(r.data)),
    courseEnrollments: (courseEnrollRows || []).map((r: any) => parseJsonVal<any>(r.data)),
    internships: (internshipRows || []).map((r: any) => parseJsonVal<any>(r.data)),
    internshipApplications: (internshipAppRows || []).map((r: any) => parseJsonVal<any>(r.data)),
    studentProjects: (projectRows || []).map((r: any) => parseJsonVal<any>(r.data)),
    crmLeads: (crmRows || []).map((r: any) => parseJsonVal<any>(r.data)),
    serviceCatalog: (serviceRows || []).map((r: any) => parseJsonVal<any>(r.data)),
  };
}

/**
 * Synchronizes a DatabaseSchema snapshot atomically into all normalized PostgreSQL tables.
 * Uses set-based JSONB unnesting inside a single transaction for maximum throughput and zero partial writes.
 */
export async function syncNormalizedDatabase(db: DatabaseSchema): Promise<void> {
  const cmsRecords = [
    ...(db.activities || []).map((item, idx) => ({ id: item.id, kind: 'ACTIVITY', sortOrder: idx, createdAt: (item as any).eventDate || (item as any).date || null, data: item })),
    ...(db.gallery || []).map((item, idx) => ({ id: item.id, kind: 'GALLERY', sortOrder: idx, createdAt: null, data: item })),
    ...(db.achievements || []).map((item, idx) => ({ id: item.id, kind: 'ACHIEVEMENT', sortOrder: idx, createdAt: null, data: item })),
    ...(db.testimonials || []).map((item, idx) => ({ id: item.id, kind: 'TESTIMONIAL', sortOrder: idx, createdAt: null, data: item })),
    ...(db.partnerships || []).map((item, idx) => ({ id: item.id, kind: 'PARTNERSHIP', sortOrder: idx, createdAt: item.createdAt || null, data: item })),
  ];

  // Disambiguate any historical duplicate payment IDs (from pre-Phase2 length+1 collisions)
  // without dropping any legitimate payment transaction.
  const seenPaymentIds = new Set<string>();
  const normalizedPayments = (db.payments || []).map((p, idx) => {
    let safeId = p.id;
    if (seenPaymentIds.has(safeId)) {
      safeId = `${p.id}__${p.receiptNumber || idx}`;
    }
    seenPaymentIds.add(safeId);
    return safeId === p.id ? p : { ...p, id: safeId };
  });

  // Deduplicate attendance by (date, studentId), keeping latest updatedAt
  const dedupedAttendanceMap = new Map<string, AttendanceRecord>();
  for (const a of db.attendance || []) {
    const key = `${a.date}__${a.studentId}`;
    const existing = dedupedAttendanceMap.get(key);
    if (!existing || (a.updatedAt || '') >= (existing.updatedAt || '')) {
      dedupedAttendanceMap.set(key, a);
    }
  }
  const dedupedAttendance = Array.from(dedupedAttendanceMap.values());

  // Derive fee_profiles rows for every student who has a feeRecord
  const feeProfileRows: any[] = [];
  for (const u of db.users || []) {
    if (u.role === 'STUDENT' && u.studentDetails?.feeRecord) {
      const f = u.studentDetails.feeRecord;
      feeProfileRows.push({
        studentId: u.id,
        totalFee: Number(f.totalFee ?? 1350),
        concessionAmount: Number(f.concessionAmount ?? 0),
        concessionReason: f.concessionReason || '',
        amountPaid: Number(f.amountPaid ?? 0),
        amountPending: Number(f.amountPending ?? 0),
        status: f.status || 'PENDING',
        lastPaymentDate: f.lastPaymentDate || null,
        nextPaymentDate: f.nextPaymentDate || null,
        feeNotes: f.feeNotes || '',
        updatedAt: u.updatedAt || new Date().toISOString(),
      });
    }
  }

  const rlRows = Object.entries(db.rateLimitBuckets || {}).map(([key, bucket]) => ({
    key,
    count: bucket.count,
    resetAt: bucket.resetAt,
    lockedUntil: bucket.lockedUntil ?? null,
  }));

  const statements = [
    {
      text: `INSERT INTO platform_settings (id, settings, global_revocation_epoch, updated_at)
             VALUES ('default', $1::jsonb, $2, NOW())
             ON CONFLICT (id) DO UPDATE SET settings = EXCLUDED.settings, global_revocation_epoch = EXCLUDED.global_revocation_epoch, updated_at = NOW()`,
      params: [JSON.stringify(db.settings), Number(db.globalRevocationEpoch || 1)],
    },
    {
      text: `DELETE FROM users WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.users || []).map((u) => u.id)],
    },
    {
      text: `INSERT INTO users (id, name, email, password_hash, role, status, phone, roll_number, must_change_password, is_super_admin, session_version, email_verified, verified_email, last_password_changed_at, last_login, mfa, student_details, instructor_details, parent_details, learner_details, created_at, updated_at)
             SELECT
               r->>'id',
               r->>'name',
               NULLIF(r->>'email', ''),
               r->>'passwordHash',
               r->>'role',
               COALESCE(r->>'status', 'ACTIVE'),
               NULLIF(r->>'phone', ''),
               NULLIF(r->>'rollNumber', ''),
               COALESCE((r->>'mustChangePassword')::boolean, false),
               COALESCE((r->>'isSuperAdmin')::boolean, false),
               COALESCE((r->>'sessionVersion')::int, 1),
               COALESCE((r->>'emailVerified')::boolean, false),
               NULLIF(r->>'verifiedEmail', ''),
               NULLIF(r->>'lastPasswordChangedAt', ''),
               NULLIF(r->>'lastLogin', ''),
               CASE WHEN r->'mfa' IS NOT NULL AND jsonb_typeof(r->'mfa') != 'null' THEN r->'mfa' ELSE NULL END,
               CASE WHEN r->'studentDetails' IS NOT NULL AND jsonb_typeof(r->'studentDetails') != 'null' THEN r->'studentDetails' ELSE NULL END,
               CASE WHEN r->'instructorDetails' IS NOT NULL AND jsonb_typeof(r->'instructorDetails') != 'null' THEN r->'instructorDetails' ELSE NULL END,
               CASE WHEN r->'parentDetails' IS NOT NULL AND jsonb_typeof(r->'parentDetails') != 'null' THEN r->'parentDetails' ELSE NULL END,
               CASE WHEN r->'learnerDetails' IS NOT NULL AND jsonb_typeof(r->'learnerDetails') != 'null' THEN r->'learnerDetails' ELSE NULL END,
               COALESCE(r->>'createdAt', NOW()::text),
               COALESCE(r->>'updatedAt', NOW()::text)
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET
               name = EXCLUDED.name,
               email = EXCLUDED.email,
               password_hash = EXCLUDED.password_hash,
               role = EXCLUDED.role,
               status = EXCLUDED.status,
               phone = EXCLUDED.phone,
               roll_number = EXCLUDED.roll_number,
               must_change_password = EXCLUDED.must_change_password,
               is_super_admin = EXCLUDED.is_super_admin,
               session_version = EXCLUDED.session_version,
               email_verified = EXCLUDED.email_verified,
               verified_email = EXCLUDED.verified_email,
               last_password_changed_at = EXCLUDED.last_password_changed_at,
               last_login = EXCLUDED.last_login,
               mfa = EXCLUDED.mfa,
               student_details = EXCLUDED.student_details,
               instructor_details = EXCLUDED.instructor_details,
               parent_details = EXCLUDED.parent_details,
               learner_details = EXCLUDED.learner_details,
               updated_at = EXCLUDED.updated_at`,
      params: [JSON.stringify(db.users || [])],
    },
    {
      text: `DELETE FROM families WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.families || []).map((f) => f.id)],
    },
    {
      text: `INSERT INTO families (id, family_code, primary_guardian_name, primary_phone, primary_email, student_ids, data, created_at, updated_at)
             SELECT r->>'id', r->>'familyCode', r->>'primaryGuardianName', r->>'primaryPhone', r->>'primaryEmail', COALESCE(r->'studentIds', '[]'::jsonb), r, COALESCE(NULLIF(r->>'createdAt', '')::timestamptz, NOW()), COALESCE(NULLIF(r->>'updatedAt', '')::timestamptz, NOW())
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET family_code = EXCLUDED.family_code, primary_guardian_name = EXCLUDED.primary_guardian_name, primary_phone = EXCLUDED.primary_phone, primary_email = EXCLUDED.primary_email, student_ids = EXCLUDED.student_ids, data = EXCLUDED.data, updated_at = EXCLUDED.updated_at`,
      params: [JSON.stringify(db.families || [])],
    },
    {
      text: `DELETE FROM registrations WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.registrations || []).map((r) => r.id)],
    },
    {
      text: `INSERT INTO registrations (id, registration_id, student_name, status, email, mobile_number, student_id, assigned_email, family_id, created_at, approved_at, data)
             SELECT r->>'id', r->>'registrationId', r->>'studentName', r->>'status', NULLIF(r->>'email', ''), r->>'mobileNumber', NULLIF(r->>'studentId', ''), NULLIF(r->>'assignedEmail', ''), NULLIF(r->>'familyId', ''), COALESCE(r->>'createdAt', NOW()::text), NULLIF(r->>'approvedAt', ''), r
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET registration_id = EXCLUDED.registration_id, student_name = EXCLUDED.student_name, status = EXCLUDED.status, email = EXCLUDED.email, mobile_number = EXCLUDED.mobile_number, student_id = EXCLUDED.student_id, assigned_email = EXCLUDED.assigned_email, family_id = EXCLUDED.family_id, approved_at = EXCLUDED.approved_at, data = EXCLUDED.data`,
      params: [JSON.stringify(db.registrations || [])],
    },
    {
      text: `DELETE FROM attendance_records WHERE NOT (id = ANY($1::text[]))`,
      params: [dedupedAttendance.map((a) => a.id)],
    },
    {
      text: `INSERT INTO attendance_records (id, attendance_date, student_id, student_roll_number, student_name, status, remarks, marked_by, marked_by_name, created_at, updated_at)
             SELECT r->>'id', r->>'date', r->>'studentId', COALESCE(r->>'studentRollNumber', ''), COALESCE(r->>'studentName', ''), r->>'status', COALESCE(r->>'remarks', ''), r->>'markedBy', r->>'markedByName', COALESCE(r->>'createdAt', NOW()::text), COALESCE(r->>'updatedAt', NOW()::text)
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (attendance_date, student_id) DO UPDATE SET
               id = EXCLUDED.id,
               student_roll_number = EXCLUDED.student_roll_number,
               student_name = EXCLUDED.student_name,
               status = EXCLUDED.status,
               remarks = EXCLUDED.remarks,
               marked_by = EXCLUDED.marked_by,
               marked_by_name = EXCLUDED.marked_by_name,
               updated_at = EXCLUDED.updated_at`,
      params: [JSON.stringify(dedupedAttendance)],
    },
    {
      text: `DELETE FROM fee_profiles WHERE NOT (student_id = ANY($1::text[]))`,
      params: [feeProfileRows.map((f) => f.studentId)],
    },
    {
      text: `INSERT INTO fee_profiles (student_id, total_fee, concession_amount, concession_reason, amount_paid, amount_pending, status, last_payment_date, next_payment_date, fee_notes, updated_at)
             SELECT r->>'studentId', (r->>'totalFee')::numeric, (r->>'concessionAmount')::numeric, COALESCE(r->>'concessionReason', ''), (r->>'amountPaid')::numeric, (r->>'amountPending')::numeric, r->>'status', NULLIF(r->>'lastPaymentDate', ''), NULLIF(r->>'nextPaymentDate', ''), COALESCE(r->>'feeNotes', ''), COALESCE(r->>'updatedAt', NOW()::text)
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (student_id) DO UPDATE SET total_fee = EXCLUDED.total_fee, concession_amount = EXCLUDED.concession_amount, concession_reason = EXCLUDED.concession_reason, amount_paid = EXCLUDED.amount_paid, amount_pending = EXCLUDED.amount_pending, status = EXCLUDED.status, last_payment_date = EXCLUDED.last_payment_date, next_payment_date = EXCLUDED.next_payment_date, fee_notes = EXCLUDED.fee_notes, updated_at = EXCLUDED.updated_at`,
      params: [JSON.stringify(feeProfileRows)],
    },
    {
      text: `DELETE FROM payments WHERE NOT (id = ANY($1::text[]))`,
      params: [normalizedPayments.map((p) => p.id)],
    },
    {
      text: `INSERT INTO payments (id, receipt_number, student_id, student_roll_number, student_name, amount, payment_date, payment_method, transaction_id, recorded_by, recorded_by_name, notes, created_at, updated_at)
             SELECT r->>'id', r->>'receiptNumber', r->>'studentId', COALESCE(r->>'studentRollNumber', ''), COALESCE(r->>'studentName', ''), (r->>'amount')::numeric, r->>'paymentDate', r->>'paymentMethod', NULLIF(r->>'transactionId', ''), r->>'recordedBy', r->>'recordedByName', NULLIF(r->>'notes', ''), COALESCE(r->>'createdAt', NOW()::text), COALESCE(r->>'updatedAt', NOW()::text)
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET receipt_number = EXCLUDED.receipt_number, student_id = EXCLUDED.student_id, student_roll_number = EXCLUDED.student_roll_number, student_name = EXCLUDED.student_name, amount = EXCLUDED.amount, payment_date = EXCLUDED.payment_date, payment_method = EXCLUDED.payment_method, transaction_id = EXCLUDED.transaction_id, recorded_by = EXCLUDED.recorded_by, recorded_by_name = EXCLUDED.recorded_by_name, notes = EXCLUDED.notes, updated_at = EXCLUDED.updated_at`,
      params: [JSON.stringify(normalizedPayments)],
    },
    {
      text: `DELETE FROM certificates WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.certificates || []).map((c) => c.id)],
    },
    {
      text: `INSERT INTO certificates (id, student_id, roll_number, certificate_code, issued_at, data)
             SELECT r->>'id', r->>'studentId', COALESCE(r->>'rollNumber', r->>'studentId'), r->>'certificateCode', r->>'issuedDate', r
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET student_id = EXCLUDED.student_id, roll_number = EXCLUDED.roll_number, certificate_code = EXCLUDED.certificate_code, issued_at = EXCLUDED.issued_at, data = EXCLUDED.data`,
      params: [JSON.stringify(db.certificates || [])],
    },
    {
      text: `DELETE FROM curriculum_modules WHERE NOT (id = ANY($1::int[]))`,
      params: [(db.modules || []).map((m) => m.id)],
    },
    {
      text: `INSERT INTO curriculum_modules (id, number, title, data)
             SELECT (r->>'id')::int, (r->>'number')::int, r->>'title', r
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET number = EXCLUDED.number, title = EXCLUDED.title, data = EXCLUDED.data`,
      params: [JSON.stringify(db.modules || [])],
    },
    {
      text: `DELETE FROM study_materials WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.materials || []).map((m) => m.id)],
    },
    {
      text: `INSERT INTO study_materials (id, module_id, created_at, data)
             SELECT r->>'id', NULLIF(r->>'moduleId', '')::int, r->>'createdAt', r
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET module_id = EXCLUDED.module_id, data = EXCLUDED.data`,
      params: [JSON.stringify(db.materials || [])],
    },
    {
      text: `DELETE FROM video_lessons WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.videos || []).map((v) => v.id)],
    },
    {
      text: `INSERT INTO video_lessons (id, module_id, created_at, data)
             SELECT r->>'id', NULLIF(r->>'moduleId', '')::int, r->>'createdAt', r
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET module_id = EXCLUDED.module_id, data = EXCLUDED.data`,
      params: [JSON.stringify(db.videos || [])],
    },
    {
      text: `DELETE FROM quizzes WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.quizzes || []).map((q) => q.id)],
    },
    {
      text: `INSERT INTO quizzes (id, module_id, created_at, data)
             SELECT r->>'id', NULLIF(r->>'moduleId', '')::int, r->>'createdAt', r
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET module_id = EXCLUDED.module_id, data = EXCLUDED.data`,
      params: [JSON.stringify(db.quizzes || [])],
    },
    {
      text: `DELETE FROM quiz_submissions WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.quizSubmissions || []).map((s) => s.id)],
    },
    {
      text: `INSERT INTO quiz_submissions (id, quiz_id, student_id, submitted_at, data)
             SELECT r->>'id', r->>'quizId', r->>'studentId', r->>'submittedAt', r
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET quiz_id = EXCLUDED.quiz_id, student_id = EXCLUDED.student_id, submitted_at = EXCLUDED.submitted_at, data = EXCLUDED.data`,
      params: [JSON.stringify(db.quizSubmissions || [])],
    },
    {
      text: `DELETE FROM assignments WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.assignments || []).map((a) => a.id)],
    },
    {
      text: `INSERT INTO assignments (id, module_id, created_at, data)
             SELECT r->>'id', NULLIF(r->>'moduleId', '')::int, r->>'createdAt', r
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET module_id = EXCLUDED.module_id, data = EXCLUDED.data`,
      params: [JSON.stringify(db.assignments || [])],
    },
    {
      text: `DELETE FROM assignment_submissions WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.assignmentSubmissions || []).map((s) => s.id)],
    },
    {
      text: `INSERT INTO assignment_submissions (id, assignment_id, student_id, submitted_at, data)
             SELECT r->>'id', r->>'assignmentId', r->>'studentId', r->>'submittedAt', r
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET assignment_id = EXCLUDED.assignment_id, student_id = EXCLUDED.student_id, submitted_at = EXCLUDED.submitted_at, data = EXCLUDED.data`,
      params: [JSON.stringify(db.assignmentSubmissions || [])],
    },
    {
      text: `DELETE FROM cms_items WHERE NOT (id = ANY($1::text[]))`,
      params: [cmsRecords.map((c) => c.id)],
    },
    {
      text: `INSERT INTO cms_items (id, kind, sort_order, created_at, data)
             SELECT r->>'id', r->>'kind', (r->>'sortOrder')::int, NULLIF(r->>'createdAt', ''), r->'data'
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET kind = EXCLUDED.kind, sort_order = EXCLUDED.sort_order, data = EXCLUDED.data`,
      params: [JSON.stringify(cmsRecords)],
    },
    {
      text: `DELETE FROM announcements WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.announcements || []).map((a) => a.id)],
    },
    {
      text: `INSERT INTO announcements (id, created_at, data)
             SELECT r->>'id', r->>'createdAt', r
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
      params: [JSON.stringify(db.announcements || [])],
    },
    {
      text: `DELETE FROM support_inquiries WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.messages || []).map((m) => m.id)],
    },
    {
      text: `INSERT INTO support_inquiries (id, status, created_at, data)
             SELECT r->>'id', r->>'status', r->>'createdAt', r
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, data = EXCLUDED.data`,
      params: [JSON.stringify(db.messages || [])],
    },
    {
      text: `DELETE FROM notifications_log WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.notifications || []).map((n) => n.id)],
    },
    {
      text: `INSERT INTO notifications_log (id, created_at, data)
             SELECT r->>'id', r->>'createdAt', r
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
      params: [JSON.stringify(db.notifications || [])],
    },
    {
      text: `DELETE FROM in_app_notifications WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.inAppNotifications || []).map((n) => n.id)],
    },
    {
      text: `INSERT INTO in_app_notifications (id, user_id, created_at, data)
             SELECT r->>'id', NULLIF(r->>'userId', ''), r->>'createdAt', r
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET user_id = EXCLUDED.user_id, data = EXCLUDED.data`,
      params: [JSON.stringify(db.inAppNotifications || [])],
    },
    {
      text: `DELETE FROM automation_logs WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.automationLogs || []).map((l) => l.id)],
    },
    {
      text: `INSERT INTO automation_logs (id, created_at, data)
             SELECT r->>'id', r->>'createdAt', r
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
      params: [JSON.stringify(db.automationLogs || [])],
    },
    {
      text: `DELETE FROM audit_logs WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.auditLogs || []).map((l) => l.id)],
    },
    {
      text: `INSERT INTO audit_logs (id, action, target_type, target_id, performed_by, timestamp, data)
             SELECT r->>'id', r->>'action', NULLIF(r->>'targetType', ''), NULLIF(r->>'targetId', ''), NULLIF(r->>'performedBy', ''), r->>'timestamp', r
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET action = EXCLUDED.action, target_type = EXCLUDED.target_type, target_id = EXCLUDED.target_id, performed_by = EXCLUDED.performed_by, timestamp = EXCLUDED.timestamp, data = EXCLUDED.data`,
      params: [JSON.stringify(db.auditLogs || [])],
    },
    {
      text: `DELETE FROM push_subscriptions WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.pushSubscriptions || []).map((p) => p.id)],
    },
    {
      text: `INSERT INTO push_subscriptions (id, user_id, data)
             SELECT r->>'id', NULLIF(COALESCE(r->>'userId', r->>'studentId'), ''), r
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET user_id = EXCLUDED.user_id, data = EXCLUDED.data`,
      params: [JSON.stringify(db.pushSubscriptions || [])],
    },
    {
      text: `DELETE FROM duplicate_logs WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.duplicateLogs || []).map((d) => d.id)],
    },
    {
      text: `INSERT INTO duplicate_logs (id, created_at, data)
             SELECT r->>'id', r->>'createdAt', r
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
      params: [JSON.stringify(db.duplicateLogs || [])],
    },
    {
      text: `DELETE FROM help_requests WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.helpRequests || []).map((h) => h.id)],
    },
    {
      text: `INSERT INTO help_requests (id, created_at, data)
             SELECT r->>'id', r->>'createdAt', r
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`,
      params: [JSON.stringify(db.helpRequests || [])],
    },
    {
      text: `DELETE FROM pending_signups WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.pendingSignups || []).map((ps) => ps.id)],
    },
    {
      text: `INSERT INTO pending_signups (id, email, name, phone, class_grade, school_name, parent_name, location, password_hash, expires_at, created_at)
             SELECT r->>'id', LOWER(r->>'email'), r->>'name', NULLIF(r->>'phone', ''), NULLIF(r->>'classGrade', ''), NULLIF(r->>'schoolName', ''), NULLIF(r->>'parentName', ''), NULLIF(r->>'location', ''), r->>'passwordHash', (r->>'expiresAt')::bigint, (r->>'createdAt')::bigint
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (email) DO UPDATE SET id = EXCLUDED.id, name = EXCLUDED.name, phone = EXCLUDED.phone, class_grade = EXCLUDED.class_grade, school_name = EXCLUDED.school_name, parent_name = EXCLUDED.parent_name, location = EXCLUDED.location, password_hash = EXCLUDED.password_hash, expires_at = EXCLUDED.expires_at`,
      params: [JSON.stringify(db.pendingSignups || [])],
    },
    {
      text: `DELETE FROM revoked_tokens WHERE NOT (jti = ANY($1::text[]))`,
      params: [(db.revokedTokens || []).map((rt) => rt.jti)],
    },
    {
      text: `INSERT INTO revoked_tokens (jti, user_id, revoked_at, expires_at, reason)
             SELECT r->>'jti', NULL, $2::bigint, (r->>'exp')::bigint, 'REVOKED'
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (jti) DO UPDATE SET revoked_at = EXCLUDED.revoked_at, expires_at = EXCLUDED.expires_at, reason = EXCLUDED.reason`,
      params: [JSON.stringify(db.revokedTokens || []), Math.floor(Date.now() / 1000)],
    },
    {
      text: `DELETE FROM otp_challenges WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.otpChallenges || []).map((c) => c.id)],
    },
    {
      text: `INSERT INTO otp_challenges (id, user_id, identifier, email, purpose, code_hash, salt, expires_at, attempts, max_attempts, used, created_at, last_sent_at, send_count_window_start, send_count_in_window)
             SELECT r->>'id', NULLIF(r->>'userId', ''), r->>'identifier', r->>'email', r->>'purpose', r->>'codeHash', r->>'salt', (r->>'expiresAt')::bigint, (r->>'attempts')::int, (r->>'maxAttempts')::int, (r->>'used')::boolean, (r->>'createdAt')::bigint, (r->>'lastSentAt')::bigint, (r->>'sendCountWindowStart')::bigint, (r->>'sendCountInWindow')::int
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET attempts = EXCLUDED.attempts, used = EXCLUDED.used, code_hash = EXCLUDED.code_hash, salt = EXCLUDED.salt, expires_at = EXCLUDED.expires_at, last_sent_at = EXCLUDED.last_sent_at, send_count_window_start = EXCLUDED.send_count_window_start, send_count_in_window = EXCLUDED.send_count_in_window`,
      params: [JSON.stringify(db.otpChallenges || [])],
    },
    {
      text: `DELETE FROM rate_limit_buckets WHERE NOT (key = ANY($1::text[]))`,
      params: [rlRows.map((b) => b.key)],
    },
    {
      text: `INSERT INTO rate_limit_buckets (key, count, reset_at, locked_until)
             SELECT r->>'key', (r->>'count')::int, (r->>'resetAt')::bigint, NULLIF(r->>'lockedUntil', '')::bigint
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (key) DO UPDATE SET count = EXCLUDED.count, reset_at = EXCLUDED.reset_at, locked_until = EXCLUDED.locked_until`,
      params: [JSON.stringify(rlRows)],
    },
    {
      text: `DELETE FROM courses WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.courses || []).map((c) => c.id)],
    },
    {
      text: `INSERT INTO courses (id, slug, level, is_published, sort_order, data)
             SELECT r->>'id', COALESCE(r->>'slug', r->>'id'), COALESCE(r->>'level', 'Beginner'), COALESCE((r->>'isPublished')::boolean, true), COALESCE((r->>'sortOrder')::int, 0), r
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET slug = EXCLUDED.slug, level = EXCLUDED.level, is_published = EXCLUDED.is_published, sort_order = EXCLUDED.sort_order, data = EXCLUDED.data`,
      params: [JSON.stringify(db.courses || [])],
    },
    {
      text: `DELETE FROM course_enrollments WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.courseEnrollments || []).map((e) => e.id)],
    },
    {
      text: `INSERT INTO course_enrollments (id, course_id, user_id, progress_percent, updated_at, data)
             SELECT r->>'id', r->>'courseId', r->>'userId', COALESCE((r->>'progressPercent')::int, 0), COALESCE(r->>'updatedAt', NOW()::text), r
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET progress_percent = EXCLUDED.progress_percent, updated_at = EXCLUDED.updated_at, data = EXCLUDED.data`,
      params: [JSON.stringify(db.courseEnrollments || [])],
    },
    {
      text: `DELETE FROM internships WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.internships || []).map((i) => i.id)],
    },
    {
      text: `INSERT INTO internships (id, status, is_published, data)
             SELECT r->>'id', COALESCE(r->>'status', 'OPEN'), COALESCE((r->>'isPublished')::boolean, true), r
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, is_published = EXCLUDED.is_published, data = EXCLUDED.data`,
      params: [JSON.stringify(db.internships || [])],
    },
    {
      text: `DELETE FROM internship_applications WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.internshipApplications || []).map((a) => a.id)],
    },
    {
      text: `INSERT INTO internship_applications (id, internship_id, email, status, created_at, data)
             SELECT r->>'id', r->>'internshipId', LOWER(r->>'email'), COALESCE(r->>'status', 'SUBMITTED'), COALESCE(r->>'createdAt', NOW()::text), r
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status, data = EXCLUDED.data`,
      params: [JSON.stringify(db.internshipApplications || [])],
    },
    {
      text: `DELETE FROM student_projects WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.studentProjects || []).map((p) => p.id)],
    },
    {
      text: `INSERT INTO student_projects (id, category, is_published, created_at, data)
             SELECT r->>'id', COALESCE(r->>'category', 'General'), COALESCE((r->>'isPublished')::boolean, true), COALESCE(r->>'createdAt', NOW()::text), r
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET category = EXCLUDED.category, is_published = EXCLUDED.is_published, data = EXCLUDED.data`,
      params: [JSON.stringify(db.studentProjects || [])],
    },
    {
      text: `DELETE FROM crm_leads WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.crmLeads || []).map((l) => l.id)],
    },
    {
      text: `INSERT INTO crm_leads (id, source, stage, priority, assigned_to, created_at, updated_at, data)
             SELECT r->>'id', COALESCE(r->>'source', 'DIRECT_ENQUIRY'), COALESCE(r->>'stage', 'NEW'), COALESCE(r->>'priority', 'MEDIUM'), NULLIF(r->>'assignedTo', ''), COALESCE(r->>'createdAt', NOW()::text), COALESCE(r->>'updatedAt', NOW()::text), r
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET stage = EXCLUDED.stage, priority = EXCLUDED.priority, assigned_to = EXCLUDED.assigned_to, updated_at = EXCLUDED.updated_at, data = EXCLUDED.data`,
      params: [JSON.stringify(db.crmLeads || [])],
    },
    {
      text: `DELETE FROM service_catalog WHERE NOT (id = ANY($1::text[]))`,
      params: [(db.serviceCatalog || []).map((s) => s.id)],
    },
    {
      text: `INSERT INTO service_catalog (id, sort_order, is_published, data)
             SELECT r->>'id', COALESCE((r->>'sortOrder')::int, 0), COALESCE((r->>'isPublished')::boolean, true), r
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (id) DO UPDATE SET sort_order = EXCLUDED.sort_order, is_published = EXCLUDED.is_published, data = EXCLUDED.data`,
      params: [JSON.stringify(db.serviceCatalog || [])],
    },
  ];

  await runSqlTransaction(statements);
  normalizedActiveCache = { active: true, checkedAt: Date.now() };
}

/**
 * Distributed atomic rate limiter backed by PostgreSQL rate_limit_buckets table when normalized tables are active.
 */
export async function checkRateLimitNormalized(
  key: string,
  options: { maxAttempts: number; windowMs: number; lockDurationMs?: number }
): Promise<{ allowed: boolean; remaining: number; retryAfterSeconds: number } | null> {
  if (!(await hasNormalizedTables())) return null;
  const now = Date.now();
  const sql = getSqlClient();
  const nextResetAt = now + options.windowMs;
  const lockDur = options.lockDurationMs || 0;

  const rows = await sql`
    INSERT INTO rate_limit_buckets (key, count, reset_at, locked_until)
    VALUES (${key}, 1, ${nextResetAt}, NULL)
    ON CONFLICT (key) DO UPDATE SET
      count = CASE
        WHEN rate_limit_buckets.locked_until IS NOT NULL AND rate_limit_buckets.locked_until > ${now} THEN rate_limit_buckets.count
        WHEN rate_limit_buckets.reset_at <= ${now} THEN 1
        ELSE rate_limit_buckets.count + 1
      END,
      reset_at = CASE
        WHEN rate_limit_buckets.locked_until IS NOT NULL AND rate_limit_buckets.locked_until > ${now} THEN rate_limit_buckets.reset_at
        WHEN rate_limit_buckets.reset_at <= ${now} THEN ${nextResetAt}
        ELSE rate_limit_buckets.reset_at
      END,
      locked_until = CASE
        WHEN rate_limit_buckets.locked_until IS NOT NULL AND rate_limit_buckets.locked_until > ${now} THEN rate_limit_buckets.locked_until
        WHEN rate_limit_buckets.reset_at > ${now} AND (rate_limit_buckets.count + 1) > ${options.maxAttempts} AND ${lockDur} > 0 THEN ${now + lockDur}
        WHEN rate_limit_buckets.reset_at <= ${now} THEN NULL
        ELSE rate_limit_buckets.locked_until
      END
    RETURNING count, reset_at, locked_until
  `;

  const row = rows?.[0];
  if (!row) return null;
  const count = Number(row.count);
  const resetAt = Number(row.reset_at);
  const lockedUntil = row.locked_until !== null && row.locked_until !== undefined ? Number(row.locked_until) : undefined;

  if (lockedUntil && lockedUntil > now) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((lockedUntil - now) / 1000)),
    };
  }
  if (count > options.maxAttempts) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((resetAt - now) / 1000)),
    };
  }
  return {
    allowed: true,
    remaining: Math.max(0, options.maxAttempts - count),
    retryAfterSeconds: 0,
  };
}

export async function resetRateLimitNormalized(key: string): Promise<boolean> {
  if (!(await hasNormalizedTables())) return false;
  const sql = getSqlClient();
  await sql`DELETE FROM rate_limit_buckets WHERE key = ${key}`;
  return true;
}

/**
 * Transactional Attendance Upsert (Phase 2).
 * Atomically upserts all student attendance rows for a date + appends audit log entry.
 */
export async function upsertAttendanceTransactional(params: {
  date: string;
  records: Array<{ studentId: string; status: AttendanceStatus; remarks?: string }>;
  markedBy: string;
  markedByName: string;
  now: string;
}): Promise<boolean> {
  if (!(await hasNormalizedTables())) return false;

  const sql = getSqlClient();
  const studentIds = params.records.map((r) => r.studentId).filter(Boolean);
  const studentRows = studentIds.length
    ? await sql`SELECT id, name, roll_number, student_details FROM users WHERE role = 'STUDENT' AND id = ANY(${studentIds}::text[])`
    : [];

  const stuMap = new Map<string, { name: string; rollNumber: string }>();
  for (const s of studentRows || []) {
    const details = s.student_details ? parseJsonVal<any>(s.student_details) : {};
    stuMap.set(s.id, {
      name: s.name || 'Student',
      rollNumber: s.roll_number || details?.rollNumber || '',
    });
  }

  const normalizedRows = params.records
    .filter((r) => r.studentId)
    .map((r, idx) => {
      const stu = stuMap.get(r.studentId);
      const validStatus: AttendanceStatus = ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'].includes(r.status)
        ? r.status
        : 'PRESENT';
      return {
        id: `att_${Date.now()}_${idx}_${Math.random().toString(36).substring(2, 6)}`,
        date: params.date,
        studentId: r.studentId,
        studentRollNumber: stu?.rollNumber || '',
        studentName: stu?.name || 'Student',
        status: validStatus,
        remarks: r.remarks || '',
        markedBy: params.markedBy,
        markedByName: params.markedByName,
        createdAt: params.now,
        updatedAt: params.now,
      };
    });

  const auditEntry: AuditLogEntry = {
    id: `audit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    action: 'MARK_ATTENDANCE',
    performedBy: params.markedByName,
    targetId: params.date,
    targetType: 'ATTENDANCE',
    targetEntity: `Attendance for ${params.date}`,
    details: {
      date: params.date,
      totalMarked: normalizedRows.length,
      presentCount: normalizedRows.filter((r) => r.status === 'PRESENT' || r.status === 'LATE').length,
      absentCount: normalizedRows.filter((r) => r.status === 'ABSENT').length,
    },
    timestamp: params.now,
  };

  await runSqlTransaction([
    {
      text: `INSERT INTO attendance_records (id, attendance_date, student_id, student_roll_number, student_name, status, remarks, marked_by, marked_by_name, created_at, updated_at)
             SELECT r->>'id', r->>'date', r->>'studentId', r->>'studentRollNumber', r->>'studentName', r->>'status', r->>'remarks', r->>'markedBy', r->>'markedByName', r->>'createdAt', r->>'updatedAt'
             FROM jsonb_array_elements($1::jsonb) AS r
             ON CONFLICT (attendance_date, student_id) DO UPDATE SET
               status = EXCLUDED.status,
               remarks = EXCLUDED.remarks,
               marked_by = EXCLUDED.marked_by,
               marked_by_name = EXCLUDED.marked_by_name,
               updated_at = EXCLUDED.updated_at`,
      params: [JSON.stringify(normalizedRows)],
    },
    {
      text: `INSERT INTO audit_logs (id, action, target_type, target_id, performed_by, timestamp, data)
             VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
      params: [
        auditEntry.id,
        auditEntry.action,
        auditEntry.targetType,
        auditEntry.targetId,
        auditEntry.performedBy,
        auditEntry.timestamp,
        JSON.stringify(auditEntry),
      ],
    },
  ]);

  invalidateDbCache();
  return true;
}

export async function deleteAttendanceDateTransactional(params: {
  date: string;
  deletedBy: string;
  now: string;
}): Promise<{ handled: boolean; removedCount: number }> {
  if (!(await hasNormalizedTables())) return { handled: false, removedCount: 0 };

  const auditId = `audit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  const results = await runSqlTransaction([
    {
      text: `DELETE FROM attendance_records WHERE attendance_date = $1 RETURNING id`,
      params: [params.date],
    },
  ]);

  const removedCount = results[0]?.length || 0;
  const auditEntry: AuditLogEntry = {
    id: auditId,
    action: 'DELETE_ATTENDANCE_DATE',
    performedBy: params.deletedBy,
    targetId: params.date,
    targetType: 'ATTENDANCE',
    targetEntity: `Removed attendance for ${params.date}`,
    details: { date: params.date, recordsRemoved: removedCount },
    timestamp: params.now,
  };

  const sql = getSqlClient();
  await sql`
    INSERT INTO audit_logs (id, action, target_type, target_id, performed_by, timestamp, data)
    VALUES (${auditEntry.id}, ${auditEntry.action}, ${auditEntry.targetType}, ${auditEntry.targetId}, ${auditEntry.performedBy}, ${auditEntry.timestamp}, ${JSON.stringify(auditEntry)}::jsonb)
  `;

  invalidateDbCache();
  return { handled: true, removedCount };
}

/**
 * Transactional Fee Payment Recording (Phase 2).
 * Atomically allocates a monotonic payment sequence ID, inserts the payment,
 * recalculates student paid/pending/status inside PostgreSQL via SUM(amount),
 * updates fee_profiles + users.student_details, and records an audit log.
 */
export async function recordPaymentTransactional(params: {
  studentId: string;
  amount: number;
  paymentDate: string;
  paymentMethod: PaymentMethod;
  transactionId?: string;
  notes?: string;
  recordedBy: string;
  recordedByName: string;
  now: string;
}): Promise<{ handled: boolean; payment?: PaymentRecord; studentSummary?: any }> {
  if (!(await hasNormalizedTables())) return { handled: false };

  const sql = getSqlClient();
  const userRows = await sql`
    SELECT id, name, roll_number, student_details
    FROM users
    WHERE id = ${params.studentId}
    LIMIT 1
  `;
  if (!userRows || userRows.length === 0) {
    throw new Error('Student not found');
  }
  const stu = userRows[0];
  const stuDetails = stu.student_details ? parseJsonVal<any>(stu.student_details) : {};
  const rollNumber = stu.roll_number || stuDetails?.rollNumber || '';

  // Monotonic payment sequence initialized cleanly above current payments count / max seq
  const seqRows = await sql`
    INSERT INTO app_sequences (name, last_value)
    VALUES ('payment_id', GREATEST((SELECT COALESCE(COUNT(*), 0) FROM payments)::int, 0) + 1)
    ON CONFLICT (name) DO UPDATE
    SET last_value = GREATEST(app_sequences.last_value, (SELECT COALESCE(COUNT(*), 0) FROM payments)::int) + 1
    RETURNING last_value
  `;
  const nextSeq = Number(seqRows?.[0]?.last_value || Date.now() % 100000);
  const paymentId = `PAY-${String(nextSeq).padStart(4, '0')}`;
  const receiptNumber = `RCP-${Date.now().toString().slice(-6)}-${String(nextSeq).padStart(3, '0')}`;

  const existingTotalFee =
    stuDetails?.feeRecord?.totalFee !== undefined ? Number(stuDetails.feeRecord.totalFee) : 1350;
  const existingConcession = Number(stuDetails?.feeRecord?.concessionAmount || 0);
  const existingReason = stuDetails?.feeRecord?.concessionReason || '';
  const existingNotes = stuDetails?.feeRecord?.feeNotes || '';

  const createdPayment: PaymentRecord = {
    id: paymentId,
    receiptNumber,
    studentId: params.studentId,
    studentRollNumber: rollNumber,
    studentName: stu.name,
    amount: params.amount,
    paymentDate: params.paymentDate,
    paymentMethod: params.paymentMethod,
    transactionId: params.transactionId ? String(params.transactionId).trim() : undefined,
    recordedBy: params.recordedBy,
    recordedByName: params.recordedByName,
    notes: params.notes ? String(params.notes).trim() : undefined,
    createdAt: params.now,
    updatedAt: params.now,
  };

  const txResults = await runSqlTransaction([
    {
      text: `INSERT INTO payments (id, receipt_number, student_id, student_roll_number, student_name, amount, payment_date, payment_method, transaction_id, recorded_by, recorded_by_name, notes, created_at, updated_at)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)`,
      params: [
        createdPayment.id,
        createdPayment.receiptNumber,
        createdPayment.studentId,
        createdPayment.studentRollNumber,
        createdPayment.studentName,
        createdPayment.amount,
        createdPayment.paymentDate,
        createdPayment.paymentMethod,
        createdPayment.transactionId || null,
        createdPayment.recordedBy,
        createdPayment.recordedByName,
        createdPayment.notes || null,
        createdPayment.createdAt,
        createdPayment.updatedAt,
      ],
    },
    {
      text: `WITH agg AS (
               SELECT COALESCE(SUM(amount), 0)::numeric(12,2) AS sum_paid, MAX(payment_date) AS max_date
               FROM payments
               WHERE student_id = $1
             )
             INSERT INTO fee_profiles (student_id, total_fee, concession_amount, concession_reason, amount_paid, amount_pending, status, last_payment_date, fee_notes, updated_at)
             SELECT
               $1,
               $2::numeric,
               $3::numeric,
               $4,
               agg.sum_paid,
               GREATEST(0, ($2::numeric - $3::numeric) - agg.sum_paid),
               CASE
                 WHEN GREATEST(0, $2::numeric - $3::numeric) = 0 OR agg.sum_paid >= GREATEST(0, $2::numeric - $3::numeric) THEN 'PAID'
                 WHEN agg.sum_paid > 0 THEN 'PARTIALLY_PAID'
                 ELSE 'PENDING'
               END,
               agg.max_date,
               $5,
               $6
             FROM agg
             ON CONFLICT (student_id) DO UPDATE SET
               amount_paid = EXCLUDED.amount_paid,
               amount_pending = GREATEST(0, (fee_profiles.total_fee - fee_profiles.concession_amount) - EXCLUDED.amount_paid),
               status = CASE
                 WHEN GREATEST(0, fee_profiles.total_fee - fee_profiles.concession_amount) = 0 OR EXCLUDED.amount_paid >= GREATEST(0, fee_profiles.total_fee - fee_profiles.concession_amount) THEN 'PAID'
                 WHEN EXCLUDED.amount_paid > 0 THEN 'PARTIALLY_PAID'
                 ELSE 'PENDING'
               END,
               last_payment_date = EXCLUDED.last_payment_date,
               updated_at = EXCLUDED.updated_at
             RETURNING total_fee, concession_amount, amount_paid, amount_pending, status, last_payment_date`,
      params: [
        params.studentId,
        existingTotalFee,
        existingConcession,
        existingReason,
        existingNotes,
        params.now,
      ],
    },
  ]);

  const fp = txResults[1]?.[0];
  const studentSummary = {
    studentName: stu.name,
    rollNumber,
    totalFee: Number(fp?.total_fee ?? existingTotalFee),
    totalPaid: Number(fp?.amount_paid ?? params.amount),
    pendingAmount: Number(fp?.amount_pending ?? 0),
    status: (fp?.status || 'PENDING') as FeePaymentStatus,
  };

  const updatedDetails = {
    ...stuDetails,
    feeRecord: {
      totalFee: studentSummary.totalFee,
      concessionAmount: Number(fp?.concession_amount ?? existingConcession),
      concessionReason: existingReason || undefined,
      amountPaid: studentSummary.totalPaid,
      amountPending: studentSummary.pendingAmount,
      status: studentSummary.status,
      lastPaymentDate: fp?.last_payment_date || params.paymentDate,
      feeNotes: existingNotes,
    },
  };

  const auditEntry: AuditLogEntry = {
    id: `audit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    action: 'RECORD_PAYMENT',
    performedBy: params.recordedByName,
    targetId: paymentId,
    targetType: 'PAYMENT',
    targetEntity: `Payment of ₹${params.amount} for ${rollNumber} (${stu.name})`,
    details: {
      paymentId,
      amount: params.amount,
      paymentMethod: params.paymentMethod,
      paymentDate: params.paymentDate,
      totalPaid: studentSummary.totalPaid,
      pendingAmount: studentSummary.pendingAmount,
      status: studentSummary.status,
    },
    timestamp: params.now,
  };

  await runSqlTransaction([
    {
      text: `UPDATE users SET student_details = $1::jsonb, updated_at = $2 WHERE id = $3`,
      params: [JSON.stringify(updatedDetails), params.now, params.studentId],
    },
    {
      text: `INSERT INTO audit_logs (id, action, target_type, target_id, performed_by, timestamp, data) VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb)`,
      params: [
        auditEntry.id,
        auditEntry.action,
        auditEntry.targetType,
        auditEntry.targetId,
        auditEntry.performedBy,
        auditEntry.timestamp,
        JSON.stringify(auditEntry),
      ],
    },
  ]);

  invalidateDbCache();
  return { handled: true, payment: createdPayment, studentSummary };
}

export async function deletePaymentTransactional(params: {
  paymentId: string;
  performedBy: string;
  now: string;
}): Promise<{ handled: boolean; deletedPayment?: PaymentRecord; studentSummary?: any }> {
  if (!(await hasNormalizedTables())) return { handled: false };

  const delRes = await runSqlTransaction([
    {
      text: `DELETE FROM payments WHERE id = $1 OR receipt_number = $1 RETURNING *`,
      params: [params.paymentId],
    },
  ]);

  const deletedRow = delRes[0]?.[0];
  if (!deletedRow) {
    throw new Error(`Payment transaction "${params.paymentId}" not found`);
  }

  const deletedPayment: PaymentRecord = {
    id: deletedRow.id,
    receiptNumber: deletedRow.receipt_number,
    studentId: deletedRow.student_id,
    studentRollNumber: deletedRow.student_roll_number || '',
    studentName: deletedRow.student_name || '',
    amount: Number(deletedRow.amount),
    paymentDate: deletedRow.payment_date,
    paymentMethod: deletedRow.payment_method as PaymentMethod,
    transactionId: deletedRow.transaction_id || undefined,
    recordedBy: deletedRow.recorded_by,
    recordedByName: deletedRow.recorded_by_name,
    notes: deletedRow.notes || undefined,
    createdAt: deletedRow.created_at,
    updatedAt: deletedRow.updated_at,
  };

  const sql = getSqlClient();
  const stuRows = await sql`SELECT id, name, roll_number, student_details FROM users WHERE id = ${deletedPayment.studentId} LIMIT 1`;
  let studentSummary: any = null;

  if (stuRows && stuRows.length > 0) {
    const stu = stuRows[0];
    const stuDetails = stu.student_details ? parseJsonVal<any>(stu.student_details) : {};
    const existingTotal = stuDetails?.feeRecord?.totalFee !== undefined ? Number(stuDetails.feeRecord.totalFee) : 1350;
    const concession = Number(stuDetails?.feeRecord?.concessionAmount || 0);
    const reason = stuDetails?.feeRecord?.concessionReason || '';
    const notes = stuDetails?.feeRecord?.feeNotes || '';

    const recomputeRes = await runSqlTransaction([
      {
        text: `WITH agg AS (
                 SELECT COALESCE(SUM(amount), 0)::numeric(12,2) AS sum_paid, MAX(payment_date) AS max_date
                 FROM payments
                 WHERE student_id = $1
               )
               INSERT INTO fee_profiles (student_id, total_fee, concession_amount, concession_reason, amount_paid, amount_pending, status, last_payment_date, fee_notes, updated_at)
               SELECT $1, $2::numeric, $3::numeric, $4, agg.sum_paid, GREATEST(0, ($2::numeric - $3::numeric) - agg.sum_paid),
                 CASE
                   WHEN GREATEST(0, $2::numeric - $3::numeric) = 0 OR agg.sum_paid >= GREATEST(0, $2::numeric - $3::numeric) THEN 'PAID'
                   WHEN agg.sum_paid > 0 THEN 'PARTIALLY_PAID'
                   ELSE 'PENDING'
                 END,
                 agg.max_date, $5, $6
               FROM agg
               ON CONFLICT (student_id) DO UPDATE SET
                 amount_paid = EXCLUDED.amount_paid,
                 amount_pending = GREATEST(0, (fee_profiles.total_fee - fee_profiles.concession_amount) - EXCLUDED.amount_paid),
                 status = CASE
                   WHEN GREATEST(0, fee_profiles.total_fee - fee_profiles.concession_amount) = 0 OR EXCLUDED.amount_paid >= GREATEST(0, fee_profiles.total_fee - fee_profiles.concession_amount) THEN 'PAID'
                   WHEN EXCLUDED.amount_paid > 0 THEN 'PARTIALLY_PAID'
                   ELSE 'PENDING'
                 END,
                 last_payment_date = EXCLUDED.last_payment_date,
                 updated_at = EXCLUDED.updated_at
               RETURNING total_fee, concession_amount, amount_paid, amount_pending, status, last_payment_date`,
        params: [deletedPayment.studentId, existingTotal, concession, reason, notes, params.now],
      },
    ]);

    const fp = recomputeRes[0]?.[0];
    const totalFee = Number(fp?.total_fee ?? existingTotal);
    const concessionAmt = Number(fp?.concession_amount ?? concession);
    const totalPaid = Number(fp?.amount_paid ?? 0);
    const pending = Number(fp?.amount_pending ?? 0);
    const status = (fp?.status || 'PENDING') as FeePaymentStatus;

    studentSummary = {
      studentName: stu.name,
      rollNumber: stu.roll_number || stuDetails?.rollNumber || '',
      totalFee,
      concessionAmount: concessionAmt,
      netFee: Math.max(0, totalFee - concessionAmt),
      totalPaid,
      pendingAmount: pending,
      status,
    };

    const updatedDetails = {
      ...stuDetails,
      feeRecord: {
        totalFee,
        concessionAmount: concessionAmt,
        concessionReason: reason || undefined,
        amountPaid: totalPaid,
        amountPending: pending,
        status,
        lastPaymentDate: fp?.last_payment_date || undefined,
        feeNotes: notes,
      },
    };
    await sql`UPDATE users SET student_details = ${JSON.stringify(updatedDetails)}::jsonb, updated_at = ${params.now} WHERE id = ${deletedPayment.studentId}`;
  }

  const auditEntry: AuditLogEntry = {
    id: `audit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    action: 'DELETE_PAYMENT',
    performedBy: params.performedBy,
    targetId: params.paymentId,
    targetType: 'PAYMENT',
    targetEntity: `Deleted payment of ₹${deletedPayment.amount} for ${deletedPayment.studentRollNumber}`,
    details: {
      paymentId: params.paymentId,
      amount: deletedPayment.amount,
      receiptNumber: deletedPayment.receiptNumber,
      deletedAt: params.now,
      studentSummary,
    },
    timestamp: params.now,
  };

  await sql`
    INSERT INTO audit_logs (id, action, target_type, target_id, performed_by, timestamp, data)
    VALUES (${auditEntry.id}, ${auditEntry.action}, ${auditEntry.targetType}, ${auditEntry.targetId}, ${auditEntry.performedBy}, ${auditEntry.timestamp}, ${JSON.stringify(auditEntry)}::jsonb)
  `;

  invalidateDbCache();
  return { handled: true, deletedPayment, studentSummary };
}

export async function upsertFeeProfileNormalized(params: {
  studentId: string;
  totalFee?: number;
  concessionAmount?: number;
  concessionReason?: string;
  feeNotes?: string;
  now: string;
}): Promise<boolean> {
  if (!(await hasNormalizedTables())) return false;

  const sql = getSqlClient();
  const stuRows = await sql`SELECT id, student_details FROM users WHERE id = ${params.studentId} LIMIT 1`;
  if (!stuRows || stuRows.length === 0) throw new Error('Student not found');

  const stuDetails = stuRows[0].student_details ? parseJsonVal<any>(stuRows[0].student_details) : {};
  const existingFee = stuDetails?.feeRecord;

  const numTotal =
    params.totalFee !== undefined
      ? Number(params.totalFee)
      : existingFee?.totalFee !== undefined
      ? Number(existingFee.totalFee)
      : 1350;
  if (isNaN(numTotal) || numTotal < 0) throw new Error('Invalid total fee amount');

  const numConcession =
    params.concessionAmount !== undefined
      ? Math.max(0, Number(params.concessionAmount))
      : Number(existingFee?.concessionAmount || 0);
  const cleanReason =
    params.concessionReason !== undefined
      ? String(params.concessionReason).trim()
      : existingFee?.concessionReason || '';
  const cleanNotes =
    params.feeNotes !== undefined ? params.feeNotes : existingFee?.feeNotes || '';

  const res = await runSqlTransaction([
    {
      text: `WITH agg AS (
               SELECT COALESCE(SUM(amount), 0)::numeric(12,2) AS sum_paid, MAX(payment_date) AS max_date
               FROM payments
               WHERE student_id = $1
             )
             INSERT INTO fee_profiles (student_id, total_fee, concession_amount, concession_reason, amount_paid, amount_pending, status, last_payment_date, fee_notes, updated_at)
             SELECT $1, $2::numeric, $3::numeric, $4, agg.sum_paid, GREATEST(0, ($2::numeric - $3::numeric) - agg.sum_paid),
               CASE
                 WHEN GREATEST(0, $2::numeric - $3::numeric) = 0 OR agg.sum_paid >= GREATEST(0, $2::numeric - $3::numeric) THEN 'PAID'
                 WHEN agg.sum_paid > 0 THEN 'PARTIALLY_PAID'
                 ELSE 'PENDING'
               END,
               COALESCE(agg.max_date, $5), $6, $7
             FROM agg
             ON CONFLICT (student_id) DO UPDATE SET
               total_fee = EXCLUDED.total_fee,
               concession_amount = EXCLUDED.concession_amount,
               concession_reason = EXCLUDED.concession_reason,
               amount_paid = EXCLUDED.amount_paid,
               amount_pending = EXCLUDED.amount_pending,
               status = EXCLUDED.status,
               fee_notes = EXCLUDED.fee_notes,
               updated_at = EXCLUDED.updated_at
             RETURNING amount_paid, amount_pending, status, last_payment_date`,
      params: [
        params.studentId,
        numTotal,
        numConcession,
        cleanReason,
        existingFee?.lastPaymentDate || null,
        cleanNotes,
        params.now,
      ],
    },
  ]);

  const fp = res[0]?.[0];
  const updatedDetails = {
    ...stuDetails,
    feeRecord: {
      totalFee: numTotal,
      concessionAmount: numConcession,
      concessionReason: cleanReason,
      amountPaid: Number(fp?.amount_paid ?? 0),
      amountPending: Number(fp?.amount_pending ?? Math.max(0, numTotal - numConcession)),
      status: (fp?.status || 'PENDING') as FeePaymentStatus,
      feeNotes: cleanNotes,
      lastPaymentDate: fp?.last_payment_date || existingFee?.lastPaymentDate || undefined,
    },
  };
  await sql`UPDATE users SET student_details = ${JSON.stringify(updatedDetails)}::jsonb, updated_at = ${params.now} WHERE id = ${params.studentId}`;
  invalidateDbCache();
  return true;
}

export async function isTokenRevokedNormalized(jti: string): Promise<boolean | null> {
  if (!(await hasNormalizedTables())) return null;
  const sql = getSqlClient();
  const nowSec = Math.floor(Date.now() / 1000);
  const rows = await sql`SELECT 1 FROM revoked_tokens WHERE jti = ${jti} AND expires_at >= ${nowSec} LIMIT 1`;
  return Boolean(rows && rows.length > 0);
}

export async function revokeTokenNormalized(entry: RevokedTokenEntry): Promise<boolean> {
  if (!(await hasNormalizedTables())) return false;
  const sql = getSqlClient();
  const nowSec = Math.floor(Date.now() / 1000);
  await sql`
    INSERT INTO revoked_tokens (jti, user_id, revoked_at, expires_at, reason)
    VALUES (${entry.jti}, NULL, ${nowSec}, ${entry.exp}, 'LOGOUT')
    ON CONFLICT (jti) DO UPDATE SET revoked_at = EXCLUDED.revoked_at, expires_at = EXCLUDED.expires_at
  `;
  await sql`DELETE FROM revoked_tokens WHERE expires_at < ${nowSec}`;
  invalidateDbCache();
  return true;
}

export async function upsertPendingSignupNormalized(record: PendingSignupRecord): Promise<boolean> {
  if (!(await hasNormalizedTables())) return false;
  const sql = getSqlClient();
  const cleanEmail = record.email.trim().toLowerCase();
  await sql`
    INSERT INTO pending_signups (id, email, name, phone, class_grade, school_name, parent_name, location, password_hash, expires_at, created_at)
    VALUES (
      ${record.id},
      ${cleanEmail},
      ${record.name},
      ${record.phone || null},
      ${record.classGrade || null},
      ${record.schoolName || null},
      ${record.parentName || null},
      ${record.location || null},
      ${record.passwordHash},
      ${record.expiresAt},
      ${record.createdAt}
    )
    ON CONFLICT (email) DO UPDATE SET
      id = EXCLUDED.id,
      name = EXCLUDED.name,
      phone = EXCLUDED.phone,
      class_grade = EXCLUDED.class_grade,
      school_name = EXCLUDED.school_name,
      parent_name = EXCLUDED.parent_name,
      location = EXCLUDED.location,
      password_hash = EXCLUDED.password_hash,
      expires_at = EXCLUDED.expires_at
  `;
  invalidateDbCache();
  return true;
}

export async function getPendingSignupNormalized(email: string): Promise<PendingSignupRecord | null> {
  if (!(await hasNormalizedTables())) return null;
  const sql = getSqlClient();
  const cleanEmail = email.trim().toLowerCase();
  const rows = await sql`SELECT * FROM pending_signups WHERE LOWER(email) = ${cleanEmail} AND expires_at > ${Date.now()} LIMIT 1`;
  const ps = rows?.[0];
  if (!ps) return null;
  return {
    id: ps.id,
    email: ps.email,
    name: ps.name,
    phone: ps.phone || undefined,
    classGrade: ps.class_grade || undefined,
    schoolName: ps.school_name || undefined,
    parentName: ps.parent_name || undefined,
    location: ps.location || undefined,
    passwordHash: ps.password_hash,
    expiresAt: Number(ps.expires_at),
    createdAt: Number(ps.created_at),
  };
}

export async function deletePendingSignupNormalized(email: string): Promise<boolean> {
  if (!(await hasNormalizedTables())) return false;
  const sql = getSqlClient();
  await sql`DELETE FROM pending_signups WHERE LOWER(email) = ${email.trim().toLowerCase()}`;
  invalidateDbCache();
  return true;
}

export async function issueRollNumberAtomicNormalized(): Promise<string> {
  const seq = await getNextAtomicSequence('student_roll_number');
  return `PRG${String(seq).padStart(3, '0')}`;
}
