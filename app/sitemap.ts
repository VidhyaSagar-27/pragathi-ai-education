import { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://pragathi-learnspaces.vercel.app';
  const currentDate = new Date().toISOString();

  const routes = [
    '',
    '/about',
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
  ];

  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: currentDate,
    changeFrequency: route === '' ? 'daily' : 'weekly',
    priority: route === '' ? 1.0 : 0.8,
  }));
}
