'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Award,
  BookOpen,
  Briefcase,
  ChevronDown,
  Code2,
  Compass,
  FolderKanban,
  GraduationCap,
  Image as ImageIcon,
  Layers,
  Lightbulb,
  LogIn,
  Menu,
  Palette,
  Phone,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import BrandLogo from '@/components/BrandLogo';
import { COMPANY_IDENTITY, DEFAULT_DIVISIONS } from '@/lib/company/identity';

const DIVISION_LINKS = DEFAULT_DIVISIONS.map((d) => ({
  href: `/services/${d.slug}`,
  label: d.name,
  desc: d.shortLabel,
  id: d.id,
}));

const INITIATIVE_LINKS = [
  { href: '/curriculum', label: 'Educational Programs', icon: BookOpen },
  { href: '/courses', label: 'Online Courses', icon: GraduationCap },
  { href: '/playground', label: 'AI Playground', icon: Sparkles },
  { href: '/projects', label: 'Student Projects', icon: FolderKanban },
  { href: '/gallery', label: 'Activities & Gallery', icon: ImageIcon },
  { href: '/achievements', label: 'Achievements', icon: Award },
  { href: '/internships', label: 'Internships & Careers', icon: Briefcase },
  { href: '/verify-certificate', label: 'Verify Certificate', icon: UserCheck },
];

export default function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const [initiativesOpen, setInitiativesOpen] = useState(false);
  const [mobileServicesOpen, setMobileServicesOpen] = useState(false);
  const [mobileInitiativesOpen, setMobileInitiativesOpen] = useState(false);

  const [phonePrimary, setPhonePrimary] = useState(COMPANY_IDENTITY.officialPhone);
  const [portalHref, setPortalHref] = useState<string>('/login');
  const [portalLabel, setPortalLabel] = useState<string>('Portal Login');

  useEffect(() => {
    setMobileOpen(false);
    setServicesOpen(false);
    setInitiativesOpen(false);
  }, [pathname]);

  useEffect(() => {
    let active = true;
    fetch('/api/public/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d?.settings) return;
        if (d.settings.phonePrimary) setPhonePrimary(d.settings.phonePrimary);
      })
      .catch(() => null);

    fetch('/api/auth/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d?.user?.role) return;
        const r = String(d.user.role).toUpperCase();
        if (r === 'ADMIN') {
          setPortalHref('/admin');
          setPortalLabel('Admin Portal');
        } else if (r === 'INSTRUCTOR') {
          setPortalHref('/instructor');
          setPortalLabel('Faculty Portal');
        } else if (r === 'PARENT') {
          setPortalHref('/parent');
          setPortalLabel('Parent Portal');
        } else if (r === 'LEARNER') {
          setPortalHref('/learner');
          setPortalLabel('Learner Portal');
        } else if (r === 'STUDENT') {
          setPortalHref('/student');
          setPortalLabel('Student Portal');
        }
      })
      .catch(() => null);

    return () => {
      active = false;
    };
  }, []);

  const divisionIcon = (id: string) => {
    if (id === 'education-training') return <BookOpen className="w-4 h-4 text-teal-700" />;
    if (id === 'software-technology') return <Code2 className="w-4 h-4 text-teal-700" />;
    if (id === 'digital-creative') return <Palette className="w-4 h-4 text-teal-700" />;
    return <Lightbulb className="w-4 h-4 text-teal-700" />;
  };

  return (
    <header className="fixed top-0 inset-x-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Horizontal Corporate Lockup (Extracted P Symbol + Company Typography) */}
        <Link href="/" className="shrink-0 focus:outline-none">
          <BrandLogo variant="light" />
        </Link>

        {/* Corporate Desktop Navigation */}
        <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
          <Link
            href="/"
            className={`px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
              pathname === '/' ? 'text-teal-700 bg-teal-50/80' : 'text-slate-700 hover:text-[#0a2540] hover:bg-slate-100/70'
            }`}
          >
            Home
          </Link>

          <Link
            href="/about"
            className={`px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
              pathname === '/about' ? 'text-teal-700 bg-teal-50/80' : 'text-slate-700 hover:text-[#0a2540] hover:bg-slate-100/70'
            }`}
          >
            About Us
          </Link>

          {/* Services Dropdown */}
          <div
            className="relative"
            onMouseEnter={() => setServicesOpen(true)}
            onMouseLeave={() => setServicesOpen(false)}
          >
            <button
              type="button"
              onClick={() => setServicesOpen((v) => !v)}
              aria-expanded={servicesOpen}
              className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
                pathname?.startsWith('/services')
                  ? 'text-teal-700 bg-teal-50/80'
                  : 'text-slate-700 hover:text-[#0a2540] hover:bg-slate-100/70'
              }`}
            >
              <span>Services</span>
              <ChevronDown className={`w-4 h-4 transition-transform ${servicesOpen ? 'rotate-180' : ''}`} />
            </button>

            {servicesOpen && (
              <div className="absolute left-0 top-full pt-2 w-80">
                <div className="rounded-2xl bg-white border border-slate-200 shadow-xl p-2 space-y-1">
                  <Link
                    href="/services"
                    className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-slate-50 hover:bg-teal-50 text-xs font-bold text-[#0a2540]"
                  >
                    <Layers className="w-4 h-4 text-teal-700" />
                    <span>All Services &amp; Solutions Directory</span>
                  </Link>
                  <div className="h-px bg-slate-100 my-1" />
                  {DIVISION_LINKS.map((d) => (
                    <Link
                      key={d.href}
                      href={d.href}
                      className="flex items-start gap-2.5 px-3 py-2.5 rounded-xl hover:bg-slate-50 transition-colors"
                    >
                      <div className="mt-0.5 shrink-0">{divisionIcon(d.id)}</div>
                      <div>
                        <div className="text-xs font-bold text-[#0a2540]">{d.label}</div>
                        <div className="text-[11px] text-slate-500">{d.desc}</div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Initiatives Dropdown */}
          <div
            className="relative"
            onMouseEnter={() => setInitiativesOpen(true)}
            onMouseLeave={() => setInitiativesOpen(false)}
          >
            <button
              type="button"
              onClick={() => setInitiativesOpen((v) => !v)}
              aria-expanded={initiativesOpen}
              className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
                ['/curriculum', '/courses', '/projects', '/gallery', '/activities', '/achievements', '/internships', '/playground', '/verify-certificate'].includes(
                  pathname || ''
                )
                  ? 'text-teal-700 bg-teal-50/80'
                  : 'text-slate-700 hover:text-[#0a2540] hover:bg-slate-100/70'
              }`}
            >
              <span>Initiatives</span>
              <ChevronDown className={`w-4 h-4 transition-transform ${initiativesOpen ? 'rotate-180' : ''}`} />
            </button>

            {initiativesOpen && (
              <div className="absolute left-0 top-full pt-2 w-72">
                <div className="rounded-2xl bg-white border border-slate-200 shadow-xl p-2 space-y-1">
                  {INITIATIVE_LINKS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#0a2540] transition-colors"
                      >
                        <Icon className="w-4 h-4 text-teal-700 shrink-0" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <Link
            href="/partnerships"
            className={`px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
              pathname === '/partnerships'
                ? 'text-teal-700 bg-teal-50/80'
                : 'text-slate-700 hover:text-[#0a2540] hover:bg-slate-100/70'
            }`}
          >
            Partnerships
          </Link>

          <Link
            href="/contact"
            className={`px-3 py-2 rounded-lg text-sm font-semibold transition-colors ${
              pathname === '/contact'
                ? 'text-teal-700 bg-teal-50/80'
                : 'text-slate-700 hover:text-[#0a2540] hover:bg-slate-100/70'
            }`}
          >
            Contact
          </Link>
        </nav>

        {/* Right Actions */}
        <div className="hidden lg:flex items-center gap-2.5 shrink-0">
          <a
            href={`tel:${phonePrimary.replace(/\s+/g, '')}`}
            className="hidden xl:inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0a2540] transition-colors"
          >
            <Phone className="w-3.5 h-3.5 text-teal-700" />
            <span>{phonePrimary}</span>
          </a>
          {portalHref === '/login' && (
            <Link
              href="/register?tab=signup"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[#0a2540] text-xs font-semibold transition-colors"
            >
              <span>Create Account</span>
            </Link>
          )}
          <Link
            href={portalHref}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#0a2540] hover:bg-[#113961] text-white text-xs font-semibold transition-colors"
          >
            <LogIn className="w-3.5 h-3.5 text-teal-300" />
            <span>{portalLabel}</span>
          </Link>
        </div>

        {/* Mobile Menu Button */}
        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle navigation menu"
          className="lg:hidden p-2 rounded-xl border border-slate-200 text-[#0a2540] hover:bg-slate-100"
        >
          {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white max-h-[82vh] overflow-y-auto px-4 py-4 space-y-2 shadow-lg">
          <Link
            href="/"
            className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Home
          </Link>
          <Link
            href="/about"
            className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            About Us
          </Link>

          <div>
            <button
              type="button"
              onClick={() => setMobileServicesOpen((v) => !v)}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              <span>Services</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${mobileServicesOpen ? 'rotate-180' : ''}`}
              />
            </button>
            {mobileServicesOpen && (
              <div className="pl-3 mt-1 space-y-1 border-l-2 border-teal-200 ml-3">
                <Link
                  href="/services"
                  className="block px-3 py-2 rounded-lg text-xs font-bold text-teal-700 hover:bg-teal-50"
                >
                  All 4 Divisions Overview
                </Link>
                {DIVISION_LINKS.map((d) => (
                  <Link
                    key={d.href}
                    href={d.href}
                    className="block px-3 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {d.label}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div>
            <button
              type="button"
              onClick={() => setMobileInitiativesOpen((v) => !v)}
              className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-800 hover:bg-slate-50"
            >
              <span>Initiatives</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${mobileInitiativesOpen ? 'rotate-180' : ''}`}
              />
            </button>
            {mobileInitiativesOpen && (
              <div className="pl-3 mt-1 space-y-1 border-l-2 border-slate-200 ml-3">
                {INITIATIVE_LINKS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="block px-3 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <Link
            href="/partnerships"
            className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Partnerships
          </Link>
          <Link
            href="/contact"
            className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-800 hover:bg-slate-50"
          >
            Contact
          </Link>

          <div className="pt-2 border-t border-slate-100 space-y-2">
            <a
              href={`tel:${phonePrimary.replace(/\s+/g, '')}`}
              className="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-lg border border-slate-200 text-slate-700 text-xs font-medium"
            >
              <Phone className="w-3.5 h-3.5 text-teal-700" />
              <span>Office: {phonePrimary}</span>
            </a>
            {portalHref === '/login' && (
              <Link
                href="/register?tab=signup"
                className="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-[#0a2540] text-sm font-semibold"
              >
                <span>Create Account</span>
              </Link>
            )}
            <Link
              href={portalHref}
              className="flex items-center justify-center gap-2 w-full px-4 py-2.5 rounded-lg bg-[#0a2540] text-white text-sm font-semibold"
            >
              <Compass className="w-4 h-4 text-teal-300" />
              <span>{portalLabel}</span>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
