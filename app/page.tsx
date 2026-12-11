import React from 'react';
import { getDb, getFallbackPublicData } from '@/lib/db';
import HomeClient from './HomeClient';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  try {
    const db = await getDb();

    const publicData = {
      settings: db.settings || getFallbackPublicData().settings,
      modules: (db.modules && db.modules.length > 0) ? db.modules : getFallbackPublicData().modules,
      activities: (db.activities || []).filter((a) => a.isPublished && !a.archived),
      gallery: (db.gallery || []).filter((g) => g.isPublished && !g.archived),
      achievements: (db.achievements || []).filter((a) => a.isPublished && !a.archived),
      testimonials: (db.testimonials || []).filter((t) => t.isPublished && !t.archived),
      services: (db.serviceCatalog || []).filter((s) => s.isPublished && !s.archived),
      coursesCount: (db.courses || []).filter((c) => c.isPublished && !c.archived).length,
    };

    return <HomeClient initialData={publicData} />;
  } catch (error) {
    console.error('Failed to load database for homepage, using fallback:', error);
    return (
      <HomeClient
        initialData={{
          ...getFallbackPublicData(),
          services: [],
          coursesCount: 0,
        }}
      />
    );
  }
}
