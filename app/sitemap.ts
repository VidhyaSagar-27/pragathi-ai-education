import { MetadataRoute } from 'next';
import { resolveCorporateCatalog, resolveCorporateDivisions } from '@/lib/company/identity';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://pragathi-learnspaces.vercel.app';
  const currentDate = new Date().toISOString();

  const staticRoutes = [
    '',
    '/about',
    '/services',
    '/curriculum',
    '/courses',
    '/projects',
    '/internships',
    '/playground',
    '/activities',
    '/achievements',
    '/gallery',
    '/partnerships',
    '/register',
    '/verify-certificate',
    '/login',
    '/contact',
    '/privacy-policy',
    '/terms-of-service',
  ];

  const divisionRoutes = resolveCorporateDivisions()
    .filter((d) => d.isPublished !== false && !d.archived)
    .map((d) => `/services/${d.slug}`);

  const serviceRoutes = resolveCorporateCatalog()
    .filter((s) => s.isPublished !== false && !s.archived && s.divisionId && s.slug)
    .map((s) => `/services/${s.divisionId}/${s.slug}`);

  const allRoutes = [...staticRoutes, ...divisionRoutes, ...serviceRoutes];

  return allRoutes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: currentDate,
    changeFrequency: route === '' ? 'daily' : 'weekly',
    priority: route === '' ? 1.0 : route.startsWith('/services') ? 0.85 : 0.8,
  }));
}
