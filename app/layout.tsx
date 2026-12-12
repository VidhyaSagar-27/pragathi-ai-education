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
    'PRAGATHI LEARNSPACES PRIVATE LIMITED — Empowering Education. Enabling Technology. Driving Innovation. Learn • Explore • Create.',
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
    'Education and Training',
    'Software and Technology',
    'Digital and Creative Services',
    'Research and Innovation',
  ],
  authors: [{ name: 'PRAGATHI LEARNSPACES PRIVATE LIMITED' }],
  icons: {
    icon: [
      { url: '/favicon.ico?v=3', sizes: 'any' },
      { url: '/favicon-16x16.png?v=3', type: 'image/png', sizes: '16x16' },
      { url: '/favicon-32x32.png?v=3', type: 'image/png', sizes: '32x32' },
      { url: '/favicon-48x48.png?v=3', type: 'image/png', sizes: '48x48' },
    ],
    shortcut: '/favicon.ico?v=3',
    apple: [{ url: '/apple-touch-icon.png?v=3', sizes: '180x180', type: 'image/png' }],
  },
  openGraph: {
    title: 'Pragathi Learnspaces | Learn • Explore • Create',
    description:
      'PRAGATHI LEARNSPACES PRIVATE LIMITED — Empowering Education. Enabling Technology. Driving Innovation.',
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
