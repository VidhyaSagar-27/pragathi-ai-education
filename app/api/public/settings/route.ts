import { NextResponse } from 'next/server';
import { getDb, getFallbackPublicData, noCacheHeaders } from '@/lib/db';
import { resolveCompanySettings } from '@/lib/company/identity';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

/**
 * Exposes strictly non-secret corporate display and contact fields for client-rendered
 * public pages (Footer, Contact, About, Login, Register) so Admin CMS updates reflect everywhere.
 */
export async function GET() {
  try {
    const db = await getDb();
    const s = resolveCompanySettings(db.settings);
    return NextResponse.json(
      {
        settings: {
          websiteName: s.websiteName,
          legalName: s.legalName,
          brandName: s.brandName,
          programName: s.programName,
          tagline: s.tagline,
          cin: s.cin,
          incorporationDate: s.incorporationDate,
          companyType: s.companyType,
          registeredOffice: s.registeredOffice,
          logoUrl: s.logoUrl,
          heroHeading: s.heroHeading,
          heroTagline: s.heroTagline,
          heroDescription: s.heroDescription,
          phonePrimary: s.phonePrimary,
          phoneSecondary: s.phoneSecondary,
          email: s.email,
          instagramHandle: s.instagramHandle,
          instagramUrl: s.instagramUrl,
          aboutOverview: s.aboutOverview,
          missionStatement: s.missionStatement,
          visionStatement: s.visionStatement,
          coreValues: s.coreValues,
          coreValuesDetailed: s.coreValuesDetailed,
          whoWeAre: s.whoWeAre,
          innovationPhilosophy: s.innovationPhilosophy,
          corporateDivisions: s.corporateDivisions,
          directors: s.directors,
          companyJourney: s.companyJourney,
          linkedinUrl: s.linkedinUrl,
          privacyNotice: s.privacyNotice,
          termsNotice: s.termsNotice,
          showAdditionalContacts: s.showAdditionalContacts !== false,
          additionalPhones: s.showAdditionalContacts !== false ? (s.additionalPhones || []) : [],
          showHomepageStats: Boolean(s.showHomepageStats),
        },
      },
      { headers: noCacheHeaders }
    );
  } catch {
    const fallback = resolveCompanySettings(getFallbackPublicData().settings);
    return NextResponse.json({ settings: fallback }, { headers: noCacheHeaders });
  }
}
