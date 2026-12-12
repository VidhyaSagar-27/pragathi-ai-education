'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import PageHeaderNav from '@/components/PageHeaderNav';
import {
  Cpu,
  ExternalLink,
  Plus,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';

export default function ProjectsShowcasePage() {
  const [projects, setProjects] = useState<any[]>([]);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [submitState, setSubmitState] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [form, setForm] = useState({
    title: '',
    category: 'NLP & Generative AI',
    summary: '',
    techStackText: 'Prompt Engineering, JavaScript',
    demoUrl: '',
  });

  useEffect(() => {
    Promise.all([
      fetch(`/api/projects?_t=${Date.now()}`, { cache: 'no-store' }).then((r) => r.json()),
      fetch('/api/auth/me').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ])
      .then(([projRes, meRes]) => {
        setProjects(projRes.projects || []);
        if (meRes?.authenticated) setUser(meRes.user);
      })
      .finally(() => setLoading(false));
  }, []);

  const categories = ['ALL', ...Array.from(new Set(projects.map((p) => p.category)))];
  const visible = categoryFilter === 'ALL' ? projects : projects.filter((p) => p.category === categoryFilter);

  const handleSubmitProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitState(null);
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: form.title,
          category: form.category,
          summary: form.summary,
          techStack: form.techStackText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          demoUrl: form.demoUrl || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Submission error');
      setSubmitState({ type: 'ok', text: data.message });
      if (data.project?.isPublished) {
        setProjects((prev) => [data.project, ...prev]);
      }
      setForm({ title: '', category: 'NLP & Generative AI', summary: '', techStackText: '', demoUrl: '' });
    } catch (err: any) {
      setSubmitState({ type: 'err', text: err.message });
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      <Navbar />

      <main className="flex-grow">
        <section className="bg-gradient-to-br from-brand-navy via-slate-900 to-teal-950 text-white py-12 sm:py-16 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto space-y-6">
            <PageHeaderNav
              variant="dark"
              breadcrumbs={[{ label: 'Student Projects' }]}
            />
            <div className="max-w-4xl mx-auto text-center space-y-4">
              <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-teal-500/15 border border-teal-400/30 text-teal-300 text-xs font-bold uppercase tracking-wider">
                <Cpu className="w-4 h-4" />
                <span>Student Projects &amp; Showcase</span>
              </div>
              <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-white">
                Pragathi Innovation Showcase
              </h1>
              <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
                Approved student projects and hands-on learning prototypes reviewed by PRAGATHI LEARNSPACES PRIVATE LIMITED faculty.
              </p>
              <div className="pt-2 flex flex-wrap justify-center gap-3">
                <Link
                  href="/playground"
                  className="px-5 py-2.5 bg-teal-400 hover:bg-teal-300 text-slate-950 rounded-xl text-xs sm:text-sm font-bold transition inline-flex items-center space-x-1.5"
                >
                  <span>Open Interactive AI Playground</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                {user && (
                  <button
                    type="button"
                    onClick={() => setShowForm(!showForm)}
                    className="px-5 py-2.5 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-xl text-xs sm:text-sm font-bold transition inline-flex items-center space-x-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Submit Student Project</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-8">
          {showForm && user && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 max-w-2xl mx-auto space-y-4">
              <h2 className="text-lg font-black text-slate-900">Submit Project for Showcase</h2>
              {submitState && (
                <div
                  className={`p-3 rounded-xl border text-xs flex items-center space-x-2 ${
                    submitState.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {submitState.type === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
                  <span>{submitState.text}</span>
                </div>
              )}
              <form onSubmit={handleSubmitProject} className="space-y-3">
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    placeholder="Project Title"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="w-full text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                  />
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                  >
                    <option value="NLP & Generative AI">NLP &amp; Generative AI</option>
                    <option value="Computer Vision">Computer Vision</option>
                    <option value="Machine Learning">Machine Learning</option>
                    <option value="AI Ethics & Safety">AI Ethics &amp; Safety</option>
                  </select>
                </div>
                <input
                  type="text"
                  required
                  placeholder="Tech Stack (comma separated)"
                  value={form.techStackText}
                  onChange={(e) => setForm({ ...form, techStackText: e.target.value })}
                  className="w-full text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                />
                <textarea
                  required
                  rows={3}
                  placeholder="Short technical summary & learning outcome..."
                  value={form.summary}
                  onChange={(e) => setForm({ ...form, summary: e.target.value })}
                  className="w-full text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                />
                <input
                  type="url"
                  placeholder="Optional Live Demo / Repository URL (https://...)"
                  value={form.demoUrl}
                  onChange={(e) => setForm({ ...form, demoUrl: e.target.value })}
                  className="w-full text-sm px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  Submit Showcase Entry
                </button>
              </form>
            </div>
          )}

          {/* Filters */}
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-brand-navy text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:border-teal-400'
                }`}
              >
                {cat === 'ALL' ? 'All Projects' : cat}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="flex justify-center py-12">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-teal-600" />
            </div>
          ) : visible.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-8 sm:p-12 text-center max-w-2xl mx-auto space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-teal-50 text-teal-700 border border-teal-100 flex items-center justify-center mx-auto">
                <Cpu className="w-7 h-7" />
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                No Published Student Projects Yet
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Verified student showcase projects will appear here after faculty review and administrative approval.
              </p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              {visible.map((proj) => (
                <div
                  key={proj.id}
                  className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between space-y-4 hover:border-teal-400 transition"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-teal-800 border border-teal-200">
                        {proj.category}
                      </span>
                      <span className="text-[11px] font-medium text-slate-400">{proj.cohortLabel}</span>
                    </div>
                    <h3 className="text-lg font-bold text-slate-900">{proj.title}</h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{proj.summary}</p>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-slate-100">
                    <div className="flex flex-wrap gap-1.5">
                      {(proj.techStack || []).map((t: string) => (
                        <span key={t} className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[11px] font-medium">
                          {t}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="inline-flex items-center space-x-1">
                        <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                        <span>{proj.authorLabel}</span>
                      </span>
                      {proj.demoUrl && (
                        <a
                          href={proj.demoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center space-x-1 text-teal-700 font-bold hover:underline"
                        >
                          <span>View Demo</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
