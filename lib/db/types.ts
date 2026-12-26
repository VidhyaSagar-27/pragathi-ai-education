export type UserRole = 'STUDENT' | 'INSTRUCTOR' | 'ADMIN' | 'PARENT' | 'LEARNER';
export type UserStatus = 'ACTIVE' | 'INACTIVE';

export interface StudentDetails {
  classGrade: string;
  section?: string;
  schoolName: string;
  parentName: string;
  location?: string;
  group?: string;
  photoUrl?: string;
  familyId?: string;
  studentId?: string;
  studentCode?: string;
  rollNumber?: string; // Formatted PRG001, PRG002, etc.
  mustChangePassword?: boolean;
  parentPhone?: string;
  parentEmail?: string;
  feeRecord?: StudentFeeRecord;
}

export interface InstructorDetails {
  designation: string;
  assignedModules: number[];
  assignedGroups: string[];
  assignedSchools?: string[];
  photoUrl?: string;
}

export interface UserMfaConfig {
  enabled: boolean;
  secretEncrypted?: string;
  pendingSecretEncrypted?: string;
  enrolledAt?: string;
  verifiedAt?: string;
  recoveryCodeHashes?: string[];
}

export interface User {
  id: string; // Internal UUID
  name: string;
  email?: string; // Optional for students
  passwordHash: string;
  role: UserRole;
  status: UserStatus;
  phone?: string;
  rollNumber?: string; // Formatted PRG001, PRG002, etc.
  mustChangePassword?: boolean;
  isSuperAdmin?: boolean;
  sessionVersion?: number;
  emailVerified?: boolean;
  verifiedEmail?: string;
  lastPasswordChangedAt?: string;
  lastLogin?: string;
  mfa?: UserMfaConfig;
  studentDetails?: StudentDetails;
  instructorDetails?: InstructorDetails;
  parentDetails?: {
    linkedStudentIds?: string[];
    linkedPhones?: string[];
    relation?: string;
    city?: string;
    verifiedStudentRollNumber?: string;
    verifiedAt?: string;
    verifiedStudentLinkOnly?: boolean;
    consentAccepted?: boolean;
    consentRecordedAt?: string;
    policyVersion?: string;
  };
  learnerDetails?: {
    track?: string;
    organization?: string;
    location?: string;
    isMinor?: boolean;
    consentAccepted?: boolean;
    guardianConsentAccepted?: boolean;
    guardianName?: string;
    guardianEmail?: string;
    guardianVerificationStatus?: 'PENDING_GUARDIAN_APPROVAL' | 'VERIFIED';
    guardianVerificationMethod?: string;
    guardianVerifiedAt?: string;
    consentRecordedAt?: string;
    policyVersion?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface ModuleItem {
  id: number;
  number: number;
  title: string;
  iconName: string;
  topics: string[];
  learningOutcome: string;
  description?: string;
}

export interface StudyMaterial {
  id: string;
  title: string;
  moduleId: number;
  type: 'NOTE' | 'PDF' | 'DOCUMENT';
  description: string;
  fileUrl: string;
  fileName: string;
  isPublished: boolean;
  createdBy: string;
  creatorName: string;
  createdAt: string;
}

export interface VideoItem {
  id: string;
  title: string;
  moduleId: number;
  description: string;
  url: string;
  provider: 'YOUTUBE' | 'GOOGLE_DRIVE' | 'DIRECT';
  isPublished: boolean;
  createdBy: string;
  creatorName: string;
  createdAt: string;
}

export interface Assignment {
  id: string;
  title: string;
  moduleId: number;
  instructions: string;
  dueDate: string;
  targetGroup: string;
  attachmentUrl?: string;
  isPublished: boolean;
  createdBy: string;
  creatorName: string;
  createdAt: string;
}

export type ExamQuestionType = 'MCQ' | 'FILL_IN_BLANK' | 'THEORY' | 'ASSIGNMENT';

export interface QuizQuestion {
  id: string;
  type?: ExamQuestionType;
  question: string;
  options?: string[];
  correctOptionIndex?: number;
  acceptableAnswers?: string[]; // for FILL_IN_BLANK
  theoryKeywords?: string[]; // key concepts for auto-evaluating THEORY questions
  modelAnswer?: string; // explanation or ideal model answer
  marks: number;
  explanation?: string;
}

export interface Quiz {
  id: string;
  title: string;
  moduleId: number;
  instructions: string;
  mode?: 'MCQ' | 'FILL_IN_BLANK' | 'THEORY' | 'ASSIGNMENT' | 'MIXED';
  timeLimitMinutes: number;
  totalMarks: number;
  passingMarks: number;
  isPublished: boolean;
  autoDeclareResults?: boolean;
  questions: QuizQuestion[];
  createdBy: string;
  creatorName: string;
  createdAt: string;
}

export interface QuestionResultDetail {
  questionId: string;
  question: string;
  type: ExamQuestionType;
  studentAnswer: string | number;
  isCorrect: boolean;
  marksAwarded: number;
  maxMarks: number;
  feedback?: string;
  modelAnswer?: string;
}

export interface QuizSubmission {
  id: string;
  quizId: string;
  quizTitle: string;
  moduleId: number;
  studentId: string;
  studentName: string;
  answers: Record<string, any>;
  score: number;
  totalMarks: number;
  percentage: number;
  passed: boolean;
  submittedAt: string;
  detailedResults?: QuestionResultDetail[];
}

export interface StudentAssignmentSubmission {
  id: string;
  assignmentId: string;
  assignmentTitle: string;
  moduleId: number;
  studentId: string;
  studentName: string;
  submissionText?: string;
  submissionUrl?: string;
  submittedAt: string;
  status: 'SUBMITTED' | 'GRADED';
  score?: number;
  maxScore?: number;
  feedback?: string;
}

export interface NotificationLog {
  id: string;
  type: 'EMAIL' | 'SMS' | 'OTP' | 'WHATSAPP';
  recipient: string;
  subject?: string;
  message: string;
  status: 'SENT' | 'FAILED' | 'SIMULATED';
  timestamp: string;
}

export interface Family {
  id: string;
  familyName: string;
  parentName: string;
  parentPhones: string[];
  parentEmails: string[];
  studentIds: string[];
  registrationIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DuplicateAttemptLog {
  id: string;
  studentName: string;
  existingStudentId?: string;
  existingRegistrationId?: string;
  parentPhone: string;
  parentEmail?: string;
  submittedAt: string;
  reason: string;
  confidence: number;
  matchSignals: string[];
  rawPayload?: any;
  status: 'BLOCKED' | 'FLAGGED_FOR_REVIEW' | 'RESOLVED';
}

export interface DuplicateMatchInfo {
  matchedRecordId: string;
  type: 'STUDENT' | 'REGISTRATION';
  studentName: string;
  studentId?: string;
  registrationId?: string;
  classGrade?: string;
  guardianPhone: string;
  guardianEmail?: string;
  matchedFields: ('PHONE' | 'EMAIL' | 'NAME')[];
  matchDescription: string;
  reason?: string;
}

export interface StudentRegistration {
  id: string;
  registrationId?: string; // Sequential format: REG-2026-0001
  studentName: string;
  classGrade: string;
  section?: string;
  schoolName: string;
  parentName: string;
  mobileNumber: string;
  email?: string;
  location: string;
  photoUrl?: string;
  status: 'PENDING' | 'ACCEPTED' | 'APPROVED' | 'REJECTED' | 'NEEDS_REVIEW';
  rollNumber?: string; // Formatted PRG001, PRG002, etc.
  studentId?: string; // Permanent format: PAI26-0001
  notes?: string;
  createdAt: string;
  approvedAt?: string;
  acceptedAt?: string;
  assignedEmail?: string;
  temporaryPassword?: string;
  familyId?: string;
  studentCode?: string;
  duplicateMatches?: DuplicateMatchInfo[];
  duplicateConfidence?: number;
  duplicateStatus?: 'NONE' | 'POSSIBLE_DUPLICATE' | 'CONFIRMED_DUPLICATE';
  flaggedMatchId?: string;
  matchSignals?: string[];
  consentAccepted?: boolean;
  guardianConsentAccepted?: boolean;
  consentRecordedAt?: string;
  policyVersion?: string;
  guardianVerificationStatus?: 'PENDING_GUARDIAN_APPROVAL' | 'VERIFIED' | 'REJECTED';
  guardianVerificationMethod?: string;
  guardianVerifiedAt?: string;
  guardianVerifiedBy?: string;
}

export interface SchoolPartnership {
  id: string;
  schoolName: string;
  contactPerson: string;
  designation: string;
  mobileNumber: string;
  email: string;
  schoolLocation: string;
  message: string;
  status: 'PENDING' | 'CONTACTED' | 'IN_DISCUSSION' | 'CONFIRMED';
  adminNotes?: string;
  createdAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface AdminHelpRequest {
  id: string;
  requesterName: string;
  requesterRole: 'STUDENT' | 'INSTRUCTOR' | 'APPLICANT' | 'OTHER';
  requesterPhone?: string;
  requesterEmail?: string;
  studentId?: string;
  type: 'PASSWORD_RESET' | 'USER_ID_REQUEST' | 'CREDENTIALS_REQUEST' | 'GENERAL_HELP' | 'OTHER';
  subject: string;
  message: string;
  status: 'PENDING' | 'RESOLVED' | 'IN_PROGRESS';
  adminNotes?: string;
  resolvedAt?: string;
  createdAt: string;
}

export interface ActivityItem {
  id: string;
  title: string;
  category: string;
  description: string;
  learningOutcomes: string;
  isPublished: boolean;
  archived?: boolean;
  createdAt: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  category: string;
  mediaType: 'IMAGE' | 'VIDEO';
  url: string;
  caption: string;
  isPublished: boolean;
  archived?: boolean;
  createdAt: string;
}

export interface AchievementItem {
  id: string;
  title: string;
  category: string;
  description: string;
  date: string;
  isPublished: boolean;
  archived?: boolean;
  createdAt: string;
}

export interface TestimonialItem {
  id: string;
  authorName: string;
  authorRole: string;
  schoolOrOrg: string;
  content: string;
  isPublished: boolean;
  archived?: boolean;
  createdAt: string;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  targetRole: 'ALL' | 'STUDENT' | 'INSTRUCTOR';
  targetGroup: string;
  authorName: string;
  isPublished?: boolean;
  archived?: boolean;
  createdAt: string;
}

export interface CertificateItem {
  id: string;
  studentId: string;
  studentName: string;
  certificateNumber: string;
  programName: string;
  issueDate: string;
  status: 'ISSUED';
}

export interface WhatsAppConfig {
  provider?: 'META' | 'TWILIO' | 'ULTRAMSG';
  metaApiToken?: string;
  metaAccessToken?: string;
  metaPhoneNumberId?: string;
  twilioAccountSid?: string;
  twilioAuthToken?: string;
  twilioWhatsAppNumber?: string;
  twilioFromNumber?: string;
  ultramsgInstanceId?: string;
  ultramsgToken?: string;
}

export interface GmailConfig {
  clientId?: string;
  clientSecret?: string;
  refreshToken?: string;
  accessToken?: string;
  tokenExpiry?: number;
  authorizedEmail?: string;
  connectedAt?: string;
  hasClientSecret?: boolean;
  hasRefreshToken?: boolean;
  connected?: boolean;
}

export interface EmailConfig {
  provider?: 'RESEND' | 'SMTP' | 'GMAIL_API';
  resendApiKey?: string;
  fromEmail?: string;
  smtpHost?: string;
  smtpPort?: number;
  smtpUser?: string;
  smtpPass?: string;
}

export type CorporateDivisionId =
  | 'education-training'
  | 'software-technology'
  | 'digital-creative'
  | 'research-innovation';

export interface CoreValueItem {
  id: string;
  title: string;
  description: string;
}

export interface DirectorProfile {
  id: string;
  name: string;
  role: string;
  photoUrl?: string;
  bio?: string;
  message?: string;
  linkedinUrl?: string;
  email?: string;
}

export interface CompanyMilestone {
  id: string;
  date: string;
  phase?: string;
  title: string;
  description?: string;
}

export interface CorporateDivisionItem {
  id: CorporateDivisionId;
  slug: CorporateDivisionId;
  name: string;
  shortLabel: string;
  introduction: string;
  ctaOptions: string[];
  sortOrder: number;
  isPublished?: boolean;
  archived?: boolean;
}

export interface CorporateServiceDetailItem {
  id: string;
  slug: string;
  divisionId: CorporateDivisionId;
  title: string;
  introduction: string;
  whatItInvolves: string;
  focusAreas: string[];
  audience: string;
  benefits: string[];
  ctaLabel: string;
  whatsappTemplate?: string;
  sortOrder: number;
  isPublished: boolean;
  archived?: boolean;
  updatedAt?: string;
}

export interface AutomationRulesConfig {
  registrationSubmitted?: boolean;
  registrationAccepted?: boolean;
  registrationRejected?: boolean;
  passwordReset?: boolean;
  paymentConfirmed?: boolean;
  attendanceAlerts?: boolean;
  announcements?: boolean;
  contactEnquiries?: boolean;
  crmFollowups?: boolean;
}

export interface WebsiteSettings {
  websiteName: string;
  legalName?: string;
  brandName?: string;
  programName: string;
  tagline: string;
  cin?: string;
  incorporationDate?: string;
  companyType?: string;
  registeredOffice?: string;
  logoUrl?: string;
  heroHeading: string;
  heroTagline: string;
  heroDescription: string;
  phonePrimary: string;
  phoneSecondary: string;
  additionalPhones?: string[];
  showAdditionalContacts?: boolean;
  email: string;
  instagramHandle: string;
  instagramUrl: string;
  linkedinUrl?: string;
  whoWeAre?: string;
  aboutOverview: string;
  missionStatement: string;
  visionStatement: string;
  innovationPhilosophy?: string;
  coreValues?: string[];
  coreValuesDetailed?: CoreValueItem[];
  directors?: DirectorProfile[];
  companyJourney?: CompanyMilestone[];
  corporateDivisions?: CorporateDivisionItem[];
  showHomepageStats?: boolean;
  privacyNotice?: string;
  termsNotice?: string;
  automationRules?: AutomationRulesConfig;
  whatsappConfig?: WhatsAppConfig;
  emailConfig?: EmailConfig;
  gmailConfig?: GmailConfig;
  updatedAt: string;
}

export interface InAppNotification {
  id: string;
  studentId: string;
  title: string;
  message: string;
  type: 'INFO' | 'SUCCESS' | 'WARNING' | 'ALERT';
  isRead: boolean;
  createdAt: string;
  link?: string;
}

export type AutomationChannel = 'WHATSAPP' | 'EMAIL' | 'IN_APP' | 'PUSH';
export type AutomationStatus = 'SENT' | 'DELIVERED' | 'FAILED' | 'NOT_CONFIGURED' | 'RETRYING';
export type AutomationEventName =
  | 'REGISTRATION_SUBMITTED'
  | 'REGISTRATION_ACCEPTED'
  | 'REGISTRATION_REJECTED'
  | 'PASSWORD_RESET'
  | 'CREDENTIALS_DISPATCH'
  | 'CUSTOM_MESSAGE'
  | 'CLASS_REMINDER'
  | 'ASSIGNMENT_CREATED'
  | 'ASSIGNMENT_REMINDER'
  | 'QUIZ_CREATED'
  | 'QUIZ_REMINDER'
  | 'RESULT_PUBLISHED'
  | 'PAYMENT_CONFIRMED'
  | 'IMPORTANT_ANNOUNCEMENT';

export interface AutomationLog {
  id: string;
  event: AutomationEventName;
  channel: AutomationChannel;
  recipient: string;
  recipientName?: string;
  studentId?: string;
  registrationId?: string;
  status: AutomationStatus;
  providerMessageId?: string;
  errorReason?: string;
  retryCount: number;
  payload?: any;
  timestamp: string;
  updatedAt: string;
}

export interface AuditLogEntry {
  id: string;
  action: string;
  performedBy: string;
  targetId: string;
  targetType?: 'REGISTRATION' | 'STUDENT' | 'AUTOMATION' | string;
  targetEntity?: string;
  details: Record<string, any>;
  timestamp: string;
}

export interface PushSubscriptionItem {
  id: string;
  studentId: string;
  subscription?: any;
  endpoint?: string;
  keys?: { p256dh: string; auth: string };
  createdAt: string;
}

export interface RevokedTokenEntry {
  jti: string;
  exp: number;
}

export type OtpPurpose =
  | 'REGISTRATION'
  | 'ACCOUNT_ACTIVATION'
  | 'PASSWORD_RESET'
  | 'ADMIN_MFA'
  | 'EMAIL_VERIFICATION';

export interface OtpChallengeRecord {
  id: string;
  userId?: string;
  identifier: string;
  email: string;
  purpose: OtpPurpose;
  codeHash: string;
  salt: string;
  expiresAt: number;
  attempts: number;
  maxAttempts: number;
  used: boolean;
  createdAt: number;
  lastSentAt: number;
  sendCountWindowStart: number;
  sendCountInWindow: number;
}

export interface RateLimitDbBucket {
  count: number;
  resetAt: number;
  lockedUntil?: number;
}

export interface PendingSignupRecord {
  id: string;
  email: string;
  name: string;
  phone?: string;
  classGrade?: string;
  schoolName?: string;
  parentName?: string;
  location?: string;
  passwordHash: string;
  consentAccepted?: boolean;
  guardianConsentAccepted?: boolean;
  consentRecordedAt?: string;
  policyVersion?: string;
  expiresAt: number;
  createdAt: number;
}

export interface CourseLessonItem {
  id: string;
  title: string;
  durationMinutes: number;
  summary: string;
  keyTakeaway: string;
}

export interface CourseTrack {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced' | 'Executive';
  durationLabel: string;
  category: string;
  accessType: 'OPEN' | 'INSTITUTIONAL' | 'COHORT';
  isPublished: boolean;
  archived?: boolean;
  sortOrder: number;
  lessons: CourseLessonItem[];
  createdAt: string;
  updatedAt?: string;
}

export interface CourseEnrollment {
  id: string;
  courseId: string;
  userId: string;
  userEmail?: string;
  completedLessonIds: string[];
  progressPercent: number;
  enrolledAt: string;
  updatedAt: string;
}

export interface InternshipPosting {
  id: string;
  title: string;
  department: string;
  location: string;
  mode: 'Remote' | 'Hybrid' | 'On-Site';
  duration: string;
  stipendLabel: string;
  skills: string[];
  description: string;
  status: 'OPEN' | 'CLOSED';
  isPublished: boolean;
  archived?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface InternshipApplication {
  id: string;
  internshipId: string;
  internshipTitle: string;
  applicantName: string;
  email: string;
  phone: string;
  institutionOrRole: string;
  portfolioUrl?: string;
  statement: string;
  status: 'SUBMITTED' | 'SHORTLISTED' | 'INTERVIEW' | 'OFFERED' | 'ARCHIVED';
  adminNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudentProjectShowcase {
  id: string;
  title: string;
  category: string;
  summary: string;
  techStack: string[];
  cohortLabel: string;
  authorLabel: string;
  demoUrl?: string;
  isPublished: boolean;
  archived?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export type CrmLeadStage =
  | 'NEW'
  | 'CONTACTED'
  | 'UNDER_DISCUSSION'
  | 'FOLLOW_UP'
  | 'QUALIFIED'
  | 'PROPOSAL_SENT'
  | 'CONVERTED'
  | 'CLOSED'
  | 'ARCHIVED';

export interface CrmLeadHistoryEntry {
  id: string;
  timestamp: string;
  action: string;
  actor: string;
  note?: string;
}

export interface CrmLeadRecord {
  id: string;
  source:
    | 'CONTACT'
    | 'PARTNERSHIP'
    | 'INTERNSHIP'
    | 'CAREER_INTEREST'
    | 'SERVICE_ENQUIRY'
    | 'DIRECT_ENQUIRY'
    | 'PUBLIC_LEARNER';
  referenceId?: string;
  divisionId?: string;
  divisionName?: string;
  serviceSlug?: string;
  serviceName?: string;
  category?: string;
  preferredContactMethod?: 'PHONE' | 'EMAIL' | 'WHATSAPP';
  consentGiven?: boolean;
  isMinor?: boolean;
  guardianName?: string;
  guardianContact?: string;
  extraDetails?: Record<string, string>;
  name: string;
  organization?: string;
  email?: string;
  phone?: string;
  subject: string;
  notes?: string;
  stage: CrmLeadStage;
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  assignedTo?: string;
  followUpDate?: string;
  history?: CrmLeadHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface CorporateServiceItem {
  id: string;
  slug?: string;
  divisionId?: CorporateDivisionId;
  title: string;
  audience: string;
  summary: string;
  whatItInvolves?: string;
  focusAreas?: string[];
  benefits?: string[];
  deliverables: string[];
  ctaLabel: string;
  ctaHref: string;
  sortOrder: number;
  isPublished: boolean;
  archived?: boolean;
  updatedAt?: string;
}

export interface DatabaseSchema {
  settings: WebsiteSettings;
  users: User[];
  modules: ModuleItem[];
  materials: StudyMaterial[];
  videos: VideoItem[];
  assignments: Assignment[];
  quizzes: Quiz[];
  quizSubmissions: QuizSubmission[];
  registrations: StudentRegistration[];
  partnerships: SchoolPartnership[];
  messages: ContactMessage[];
  activities: ActivityItem[];
  gallery: GalleryItem[];
  achievements: AchievementItem[];
  testimonials: TestimonialItem[];
  announcements: Announcement[];
  certificates: CertificateItem[];
  payments?: PaymentRecord[];
  attendance?: AttendanceRecord[];
  assignmentSubmissions?: StudentAssignmentSubmission[];
  notifications?: NotificationLog[];
  inAppNotifications?: InAppNotification[];
  automationLogs?: AutomationLog[];
  auditLogs?: AuditLogEntry[];
  pushSubscriptions?: PushSubscriptionItem[];
  families?: Family[];
  duplicateLogs?: DuplicateAttemptLog[];
  helpRequests?: AdminHelpRequest[];
  revokedTokens?: RevokedTokenEntry[];
  globalRevocationEpoch?: number;
  otpChallenges?: OtpChallengeRecord[];
  rateLimitBuckets?: Record<string, RateLimitDbBucket>;
  pendingSignups?: PendingSignupRecord[];
  courses?: CourseTrack[];
  courseEnrollments?: CourseEnrollment[];
  internships?: InternshipPosting[];
  internshipApplications?: InternshipApplication[];
  studentProjects?: StudentProjectShowcase[];
  crmLeads?: CrmLeadRecord[];
  serviceCatalog?: CorporateServiceItem[];
}

export type FeePaymentStatus = 'PAID' | 'PARTIALLY_PAID' | 'PENDING' | 'OVERDUE';
export type PaymentMethod = 'CASH' | 'UPI' | 'BANK_TRANSFER' | 'OTHER';

export interface StudentFeeRecord {
  totalFee: number;
  concessionAmount?: number;
  concessionReason?: string;
  amountPaid: number;
  amountPending: number;
  status: FeePaymentStatus;
  lastPaymentDate?: string;
  nextPaymentDate?: string;
  feeNotes?: string;
}

export interface PaymentRecord {
  id: string; // e.g. PAY-0001
  receiptNumber: string;
  studentId: string;
  studentRollNumber: string;
  studentName: string;
  amount: number;
  paymentDate: string; // YYYY-MM-DD
  paymentMethod: PaymentMethod;
  transactionId?: string;
  recordedBy: string;
  recordedByName: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';

export interface AttendanceRecord {
  id: string;
  date: string; // YYYY-MM-DD
  studentId: string;
  studentRollNumber: string;
  studentName: string;
  status: AttendanceStatus;
  remarks?: string;
  markedBy: string;
  markedByName: string;
  createdAt: string;
  updatedAt: string;
}
