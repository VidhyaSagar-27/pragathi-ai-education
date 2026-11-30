import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin/', '/instructor/', '/api/'],
      },
    ],
    sitemap: 'https://pragathi-learnspaces.vercel.app/sitemap.xml',
  };
}
