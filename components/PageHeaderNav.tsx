'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, ChevronRight, Home, LayoutDashboard } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface PageHeaderNavProps {
  breadcrumbs?: BreadcrumbItem[];
  backHref?: string;
  backLabel?: string;
  dashboardHref?: string;
  dashboardLabel?: string;
  variant?: 'light' | 'dark';
  sticky?: boolean;
  className?: string;
}

function resolveDashboardForRole(role?: string): string {
  const r = String(role || '').toUpperCase();
  if (r === 'ADMIN') return '/admin';
  if (r === 'INSTRUCTOR') return '/instructor';
  if (r === 'PARENT') return '/parent';
  if (r === 'LEARNER') return '/learner';
  if (r === 'STUDENT') return '/student';
  return '/login';
}

export default function PageHeaderNav({
  breadcrumbs = [],
  backHref = '/',
  backLabel = 'Back',
  dashboardHref,
  dashboardLabel = 'Dashboard',
  variant = 'light',
  sticky = true,
  className = '',
}: PageHeaderNavProps) {
  const router = useRouter();
  const [resolvedDashboard, setResolvedDashboard] = useState<string | null>(dashboardHref || null);

  useEffect(() => {
    if (dashboardHref) {
      setResolvedDashboard(dashboardHref);
      return;
    }
    fetch('/api/auth/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.authenticated && d?.user?.role) {
          setResolvedDashboard(resolveDashboardForRole(d.user.role));
        }
      })
      .catch(() => {});
  }, [dashboardHref]);

  const handleBack = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push(backHref);
    }
  };

  const isDark = variant === 'dark';
  const btnCls = isDark
    ? 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-semibold transition cursor-pointer shrink-0'
    : 'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold shadow-2xs transition cursor-pointer shrink-0';

  const crumbTextCls = isDark ? 'text-slate-300' : 'text-slate-500';
  const crumbActiveCls = isDark ? 'text-teal-300 font-semibold' : 'text-slate-900 font-semibold';
  const crumbLinkCls = isDark ? 'hover:text-white transition-colors' : 'hover:text-teal-700 transition-colors';

  const barBgCls = sticky
    ? isDark
      ? 'sticky top-16 z-30 w-full bg-[#0a2540]/95 backdrop-blur-md border-b border-slate-800/90 shadow-2xs'
      : 'sticky top-16 z-30 w-full bg-white/95 backdrop-blur-md border-b border-slate-200/80 shadow-2xs'
    : '';

  const innerCls = sticky
    ? 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2'
    : 'flex flex-wrap items-center justify-between gap-3';

  return (
    <div
      className={`${barBgCls} ${className}`.trim()}
      data-testid="page-header-nav"
      aria-label="Page navigation and breadcrumbs"
    >
      <div className={innerCls}>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={handleBack} className={btnCls}>
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{backLabel}</span>
          </button>

          <Link href="/" className={btnCls}>
            <Home className="w-3.5 h-3.5" />
            <span>Home</span>
          </Link>

          {resolvedDashboard && resolvedDashboard !== '/login' && (
            <Link href={resolvedDashboard} className={btnCls}>
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>{dashboardLabel}</span>
            </Link>
          )}
        </div>

        {breadcrumbs.length > 0 && (
          <nav
            aria-label="Breadcrumb"
            className={`hidden sm:flex flex-wrap items-center gap-1.5 text-xs ${crumbTextCls} min-w-0`}
          >
            <Link href="/" className={crumbLinkCls}>
              Home
            </Link>
            {breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={`${crumb.label}-${idx}`}>
                <ChevronRight className="w-3.5 h-3.5 opacity-60 shrink-0" />
                {crumb.href ? (
                  <Link href={crumb.href} className={`${crumbLinkCls} truncate max-w-[180px]`}>
                    {crumb.label}
                  </Link>
                ) : (
                  <span className={`${crumbActiveCls} truncate max-w-[240px]`}>{crumb.label}</span>
                )}
              </React.Fragment>
            ))}
          </nav>
        )}
      </div>
    </div>
  );
}
