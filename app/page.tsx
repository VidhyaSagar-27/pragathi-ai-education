import React from 'react';
import { getDb, getFallbackPublicData } from '@/lib/db';
import { INBUILT_COURSES, INBUILT_SERVICES } from '@/lib/db/initialContent';
import HomeClient from './HomeClient';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  try {
    const db = await getDb();

    const publicData = {
      settings: db.settings || getFallbackPublicData().settings,
      modules: (db.modules && db.modules.length > 0) ? db.modules : getFallbackPublicData().modules,
      activities: (db.activities || []).filter((a) => a.isPublished),
      gallery: (db.gallery || []).filter((g) => g.isPublished),
      achievements: (db.achievements || []).filter((a) => a.isPublished),
      testimonials: (db.testimonials || []).filter((t) => t.isPublished),
      services: (db.serviceCatalog && db.serviceCatalog.length > 0 ? db.serviceCatalog : INBUILT_SERVICES).filter(
        (s) => s.isPublished
      ),
      coursesCount: (db.courses && db.courses.length > 0 ? db.courses : INBUILT_COURSES).filter((c) => c.isPublished)
        .length,
    };

    return <HomeClient initialData={publicData} />;
  } catch (error) {
    console.error('Failed to load database for homepage, using fallback:', error);
    return (
      <HomeClient
        initialData={{
          ...getFallbackPublicData(),
          services: INBUILT_SERVICES,
          coursesCount: INBUILT_COURSES.length,
        }}
      />
    );
  }
}
