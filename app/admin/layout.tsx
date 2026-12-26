'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import BrandLogo from '@/components/BrandLogo';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  UserCheck,
  Building2,
  Mail,
  Sliders,
  Settings,
  Image,
  Trophy,
  BookOpen,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  ShieldAlert,
  Layers,
  FileQuestion,
  Bell,
  MessageSquare,
  CalendarCheck,
  CreditCard,
  Search,
  Home,
  ArrowLeft,
  FolderKanban,
} from 'lucide-react';
import { LanguageSwitcherDropdown } from '@/lib/i18n';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [adminUser, setAdminUser] = useState<any>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [pendingHelpCount, setPendingHelpCount] = useState(0);

  const fetchPending = () => {
    fetch(`/api/admin/overview?_t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.stats?.pendingRegistrations !== undefined) {
          setPendingCount(d.stats.pendingRegistrations);
        }
        if (d?.stats?.pendingHelpRequests !== undefined) {
          setPendingHelpCount(d.stats.pendingHelpRequests);
        }
      })
      .catch(() => {});
  };

  useEffect(() => {
    fetch('/api/auth/me')
      .then((res) => {
        if (!res.ok) {
          router.push('/login?callbackUrl=/admin');
          return null;
        }
        return res.json();
      })
      .then((data) => {
        if (data?.authenticated && data.user.role === 'ADMIN') {
          setAdminUser(data.user);
        } else {
          router.push('/login?error=unauthorized_admin');
        }
      })
      .catch(() => router.push('/login?callbackUrl=/admin'));

    fetchPending();
    setMobileNavOpen(false);
  }, [router, pathname]);

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  };

  const navSections = [
    {
      group: 'Core Control',
      items: [
        { label: 'Overview', href: '/admin', icon: LayoutDashboard },
        { label: 'CRM & Enquiries Hub', href: '/admin/crm', icon: Building2 },
        { label: 'Student Registrations', href: '/admin/registrations', icon: UserCheck },
        { label: 'Automation & Logs', href: '/admin/automation', icon: Bell },
        { label: 'School Partnerships', href: '/admin/partnerships', icon: Building2 },
        { label: 'Contact Messages', href: '/admin/messages', icon: Mail },
      ],
    },
    {
      group: 'Academic & Financial Ops',
      items: [
        { label: 'Manage Students', href: '/admin/students', icon: Users },
        { label: 'Attendance System', href: '/admin/attendance', icon: CalendarCheck },
        { label: 'Fees & Payments', href: '/admin/fees', icon: CreditCard },
        { label: 'Help & Password Requests', href: '/admin/requests', icon: MessageSquare },
        { label: 'Manage Instructors', href: '/admin/instructors', icon: GraduationCap },
        { label: 'Parent Portal View', href: '/parent', icon: Users },
        { label: 'Learner Portal View', href: '/learner', icon: BookOpen },
        { label: 'Student Log Reports', href: '/admin/reports', icon: Trophy },
        { label: 'Projects & Innovation', href: '/admin/projects', icon: FolderKanban },
      ],
    },
    {
      group: 'Website CMS & Content',
      items: [
        { label: 'Curriculum & Syllabus', href: '/admin/curriculum', icon: Layers },
        { label: 'Website CMS & Media', href: '/admin/cms', icon: Sliders },
        { label: 'Faculty Quiz Center', href: '/instructor/quizzes', icon: FileQuestion },
        { label: 'Study Materials', href: '/instructor/materials', icon: BookOpen },
        { label: 'Session Activities', href: '/instructor/activities', icon: BookOpen },
      ],
    },
    {
      group: 'System Settings',
      items: [
        { label: 'Brand & Site Settings', href: '/admin/settings', icon: Settings },
      ],
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* Mobile Top Header */}
      <div className="md:hidden h-14 bg-white border-b border-slate-200 px-4 flex items-center justify-between sticky top-0 z-40">
        <Link href="/" className="flex items-center">
          <BrandLogo variant="light" size="sm" />
        </Link>
        <button
          onClick={() => setMobileNavOpen(!mobileNavOpen)}
          className="p-2 text-slate-600 rounded-lg hover:bg-slate-100"
        >
          {mobileNavOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Mobile Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-40 md:hidden transition-opacity"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Admin Sidebar */}
      <aside
        className={`fixed md:sticky top-0 h-screen w-64 bg-slate-900 text-slate-200 flex flex-col justify-between z-50 transition-transform duration-200 ease-in-out ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="p-5 flex flex-col h-full overflow-y-auto">
          {/* Brand header */}
          <div className="pb-4 border-b border-slate-800">
            <Link href="/" className="inline-block py-1">
              <BrandLogo variant="dark" size="sm" />
            </Link>
            <div className="mt-2.5 flex items-center space-x-1.5 text-xs font-bold text-teal-400 uppercase tracking-wider">
              <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
              <span>Admin Control Centre</span>
            </div>
          </div>

          {/* Admin User info */}
          {adminUser && (
            <div className="my-4 p-3 bg-slate-800/80 border border-slate-700/80 rounded-xl">
              <p className="text-xs font-bold text-white truncate">{adminUser.name}</p>
              <p className="text-[11px] text-slate-400 truncate">{adminUser.email}</p>
              <span className="inline-block mt-1 text-[10px] font-bold bg-teal-500/20 text-teal-300 px-2 py-0.5 rounded border border-teal-500/30">
                Master Authority
              </span>
            </div>
          )}

          {/* Grouped Navigation */}
          <nav className="space-y-5 flex-grow pt-2">
            {navSections.map((sec) => (
              <div key={sec.group} className="space-y-1">
                <p className="px-3 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  {sec.group}
                </p>
                {sec.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href;
                  return (
                    <Link
                      key={item.label}
                      href={item.href}
                      onClick={() => setMobileNavOpen(false)}
                      className={`flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                        isActive
                          ? 'bg-teal-600 text-white font-bold shadow-sm'
                          : 'text-slate-300 hover:text-white hover:bg-slate-800'
                      }`}
                    >
                      <div className="flex items-center space-x-3">
                        <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                        <span>{item.label}</span>
                      </div>
                      {(item.href === '/admin/registrations' || item.href === '/admin/students') && pendingCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-amber-500 text-slate-950">
                          {pendingCount}
                        </span>
                      )}
                      {item.href === '/admin/requests' && pendingHelpCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-rose-500 text-white animate-pulse">
                          {pendingHelpCount}
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            ))}
          </nav>

          {/* Bottom Actions */}
          <div className="pt-4 border-t border-slate-800 flex items-center justify-between">
            <Link
              href="/"
              target="_blank"
              className="text-[11px] font-semibold text-slate-400 hover:text-teal-300 transition"
            >
              View Public Site ↗
            </Link>
            <button
              onClick={handleLogout}
              className="p-2 text-rose-400 hover:text-rose-300 hover:bg-rose-950/40 rounded-lg transition"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Admin Area */}
      <main className="flex-1 p-2.5 sm:p-4 md:p-6 lg:p-8 max-w-7xl mx-auto w-full flex flex-col">
        {/* Top Control Bar */}
        <div
          data-testid="portal-top-nav"
          className="sticky top-14 md:top-2 z-30 mb-4 flex flex-wrap items-center justify-between gap-2.5 bg-white/95 backdrop-blur-md p-2.5 sm:px-4 sm:py-2.5 rounded-2xl border border-slate-200/90 shadow-xs"
        >
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => router.back()}
              className="inline-flex items-center space-x-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 transition cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
            <Link
              href="/"
              className="inline-flex items-center space-x-1.5 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 transition"
            >
              <Home className="w-3.5 h-3.5" />
              <span>Home</span>
            </Link>
            {pathname !== '/admin' && (
              <Link
                href="/admin"
                className="inline-flex items-center space-x-1.5 px-2.5 py-1.5 text-xs font-semibold text-teal-700 hover:text-teal-900 bg-teal-50 hover:bg-teal-100 rounded-xl border border-teal-200 transition"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                <span>Admin Overview</span>
              </Link>
            )}
            <button
              onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))}
              className="hidden md:inline-flex items-center space-x-2 px-3 py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 transition cursor-pointer"
              title="Search students, pages (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5 text-teal-600" />
              <span>Quick Search</span>
              <kbd className="text-[10px] bg-white border border-slate-300 px-1.5 py-0.5 rounded font-mono">⌘K</kbd>
            </button>
          </div>

          <div className="flex items-center space-x-2">
            <LanguageSwitcherDropdown />
          </div>
        </div>

        {children}
      </main>
    </div>
  );
}
