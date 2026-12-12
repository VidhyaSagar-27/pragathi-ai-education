'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, BookOpen, Code2, Lightbulb, Palette, Search } from 'lucide-react';
import { CorporateDivisionItem, CorporateServiceItem } from '@/lib/db/types';

const DIVISION_ICONS: Record<string, React.ReactNode> = {
  'education-training': <BookOpen className="w-5 h-5 text-teal-700" />,
  'software-technology': <Code2 className="w-5 h-5 text-teal-700" />,
  'digital-creative': <Palette className="w-5 h-5 text-teal-700" />,
  'research-innovation': <Lightbulb className="w-5 h-5 text-teal-700" />,
};

interface ServicesDirectoryClientProps {
  divisions: CorporateDivisionItem[];
  services: CorporateServiceItem[];
}

export default function ServicesDirectoryClient({
  divisions,
  services,
}: ServicesDirectoryClientProps) {
  const [query, setQuery] = useState('');
  const [activeDivision, setActiveDivision] = useState<string>('ALL');

  const visibleServices = useMemo(() => {
    const q = query.trim().toLowerCase();
    return services.filter((s) => {
      if (s.isPublished === false || s.archived) return false;
      if (activeDivision !== 'ALL' && s.divisionId !== activeDivision) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        s.audience.toLowerCase().includes(q) ||
        (s.focusAreas || []).some((f) => f.toLowerCase().includes(q))
      );
    });
  }, [services, query, activeDivision]);

  const visibleDivisions = divisions.filter(
    (d) =>
      d.isPublished !== false &&
      !d.archived &&
      (activeDivision === 'ALL' || d.id === activeDivision)
  );

  return (
    <div className="space-y-10">
      {/* Filter & Search Bar */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search services, focus areas or audience..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 bg-slate-50/70 text-sm text-slate-900 focus:bg-white focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-500/20"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveDivision('ALL')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                activeDivision === 'ALL'
                  ? 'bg-[#0a2540] text-white border-[#0a2540]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              All Divisions ({services.filter((s) => s.isPublished !== false && !s.archived).length})
            </button>
            {divisions
              .filter((d) => d.isPublished !== false && !d.archived)
              .map((div) => (
                <button
                  key={div.id}
                  type="button"
                  onClick={() => setActiveDivision(div.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                    activeDivision === div.id
                      ? 'bg-[#0a2540] text-white border-[#0a2540]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {div.name}
                </button>
              ))}
          </div>
        </div>
      </div>

      {/* Grouped by Business Division */}
      {visibleDivisions.map((division) => {
        const divServices = visibleServices.filter((s) => s.divisionId === division.id);
        if (divServices.length === 0) return null;

        return (
          <section key={division.id} className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 pb-4">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-200 shrink-0">
                  {DIVISION_ICONS[division.id] || <BookOpen className="w-5 h-5 text-teal-700" />}
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700">
                    {division.shortLabel}
                  </span>
                  <h2 className="text-xl sm:text-2xl font-bold text-[#0a2540]">
                    {division.name}
                  </h2>
                  <p className="text-sm text-slate-600 mt-1 max-w-3xl leading-relaxed">
                    {division.introduction}
                  </p>
                </div>
              </div>
              <Link
                href={`/services/${division.slug}`}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700 hover:text-teal-900 shrink-0"
              >
                Explore Division <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {divServices.map((srv) => (
                <Link
                  key={srv.id}
                  href={`/services/${division.slug}/${srv.slug || srv.id}`}
                  className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-teal-300 hover:shadow-md transition-all flex flex-col justify-between"
                >
                  <div>
                    <h3 className="text-base font-bold text-[#0a2540] group-hover:text-teal-700 transition-colors">
                      {srv.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 mt-2 leading-relaxed">
                      {srv.summary}
                    </p>
                    {Array.isArray(srv.focusAreas) && srv.focusAreas.length > 0 && (
                      <div className="mt-3.5 flex flex-wrap gap-1.5">
                        {srv.focusAreas.slice(0, 4).map((area) => (
                          <span
                            key={area}
                            className="inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                          >
                            {area}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-teal-700">
                    <span>{srv.ctaLabel || 'Explore Details'}</span>
                    <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                  </div>
                </Link>
              ))}
            </div>
          </section>
        );
      })}

      {visibleServices.length === 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-600">
          No published services matched your filter criteria. Clear your search to view all
          corporate divisions and service categories.
        </div>
      )}
    </div>
  );
}
