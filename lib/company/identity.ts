import type { CompanyMilestone, DirectorProfile, WebsiteSettings } from '@/lib/db/types';

export const COMPANY_IDENTITY = {
  legalName: 'PRAGATHI LEARNSPACES PRIVATE LIMITED',
  brandName: 'Pragathi Learnspaces',
  tagline: 'Learn • Explore • Create',
  cin: 'U85211AP2026PTC129506',
  incorporationDate: '17 November 2026',
  companyType: 'Private Limited Company',
  registeredOffice:
    '18-3415, Railway Station Road, Mudigubba, Sri Sathya Sai District, Andhra Pradesh, India – 515511.',
  officialEmail: 'pragathilearnspaces@gmail.com',
  officialPhone: '+91 9347758057',
  websiteUrl: 'https://pragathi-learnspaces.vercel.app',
  logoUrl: '/images/logo.png',
  programName: 'Pragathi Learnspaces Foundation Program',
} as const;

export const DEFAULT_DIRECTORS: DirectorProfile[] = [
  {
    id: 'dir_chavati_vidhya_sagar',
    name: 'CHAVATI VIDHYA SAGAR',
    role: 'Co-Founder & Director',
    photoUrl: '',
    bio: '',
  },
  {
    id: 'dir_maasireddy_bhanuprakash_reddy',
    name: 'MAASIREDDY BHANUPRAKASH REDDY',
    role: 'Co-Founder & Director',
    photoUrl: '',
    bio: '',
  },
];

export const DEFAULT_COMPANY_JOURNEY: CompanyMilestone[] = [
  {
    id: 'journey_2026_08',
    date: '14 August 2026',
    title: 'Launch of Pragathi AI Foundation Program',
    description:
      'Initiated structured school-level Artificial Intelligence and computational thinking education under the Pragathi AI Foundation Program.',
  },
  {
    id: 'journey_2026_10',
    date: '16 October 2026',
    title: 'Rebranding to Pragathi Learnspace',
    description:
      'Transitioned platform identity and educational initiatives to Pragathi Learnspace.',
  },
  {
    id: 'journey_2026_11',
    date: '17 November 2026',
    title: 'Incorporation of PRAGATHI LEARNSPACES PRIVATE LIMITED',
    description:
      'Officially incorporated as a Private Limited Company (CIN: U85211AP2026PTC129506) in Andhra Pradesh, India.',
  },
];

export const DEFAULT_CORE_VALUES: string[] = [
  'Accessibility',
  'Practical Learning',
  'Curiosity',
  'Integrity',
];

const LEGACY_PLACEHOLDER_PHONES = new Set([
  '+91 9618611522',
  '9618611522',
  '+919618611522',
  '+91 6281738986',
  '6281738986',
  '+916281738986',
]);

const LEGACY_PLACEHOLDER_EMAILS = new Set([
  'hello.pragathiai@gmail.com',
  'support@pragathiai.com',
  'admissions@pragathiai.com',
]);

function normalizePhoneField(val: string | undefined, fallback: string): string {
  const trimmed = String(val || '').trim();
  if (!trimmed || LEGACY_PLACEHOLDER_PHONES.has(trimmed)) {
    return fallback;
  }
  return trimmed;
}

/**
 * Resolves verified official PRAGATHI LEARNSPACES PRIVATE LIMITED company settings
 * cleanly over stale legacy placeholder strings while preserving Admin-customized values
 * and leaving backend integration credentials (whatsappConfig, gmailConfig, emailConfig) untouched.
 */
export function resolveCompanySettings(raw?: Partial<WebsiteSettings> | null): WebsiteSettings {
  const s = (raw || {}) as Partial<WebsiteSettings>;
  const rawEmail = String(s.email || '').trim();
  const resolvedEmail =
    !rawEmail || LEGACY_PLACEHOLDER_EMAILS.has(rawEmail.toLowerCase())
      ? COMPANY_IDENTITY.officialEmail
      : rawEmail;

  const rawHeading = String(s.heroHeading || '').trim();
  const resolvedHeroHeading =
    !rawHeading || rawHeading.toUpperCase() === 'PRAGATHI AI'
      ? COMPANY_IDENTITY.brandName
      : rawHeading;

  const rawTagline = String(s.tagline || '').trim();
  const resolvedTagline =
    !rawTagline || rawTagline === 'Empowering Students for the AI-Powered Future'
      ? COMPANY_IDENTITY.tagline
      : rawTagline;

  const rawHeroTagline = String(s.heroTagline || '').trim();
  const resolvedHeroTagline =
    !rawHeroTagline || rawHeroTagline === 'Empowering Students for the AI-Powered Future'
      ? COMPANY_IDENTITY.tagline
      : rawHeroTagline;

  const rawProgramName = String(s.programName || '').trim();
  const resolvedProgramName =
    !rawProgramName || /pragathi ai/i.test(rawProgramName)
      ? COMPANY_IDENTITY.programName
      : rawProgramName;

  const rawAbout = String(s.aboutOverview || '').trim();
  const resolvedAbout =
    !rawAbout || /^PRAGATHI AI\b/i.test(rawAbout)
      ? 'Pragathi Learnspaces (PRAGATHI LEARNSPACES PRIVATE LIMITED) is an educational technology initiative designed to introduce students to Artificial Intelligence and modern computing in a simple, practical, and structured way.'
      : rawAbout;

  const rawSecPhone = String(s.phoneSecondary || '').trim();
  const resolvedSecPhone = LEGACY_PLACEHOLDER_PHONES.has(rawSecPhone) ? '' : rawSecPhone;

  return {
    websiteName: s.websiteName || COMPANY_IDENTITY.legalName,
    legalName: s.legalName || COMPANY_IDENTITY.legalName,
    brandName: s.brandName || COMPANY_IDENTITY.brandName,
    programName: resolvedProgramName,
    tagline: resolvedTagline,
    cin: s.cin || COMPANY_IDENTITY.cin,
    incorporationDate: s.incorporationDate || COMPANY_IDENTITY.incorporationDate,
    companyType: s.companyType || COMPANY_IDENTITY.companyType,
    registeredOffice: s.registeredOffice || COMPANY_IDENTITY.registeredOffice,
    logoUrl: s.logoUrl || COMPANY_IDENTITY.logoUrl,
    heroHeading: resolvedHeroHeading,
    heroTagline: resolvedHeroTagline,
    heroDescription:
      s.heroDescription ||
      'Structured Artificial Intelligence and technology learning through interactive classroom activities, practical clarity, and guided foundation modules.',
    phonePrimary: normalizePhoneField(s.phonePrimary, COMPANY_IDENTITY.officialPhone),
    phoneSecondary: resolvedSecPhone,
    email: resolvedEmail,
    instagramHandle: s.instagramHandle || '',
    instagramUrl: s.instagramUrl || '',
    aboutOverview: resolvedAbout,
    missionStatement:
      s.missionStatement ||
      'To make Artificial Intelligence education accessible, engaging, practical, and understandable for students.',
    visionStatement:
      s.visionStatement ||
      'To prepare students for a technology-driven future by developing curiosity, creativity, practical understanding, and problem-solving skills.',
    coreValues:
      Array.isArray(s.coreValues) && s.coreValues.length > 0 ? s.coreValues : DEFAULT_CORE_VALUES,
    directors:
      Array.isArray(s.directors) && s.directors.length > 0 ? s.directors : DEFAULT_DIRECTORS,
    companyJourney:
      Array.isArray(s.companyJourney) && s.companyJourney.length > 0
        ? s.companyJourney
        : DEFAULT_COMPANY_JOURNEY,
    showHomepageStats: Boolean(s.showHomepageStats),
    automationRules: s.automationRules || {
      registrationSubmitted: true,
      registrationAccepted: true,
      registrationRejected: true,
      passwordReset: true,
      paymentConfirmed: true,
      attendanceAlerts: true,
      announcements: true,
      contactEnquiries: true,
      crmFollowups: true,
    },
    whatsappConfig: s.whatsappConfig,
    emailConfig: s.emailConfig,
    gmailConfig: s.gmailConfig,
    updatedAt: s.updatedAt || new Date().toISOString(),
  };
}
