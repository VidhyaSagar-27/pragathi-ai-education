import React from 'react';
import type { Metadata } from 'next';
import HomeClient from './HomeClient';
import { getDb, getFallbackPublicData } from '@/lib/db';
import { DatabaseSchema } from '@/lib/db/types';
import {
  COMPANY_IDENTITY,
  resolveCompanySettings,
  resolveCorporateDivisions,
} from '@/lib/company/identity';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: `${COMPANY_IDENTITY.brandName} | ${COMPANY_IDENTITY.legalName}`,
  description: COMPANY_IDENTITY.heroDescription,
  alternates: { canonical: 'https://pragathi-learnspaces.vercel.app/' },
};

export default async function Home() {
  let dbData: Partial<DatabaseSchema> = getFallbackPublicData();
  try {
    dbData = await getDb();
  } catch {
    // Fallback cleanly to initial company snapshot
  }

  const settings = resolveCompanySettings(dbData.settings);
  const divisions = resolveCorporateDivisions(settings.corporateDivisions).filter(
    (d) => d.isPublished !== false && !d.archived
  );

  const publishedProjects = (dbData.studentProjects || []).filter(
    (p) => p.isPublished === true && !p.archived
  );
  const publishedActivities = (dbData.activities || []).filter(
    (a) => a.isPublished !== false && !a.archived
  );
  const publishedGallery = (dbData.gallery || []).filter(
    (g) => g.isPublished !== false && !g.archived
  );

  return (
    <HomeClient
      settings={settings}
      divisions={divisions}
      publishedProjects={publishedProjects}
      publishedActivities={publishedActivities}
      publishedGallery={publishedGallery}
    />
  );
}
