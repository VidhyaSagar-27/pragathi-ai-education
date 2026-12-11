import { neon } from '@neondatabase/serverless';
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import {
  DatabaseSchema,
  User,
  WebsiteSettings,
  ModuleItem,
  StudyMaterial,
  VideoItem,
  Assignment,
  Quiz,
  QuizSubmission,
  StudentRegistration,
  SchoolPartnership,
  ContactMessage,
  ActivityItem,
  GalleryItem,
  AchievementItem,
  TestimonialItem,
  Announcement,
  CertificateItem,
  Family,
  DuplicateAttemptLog,
} from './types';
import { INBUILT_ASSIGNMENTS, INBUILT_QUIZZES } from './initialContent';
import {
  COMPANY_IDENTITY,
  DEFAULT_COMPANY_JOURNEY,
  DEFAULT_CORE_VALUES,
  DEFAULT_DIRECTORS,
  resolveCompanySettings,
} from '@/lib/company/identity';

const INITIAL_MODULES: ModuleItem[] = [
  {
    id: 1,
    number: 1,
    title: 'Introduction to AI',
    iconName: 'Brain',
    topics: [
      'What is Artificial Intelligence?',
      'History of AI',
      'Types of AI',
      'AI around us',
      'Intelligent Agents',
    ],
    learningOutcome:
      'Students will understand foundational AI concepts, historical evolution, everyday applications, and how intelligent agents perceive and act in their environment.',
    description:
      'Core foundations of Artificial Intelligence: definitions, historical breakthroughs, modern real-world presence, and intelligent agent architectures.',
  },
  {
    id: 2,
    number: 2,
    title: 'How AI Thinks',
    iconName: 'Compass',
    topics: [
      'Problem Solving in AI',
      'Search Strategies',
      'Heuristics',
      'Decision Trees',
    ],
    learningOutcome:
      'Students will learn how AI formulates problems, searches state spaces systematically, uses heuristics for optimal choices, and makes decisions using decision trees.',
    description:
      'The reasoning engine of AI: problem formulation, informed and uninformed search strategies, heuristic evaluation, and structured decision trees.',
  },
  {
    id: 3,
    number: 3,
    title: 'Logic & Reasoning',
    iconName: 'Layers',
    topics: [
      'If-Then Rules',
      'Knowledge Representation',
      'Logical Reasoning',
      'Rule-Based Systems',
      'Expert Systems',
    ],
    learningOutcome:
      'Students will understand rule-based deduction, formal knowledge representation, logical inference, and the architecture of expert systems.',
    description:
      'Structured logical thinking: rule formulations, knowledge engineering, inference engines, and industrial expert system implementations.',
  },
  {
    id: 4,
    number: 4,
    title: 'Machine Learning',
    iconName: 'Cpu',
    topics: [
      'What is Machine Learning?',
      'Supervised Learning',
      'Unsupervised Learning',
      'Reinforcement Learning',
      'Neural Networks',
      'Deep Learning',
    ],
    learningOutcome:
      'Students will master core machine learning paradigms, neural network computation, and deep hierarchical representation learning.',
    description:
      'From data to intelligence: supervised, unsupervised, and reinforcement learning paradigms, artificial neural networks, and deep learning models.',
  },
  {
    id: 5,
    number: 5,
    title: 'NLP & Generative AI',
    iconName: 'Sparkles',
    topics: [
      'What is NLP?',
      'Conversational AI Tools',
      'Prompting - Talking to AI Efficiently',
      'Translation & Text Generation',
      'AI Image, Video & Music Generation',
    ],
    learningOutcome:
      'Students will understand natural language processing, efficient prompt engineering, conversational AI agents, and creative multimodal media synthesis.',
    description:
      'Language and creativity: NLP fundamentals, LLMs, prompt craft, translation systems, and multimodal image, video, and audio generation.',
  },
  {
    id: 6,
    number: 6,
    title: 'Computer Vision & Robotics',
    iconName: 'Eye',
    topics: [
      'What is Computer Vision?',
      'Object and Face Recognition',
      'Robotics Fundamentals',
      'How AI and Robotics work together?',
    ],
    learningOutcome:
      'Students will understand visual perception in machines, facial and object detection algorithms, robotic kinematics, and physical AI integration.',
    description:
      'Seeing and acting in the physical world: pixel analysis, object recognition, robot control loops, and embodied artificial intelligence.',
  },
  {
    id: 7,
    number: 7,
    title: 'AI Ethics, Careers & the Future',
    iconName: 'ShieldCheck',
    topics: [
      'AI Ethics - Fairness and Bias',
      'Deepfakes and Misinformation',
      'Responsible AI & Cyber Safety',
      'Careers in AI',
      'The Future of AI',
    ],
    learningOutcome:
      'Students will evaluate ethical implications of AI, combat deepfakes and algorithmic bias, practice cyber safety, and explore emerging AI careers.',
    description:
      'Guiding principles for tomorrow: bias mitigation, misinformation defense, cyber vigilance, career roadmaps, and the future trajectory of AI.',
  },
];

const INITIAL_SETTINGS: WebsiteSettings = {
  websiteName: COMPANY_IDENTITY.legalName,
  legalName: COMPANY_IDENTITY.legalName,
  brandName: COMPANY_IDENTITY.brandName,
  programName: COMPANY_IDENTITY.programName,
  tagline: COMPANY_IDENTITY.tagline,
  cin: COMPANY_IDENTITY.cin,
  incorporationDate: COMPANY_IDENTITY.incorporationDate,
  companyType: COMPANY_IDENTITY.companyType,
  registeredOffice: COMPANY_IDENTITY.registeredOffice,
  logoUrl: COMPANY_IDENTITY.logoUrl,
  heroHeading: COMPANY_IDENTITY.brandName,
  heroTagline: COMPANY_IDENTITY.tagline,
  heroDescription:
    'Discover Artificial Intelligence through structured learning, interactive activities, practical clarity, creativity, and future-ready skills.',
  phonePrimary: COMPANY_IDENTITY.officialPhone,
  phoneSecondary: '',
  additionalPhones: [...COMPANY_IDENTITY.additionalPhones],
  showAdditionalContacts: true,
  email: COMPANY_IDENTITY.officialEmail,
  instagramHandle: '',
  instagramUrl: '',
  aboutOverview:
    'Pragathi Learnspaces (PRAGATHI LEARNSPACES PRIVATE LIMITED) is an Artificial Intelligence education initiative designed to introduce students to Artificial Intelligence and technology in a simple, practical, engaging, and understandable way.',
  missionStatement:
    'To make Artificial Intelligence education accessible, engaging, practical, and understandable for students.',
  visionStatement:
    'To prepare students for a technology-driven future by developing curiosity, creativity, practical understanding, and problem-solving skills.',
  coreValues: DEFAULT_CORE_VALUES,
  directors: DEFAULT_DIRECTORS,
  companyJourney: DEFAULT_COMPANY_JOURNEY,
  showHomepageStats: false,
  updatedAt: new Date().toISOString(),
};

export function getDatabaseUrl(): string | undefined {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  if (process.env.POSTGRES_URL) return process.env.POSTGRES_URL;
  if (process.env.POSTGRES_PRISMA_URL) return process.env.POSTGRES_PRISMA_URL;
  if (process.env.NEON_DATABASE_URL) return process.env.NEON_DATABASE_URL;
  if (process.env.database_url) return process.env.database_url;

  for (const [key, val] of Object.entries(process.env)) {
    if (key.toUpperCase().includes('DATABASE_URL') && val) {
      return val;
    }
    if (key.includes('postgres') && val && val.startsWith('postgres')) {
      return val;
    }
    if (key.startsWith('DATABASE_URL=') && key.includes('postgres')) {
      const parts = key.split('=');
      return parts.slice(1).join('=').trim().replace(/^["']|["']$/g, '');
    }
  }
  return undefined;
}

export const noCacheHeaders = {
  'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0',
  'Pragma': 'no-cache',
  'Expires': '0',
};

export type SqlExecutor = ((strings: TemplateStringsArray, ...values: any[]) => Promise<any[]>) & {
  query?: (text: string, params?: any[]) => Promise<any[]>;
  transaction?: (queriesOrFn: any) => Promise<any[]>;
};

export interface SqlStatementSpec {
  text: string;
  params?: any[];
}

export async function runSqlTransaction(
  statements: SqlStatementSpec[]
): Promise<Array<any[]>> {
  if (statements.length === 0) return [];
  const isolatedEndpoint = process.env.ISOLATED_PG_ENDPOINT;
  if (isolatedEndpoint) {
    const response = await fetch(`${isolatedEndpoint.replace(/\/+$/, '')}/transaction`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        queries: statements.map((s) => ({ query: s.text, params: s.params || [] })),
      }),
      cache: 'no-store',
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(payload?.error || `Isolated PostgreSQL transaction HTTP ${response.status}`);
    }
    return (payload.results || []).map((r: any) => r.rows || []);
  }

  const sql = getSqlClient();
  if (typeof sql.transaction === 'function') {
    return await sql.transaction((txn: any) =>
      statements.map((s) => txn.query(s.text, s.params || []))
    );
  }

  const out: Array<any[]> = [];
  for (const s of statements) {
    if (sql.query) {
      out.push(await sql.query(s.text, s.params || []));
    }
  }
  return out;
}

function buildParameterizedSql(strings: TemplateStringsArray, values: any[]) {
  let text = strings[0];
  for (let i = 0; i < values.length; i++) {
    text += `$${i + 1}${strings[i + 1]}`;
  }
  return { text, params: values };
}

export function getSqlClient(): SqlExecutor {
  // Isolated local PostgreSQL HTTP bridge (used strictly in automated test / isolated staging harness)
  const isolatedEndpoint = process.env.ISOLATED_PG_ENDPOINT;
  if (isolatedEndpoint) {
    const exec = async (strings: TemplateStringsArray, ...values: any[]) => {
      const { text, params } = buildParameterizedSql(strings, values);
      const res = await fetch(isolatedEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: text, params }),
        cache: 'no-store',
      });
      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new Error(`Isolated PG HTTP ${res.status}: ${errBody}`);
      }
      const json = await res.json();
      return json.rows || [];
    };
    exec.query = async (text: string, params: any[] = []) => {
      const res = await fetch(isolatedEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: text, params }),
        cache: 'no-store',
      });
      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new Error(`Isolated PG HTTP ${res.status}: ${errBody}`);
      }
      const json = await res.json();
      return json.rows || [];
    };
    return exec;
  }

  const databaseUrl = getDatabaseUrl();
  if (!databaseUrl) {
    throw new Error(
      'DATABASE_URL environment variable is not configured. Please define DATABASE_URL in your environment variables.'
    );
  }
  return neon(databaseUrl, {
    fetchOptions: {
      cache: 'no-store',
    },
  }) as unknown as SqlExecutor;
}

function getInitialDatabase(): DatabaseSchema {
  const initialPassword =
    process.env.ADMIN_INITIAL_PASSWORD ||
    process.env.admin_initial_password ||
    process.env.ADMIN_PASSWORD ||
    crypto.randomBytes(24).toString('hex');

  const adminSalt = bcrypt.genSaltSync(10);
  const adminPasswordHash = bcrypt.hashSync(initialPassword, adminSalt);

  const masterAdmin: User = {
    id: 'usr_admin_master',
    name: 'Pragathi AI Admin',
    email: 'admin@pragathiai.com',
    passwordHash: adminPasswordHash,
    role: 'ADMIN',
    status: 'ACTIVE',
    isSuperAdmin: true,
    sessionVersion: 1,
    phone: '+91 9618611522',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  return {
    settings: INITIAL_SETTINGS,
    users: [masterAdmin],
    modules: INITIAL_MODULES,
    materials: [],
    videos: [],
    assignments: INBUILT_ASSIGNMENTS,
    quizzes: INBUILT_QUIZZES,
    quizSubmissions: [],
    registrations: [],
    partnerships: [],
    messages: [],
    activities: [],
    gallery: [],
    achievements: [],
    testimonials: [],
    announcements: [],
    certificates: [],
    payments: [],
    attendance: [],
    assignmentSubmissions: [],
    notifications: [],
    families: [],
    duplicateLogs: [],
  };
}

// High-concurrency In-Memory Read Cache
let memoryCache: { data: DatabaseSchema; timestamp: number } | null = null;
const CACHE_TTL_MS = 3000; // 3 seconds TTL (drastically reduces Neon queries during traffic spikes)
let writeQueue: Promise<any> = Promise.resolve();

import {
  hasNormalizedTables,
  loadNormalizedDatabase,
  syncNormalizedDatabase,
} from './normalized';

export function invalidateDbCache() {
  memoryCache = null;
}

async function saveDatabase(data: DatabaseSchema): Promise<void> {
  memoryCache = { data, timestamp: Date.now() };
  const sql = getSqlClient();
  const jsonStr = JSON.stringify(data);
  await sql`
    INSERT INTO app_database (id, data, updated_at)
    VALUES (1, ${jsonStr}::jsonb, NOW())
    ON CONFLICT (id) DO UPDATE
    SET data = EXCLUDED.data, updated_at = NOW()
  `;
  if (await hasNormalizedTables()) {
    await syncNormalizedDatabase(data);
  }
}

export async function getDb(forceFresh = false): Promise<DatabaseSchema> {
  const now = Date.now();
  if (!forceFresh && memoryCache && (now - memoryCache.timestamp < CACHE_TTL_MS)) {
    return memoryCache.data;
  }

  const normalizedDb = await loadNormalizedDatabase();
  if (normalizedDb) {
    normalizedDb.settings = resolveCompanySettings(normalizedDb.settings);
    memoryCache = { data: normalizedDb, timestamp: Date.now() };
    return normalizedDb;
  }

  const sql = getSqlClient();
  const rows = await sql`SELECT data FROM app_database WHERE id = 1 LIMIT 1`;

  if (rows && rows.length > 0) {
    let rawData = rows[0].data;
    if (typeof rawData === 'string') {
      rawData = JSON.parse(rawData);
    }
    const db = rawData as DatabaseSchema;

    // ensure required modules and settings exist and syllabus is up to date
    let needsUpdate = false;
    if (
      !db.modules ||
      db.modules.length === 0 ||
      db.modules[0]?.title === 'Introduction to Artificial Intelligence' ||
      db.modules[1]?.title === 'Types and Applications of AI'
    ) {
      db.modules = INITIAL_MODULES;
      needsUpdate = true;
    }
    if (!db.assignmentSubmissions) {
      db.assignmentSubmissions = [];
      needsUpdate = true;
    }
    if (!db.notifications) {
      db.notifications = [];
      needsUpdate = true;
    }
    if (!db.certificates) {
      db.certificates = [];
      needsUpdate = true;
    }
    if (!db.families) {
      db.families = [];
    }
    if (!db.duplicateLogs) {
      db.duplicateLogs = [];
      needsUpdate = true;
    }
    if (!db.inAppNotifications) {
      db.inAppNotifications = [];
      needsUpdate = true;
    }
    if (!db.automationLogs) {
      db.automationLogs = [];
      needsUpdate = true;
    }
    if (!db.auditLogs) {
      db.auditLogs = [];
      needsUpdate = true;
    }
    if (!db.pushSubscriptions) {
      db.pushSubscriptions = [];
      needsUpdate = true;
    }
    if (!db.helpRequests) {
      db.helpRequests = [];
      needsUpdate = true;
    }
    if (!db.payments) {
      db.payments = [];
      needsUpdate = true;
    }
    if (!db.attendance) {
      db.attendance = [];
      needsUpdate = true;
    }
    if (!db.settings) {
      db.settings = INITIAL_SETTINGS;
      needsUpdate = true;
    }
    if (needsUpdate) {
      await saveDatabase(db);
    }
    db.settings = resolveCompanySettings(db.settings);
    memoryCache = { data: db, timestamp: Date.now() };
    return db;
  }

  // Row does not exist: initialize with master admin and default data
  const initialData = getInitialDatabase();
  await saveDatabase(initialData);
  memoryCache = { data: initialData, timestamp: Date.now() };
  return initialData;
}

export async function updateDb(
  updater: (db: DatabaseSchema) => void | DatabaseSchema | Promise<void | DatabaseSchema>
): Promise<DatabaseSchema> {
  const executeUpdate = async () => {
    const db = await getDb(true);
    const result = await updater(db);
    const dataToSave = (result && typeof result === 'object') ? result : db;
    if (dataToSave.notifications && dataToSave.notifications.length > 300) {
      dataToSave.notifications = dataToSave.notifications.slice(0, 300);
    }
    await saveDatabase(dataToSave);
    return dataToSave;
  };

  writeQueue = writeQueue.then(executeUpdate, executeUpdate);
  return writeQueue;
}

export async function saveDb(db: DatabaseSchema): Promise<void> {
  writeQueue = writeQueue.then(() => saveDatabase(db), () => saveDatabase(db));
  return writeQueue;
}

const SENSITIVE_AUDIT_KEYS = new Set([
  'password',
  'passwordhash',
  'temporarypassword',
  'token',
  'accesstoken',
  'refreshtoken',
  'secret',
  'clientsecret',
  'otp',
  'code',
  'secretencrypted',
]);

function scrubAuditDetails(obj: Record<string, any>): Record<string, any> {
  const cleaned: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj || {})) {
    if (SENSITIVE_AUDIT_KEYS.has(k.toLowerCase())) {
      cleaned[k] = '[REDACTED]';
    } else if (v && typeof v === 'object' && !Array.isArray(v)) {
      cleaned[k] = scrubAuditDetails(v);
    } else {
      cleaned[k] = v;
    }
  }
  return cleaned;
}

export async function recordSecurityAuditLog(entry: {
  action: string;
  performedBy: string;
  targetId: string;
  targetType?: string;
  targetEntity?: string;
  details?: Record<string, any>;
}): Promise<void> {
  try {
    await updateDb((db) => {
      if (!db.auditLogs) db.auditLogs = [];
      db.auditLogs.unshift({
        id: `audit_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
        action: entry.action,
        performedBy: entry.performedBy,
        targetId: entry.targetId,
        targetType: entry.targetType || 'SECURITY',
        targetEntity: entry.targetEntity,
        details: scrubAuditDetails(entry.details || {}),
        timestamp: new Date().toISOString(),
      });
      if (db.auditLogs.length > 500) {
        db.auditLogs = db.auditLogs.slice(0, 500);
      }
    });
  } catch (err) {
    console.warn('Failed to write security audit log:', err);
  }
}

export function getFallbackPublicData() {
  return {
    settings: INITIAL_SETTINGS,
    modules: INITIAL_MODULES,
    activities: [],
    gallery: [],
    achievements: [],
    testimonials: [],
  };
}

let sequenceTableEnsured = false;

export async function ensureSequenceTable(): Promise<void> {
  if (sequenceTableEnsured) return;
  try {
    const sql = getSqlClient();
    const check = await sql`SELECT to_regclass('public.app_sequences') IS NOT NULL AS exists`;
    if (check?.[0]?.exists) {
      sequenceTableEnsured = true;
      return;
    }
    await sql`
      CREATE TABLE IF NOT EXISTS app_sequences (
        name VARCHAR(64) PRIMARY KEY,
        last_value BIGINT NOT NULL DEFAULT 0
      );
    `;
    sequenceTableEnsured = true;
  } catch (err) {
    console.warn('Could not ensure app_sequences table in Postgres, fallback to DB sequence state:', err);
  }
}

export async function getNextAtomicSequence(
  sequenceName: 'registration_id' | 'student_id' | 'student_roll_number'
): Promise<number> {
  await ensureSequenceTable();
  try {
    const sql = getSqlClient();
    const rows = await sql`
      INSERT INTO app_sequences (name, last_value)
      VALUES (${sequenceName}, 1)
      ON CONFLICT (name) DO UPDATE
      SET last_value = app_sequences.last_value + 1
      RETURNING last_value;
    `;
    if (rows && rows.length > 0 && rows[0].last_value !== undefined) {
      return Number(rows[0].last_value);
    }
  } catch (err) {
    console.warn(`Atomic sequence query failed for ${sequenceName}, using in-db sequence fallback:`, err);
  }

  // Fallback if Postgres sequence table is temporarily unreachable:
  let fallbackVal = 1;
  await updateDb((db) => {
    if (sequenceName === 'registration_id') {
      fallbackVal = (db.registrations?.length || 0) + 1;
    } else if (sequenceName === 'student_roll_number') {
      const maxRollNum = (db.users || [])
        .filter((u) => u.role === 'STUDENT' && (u.rollNumber || u.studentDetails?.rollNumber))
        .map((u) => {
          const r = u.rollNumber || u.studentDetails?.rollNumber || '';
          const match = r.match(/PRG(\d+)/i);
          return match ? parseInt(match[1], 10) : 0;
        })
        .reduce((max, curr) => Math.max(max, curr), 0);
      fallbackVal = maxRollNum + 1;
    } else {
      const studentCount = (db.users?.filter((u) => u.role === 'STUDENT').length || 0);
      fallbackVal = studentCount + 1;
    }
  });
  return fallbackVal;
}

export function formatRollNumber(seq: number): string {
  return `PRG${String(seq).padStart(3, '0')}`;
}

export async function generateNextRollNumber(): Promise<string> {
  const seq = await getNextAtomicSequence('student_roll_number');
  return formatRollNumber(seq);
}

export interface RollNumberStatus {
  nextRollNumber: string;
  nextSequentialRollNumber: string;
  vacantRollNumbers: string[];
  hasVacant: boolean;
  activeCount: number;
  activeRollNumbers: string[];
}

export async function getRollNumberStatus(): Promise<RollNumberStatus> {
  await ensureSequenceTable();
  const db = await getDb();

  const activeStudents = (db.users || []).filter((u) => u.role === 'STUDENT');
  const activeNumbersSet = new Set<number>();
  const activeRollNumbers: string[] = [];

  for (const stu of activeStudents) {
    const r = stu.rollNumber || stu.studentDetails?.rollNumber || stu.studentDetails?.studentId || '';
    const match = r.match(/PRG(\d+)/i);
    if (match) {
      const num = parseInt(match[1], 10);
      activeNumbersSet.add(num);
      activeRollNumbers.push(formatRollNumber(num));
    }
  }

  activeRollNumbers.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

  // Get sequence value from Postgres
  let sequenceVal = 0;
  try {
    const sql = getSqlClient();
    const rows = await sql`
      SELECT last_value FROM app_sequences WHERE name = 'student_roll_number' LIMIT 1;
    `;
    if (rows && rows.length > 0 && rows[0].last_value !== undefined) {
      sequenceVal = Number(rows[0].last_value);
    }
  } catch (err) {
    console.warn('Could not read sequence from Postgres:', err);
  }

  const maxActive = activeNumbersSet.size > 0 ? Math.max(...Array.from(activeNumbersSet)) : 0;
  const maxIssued = Math.max(sequenceVal, maxActive);

  // If there are no active students at all, sequence should start from PRG001
  if (activeStudents.length === 0) {
    return {
      nextRollNumber: 'PRG001',
      nextSequentialRollNumber: sequenceVal > 0 ? formatRollNumber(sequenceVal + 1) : 'PRG001',
      vacantRollNumbers: sequenceVal > 0 ? [formatRollNumber(1)] : [],
      hasVacant: sequenceVal > 0,
      activeCount: 0,
      activeRollNumbers: [],
    };
  }

  // Find all vacant numbers from 1 to maxIssued
  const vacantNumbers: number[] = [];
  for (let i = 1; i <= maxIssued; i++) {
    if (!activeNumbersSet.has(i)) {
      vacantNumbers.push(i);
    }
  }

  const vacantRollNumbers = vacantNumbers.map((n) => formatRollNumber(n));
  const nextSequentialNum = maxIssued + 1;
  const nextSequentialRollNumber = formatRollNumber(nextSequentialNum);

  // Default suggested roll number: first vacant if any, else next sequential
  const recommendedRollNumber = vacantRollNumbers.length > 0 ? vacantRollNumbers[0] : nextSequentialRollNumber;

  return {
    nextRollNumber: recommendedRollNumber,
    nextSequentialRollNumber,
    vacantRollNumbers,
    hasVacant: vacantRollNumbers.length > 0,
    activeCount: activeStudents.length,
    activeRollNumbers,
  };
}

export async function peekNextRollNumber(): Promise<string> {
  const status = await getRollNumberStatus();
  return status.nextRollNumber;
}

export async function syncRollNumberSequence(deletedRollNumber?: string): Promise<void> {
  await ensureSequenceTable();
  const db = await getDb();
  const activeStudents = (db.users || []).filter((u) => u.role === 'STUDENT');

  if (activeStudents.length === 0) {
    // If all students were removed, reset sequence to 0 so next is cleanly PRG001
    try {
      const sql = getSqlClient();
      await sql`
        INSERT INTO app_sequences (name, last_value)
        VALUES ('student_roll_number', 0)
        ON CONFLICT (name) DO UPDATE
        SET last_value = 0;
      `;
    } catch (err) {
      console.warn('Could not reset sequence to 0 in Postgres:', err);
    }
    invalidateDbCache();
    return;
  }

  // If students remain, find the maximum roll number among remaining active students
  let maxActive = 0;
  for (const stu of activeStudents) {
    const r = stu.rollNumber || stu.studentDetails?.rollNumber || '';
    const match = r.match(/PRG(\d+)/i);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxActive) maxActive = num;
    }
  }

  // If the deleted roll number was the highest, bring last_value down to maxActive
  try {
    const sql = getSqlClient();
    await sql`
      UPDATE app_sequences
      SET last_value = ${maxActive}
      WHERE name = 'student_roll_number' AND last_value > ${maxActive};
    `;
  } catch (err) {
    console.warn('Could not sync sequence down in Postgres:', err);
  }
  invalidateDbCache();
}

export async function updateSequenceIfHigher(
  sequenceName: 'student_roll_number' | 'registration_id' | 'student_id',
  val: number
): Promise<void> {
  await ensureSequenceTable();
  try {
    const sql = getSqlClient();
    await sql`
      INSERT INTO app_sequences (name, last_value)
      VALUES (${sequenceName}, ${val})
      ON CONFLICT (name) DO UPDATE
      SET last_value = GREATEST(app_sequences.last_value, ${val});
    `;
  } catch (err) {
    console.warn(`Could not update sequence ${sequenceName} if higher:`, err);
  }
}

export async function generateRegistrationId(): Promise<string> {
  const seq = await getNextAtomicSequence('registration_id');
  const year = new Date().getFullYear();
  return `REG-${year}-${String(seq).padStart(4, '0')}`;
}

export async function generateStudentId(): Promise<string> {
  const seq = await getNextAtomicSequence('student_id');
  const yearSuffix = String(new Date().getFullYear()).slice(-2);
  return `PAI${yearSuffix}-${String(seq).padStart(4, '0')}`;
}

export async function resetStudentBatchData(): Promise<{ success: boolean; countRemoved: number }> {
  let countRemoved = 0;
  await updateDb((db) => {
    const prevCount = db.users ? db.users.filter((u) => u.role === 'STUDENT').length : 0;
    countRemoved = prevCount;

    // Delete student accounts ONLY, keep admin and instructor accounts completely intact
    db.users = (db.users || []).filter((u) => u.role !== 'STUDENT');

    // Clear student-specific registrations and submissions
    db.registrations = [];
    db.quizSubmissions = [];
    db.assignmentSubmissions = [];

    // Keep settings, modules, materials, videos, quizzes, partnerships, announcements, messages
  });

  // Reset sequences to 0 in Neon Postgres so next sequence values start from 1
  try {
    const sql = getSqlClient();
    await sql`
      INSERT INTO app_sequences (name, last_value)
      VALUES ('student_roll_number', 0)
      ON CONFLICT (name) DO UPDATE
      SET last_value = 0;
    `;
    await sql`
      INSERT INTO app_sequences (name, last_value)
      VALUES ('registration_id', 0)
      ON CONFLICT (name) DO UPDATE
      SET last_value = 0;
    `;
    await sql`
      INSERT INTO app_sequences (name, last_value)
      VALUES ('student_id', 0)
      ON CONFLICT (name) DO UPDATE
      SET last_value = 0;
    `;
  } catch (err) {
    console.warn('Could not reset app_sequences table in Postgres:', err);
  }

  invalidateDbCache();
  return { success: true, countRemoved };
}

export async function getStudentPhoto(id: string): Promise<string | null> {
  try {
    const sql = getSqlClient();
    const rows = await sql`
      SELECT photo_url FROM student_photos WHERE id = ${id} LIMIT 1
    `;
    if (rows && rows.length > 0 && rows[0].photo_url) {
      return rows[0].photo_url;
    }
  } catch (err) {
    console.error('Error fetching student photo from table:', err);
  }

  // Fallback check in app_database if ever needed
  try {
    const db = await getDb();
    const user = db.users?.find((u) => u.id === id);
    if (user?.studentDetails?.photoUrl && user.studentDetails.photoUrl.startsWith('data:image/')) {
      return user.studentDetails.photoUrl;
    }
    const reg = db.registrations?.find((r) => r.id === id);
    if (reg?.photoUrl && reg.photoUrl.startsWith('data:image/')) {
      return reg.photoUrl;
    }
  } catch {}

  return null;
}

let photoTableEnsured = false;

export async function saveStudentPhoto(id: string, photoUrl: string): Promise<void> {
  try {
    const sql = getSqlClient();
    if (!photoTableEnsured) {
      const check = await sql`SELECT to_regclass('public.student_photos') IS NOT NULL AS exists`;
      if (!check?.[0]?.exists) {
        await sql`
          CREATE TABLE IF NOT EXISTS student_photos (
            id VARCHAR(128) PRIMARY KEY,
            photo_url TEXT NOT NULL,
            updated_at TIMESTAMPTZ DEFAULT NOW()
          );
        `;
      }
      photoTableEnsured = true;
    }
    await sql`
      INSERT INTO student_photos (id, photo_url, updated_at)
      VALUES (${id}, ${photoUrl}, NOW())
      ON CONFLICT (id) DO UPDATE
      SET photo_url = EXCLUDED.photo_url, updated_at = NOW();
    `;
  } catch (err) {
    console.error('Error saving student photo to table:', err);
  }
}

export async function deleteStudentPhoto(id: string): Promise<void> {
  try {
    const sql = getSqlClient();
    await sql`
      DELETE FROM student_photos WHERE id = ${id};
    `;
  } catch (err) {
    console.error('Error deleting student photo from table:', err);
  }
}

