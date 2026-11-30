import { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Pragathi Learnspaces - AI Education & Learning Platform',
    short_name: 'Pragathi Learnspaces',
    description: 'Empowering Young Minds with School AI Education, Multi-Mode Exams, and Hands-on Innovation - Pragathi Learnspaces.',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#0f766e',
    icons: [
      {
        src: '/images/logo.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/images/logo.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}
