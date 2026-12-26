import React from 'react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import AiPlayground from '@/components/AiPlayground';
import PageHeaderNav from '@/components/PageHeaderNav';
import { Sparkles } from 'lucide-react';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Interactive AI Playground | Pragathi Learnspaces',
  description: 'Hands-on interactive AI sandbox by Pragathi Learnspaces: explore neural network concepts, prompt engineering, and computer vision matrix filtering.',
};

export default function PlaygroundPage() {
  return (
    <div className="flex flex-col min-h-screen bg-slate-50 pt-16">
      <Navbar />
      <PageHeaderNav breadcrumbs={[{ label: 'AI Playground' }]} />

      <main className="flex-grow w-full">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6">
          <div className="bg-white p-6 sm:p-10 rounded-3xl border border-slate-200 shadow-xs">
            <div className="flex items-center space-x-2 text-teal-700 text-xs font-bold uppercase tracking-wider mb-2">
              <Sparkles className="w-4 h-4" />
              <span>Experiential Learning</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
              Pragathi Learnspaces Interactive AI Playground
            </h1>
            <p className="text-sm sm:text-base text-slate-600 mt-2 max-w-3xl leading-relaxed">
              Bridge theory and practice. Experiment with live neural network forward-pass activations, test prompt sampling temperatures, and explore computer vision kernel filtering in an intuitive, interactive environment.
            </p>
          </div>

          <AiPlayground />
        </div>
      </main>

      <Footer />
    </div>
  );
}
