import type { Metadata, Viewport } from 'next';
import './globals.css';
import AiChatbot from '@/components/AiChatbot';
import PwaInstallPrompt from '@/components/PwaInstallPrompt';
import CommandPalette from '@/components/CommandPalette';

export const viewport: Viewport = {
  themeColor: '#0f766e',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  metadataBase: new URL('https://pragathi-learnspaces.vercel.app'),
  alternates: {
    canonical: '/',
  },
  title: 'Pragathi Learnspaces | Learn • Explore • Create',
  description:
    'PRAGATHI LEARNSPACES PRIVATE LIMITED — Structured Artificial Intelligence and technology education platform. Learn • Explore • Create.',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Pragathi Learnspaces',
  },
  keywords: [
    'Pragathi Learnspaces',
    'PRAGATHI LEARNSPACES PRIVATE LIMITED',
    'Learn Explore Create',
    'Artificial Intelligence Education',
    'AI Education for Students',
    'Foundation Program',
    'Future-Ready Skills',
    'School AI Curriculum',
  ],
  authors: [{ name: 'PRAGATHI LEARNSPACES PRIVATE LIMITED' }],
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon.png', type: 'image/png', sizes: '256x256' },
    ],
    apple: '/favicon.png',
  },
  openGraph: {
    title: 'Pragathi Learnspaces | Learn • Explore • Create',
    description:
      'PRAGATHI LEARNSPACES PRIVATE LIMITED — Empowering school students with structured AI and technology education.',
    url: 'https://pragathi-learnspaces.vercel.app',
    siteName: 'Pragathi Learnspaces',
    images: [
      {
        url: '/images/logo.png',
        width: 1024,
        height: 1024,
        alt: 'PRAGATHI LEARNSPACES PRIVATE LIMITED Official Logo',
      },
    ],
    locale: 'en_IN',
    type: 'website',
  },
};

import { LanguageProvider } from '@/lib/i18n';

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="scroll-smooth">
      <body className="min-h-screen flex flex-col font-sans bg-slate-50 text-slate-900 antialiased selection:bg-teal-100 selection:text-teal-900">
        <LanguageProvider>
          {children}
          <AiChatbot />
          <PwaInstallPrompt />
          <CommandPalette />
        </LanguageProvider>
      </body>
    </html>
  );
}
