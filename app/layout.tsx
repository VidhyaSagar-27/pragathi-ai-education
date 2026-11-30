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
  title: 'Pragathi Learnspaces | Empowering Students for the AI-Powered Future',
  description:
    'Pragathi Learnspaces (PRAGATHI LEARNSPACES PRIVATE LIMITED) is an Artificial Intelligence education and experiential learning initiative empowering school students with practical AI, machine learning, and future-ready skills.',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Pragathi Learnspaces',
  },
  keywords: [
    'Pragathi Learnspaces',
    'PRAGATHI LEARNSPACES PRIVATE LIMITED',
    'Artificial Intelligence Education',
    'AI Education for Students',
    'AI Foundation Program',
    'Future-Ready Skills',
    'Technology Education',
    'Pragathi AI',
    'School AI Curriculum',
  ],
  authors: [{ name: 'PRAGATHI LEARNSPACES PRIVATE LIMITED' }],
  icons: {
    icon: '/favicon.png',
    apple: '/favicon.png',
  },
  openGraph: {
    title: 'Pragathi Learnspaces | Empowering Students for the AI-Powered Future',
    description:
      'Pragathi Learnspaces: Empowering school students with artificial intelligence, machine learning, and future-ready skills.',
    url: 'https://pragathi-learnspaces.vercel.app',
    siteName: 'Pragathi Learnspaces',
    images: [
      {
        url: '/images/logo.png',
        width: 800,
        height: 800,
        alt: 'Pragathi Learnspaces Official Logo',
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
