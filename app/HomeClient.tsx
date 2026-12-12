'use client';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  Calendar,
  Code2,
  Compass,
  Cpu,
  ExternalLink,
  FolderKanban,
  Handshake,
  HeartHandshake,
  Lightbulb,
  Palette,
  ShieldCheck,
  Target,
  User,
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import ContactSection from '@/components/ContactSection';
import {
  ActivityItem,
  CorporateDivisionItem,
  GalleryItem,
  StudentProjectShowcase,
  WebsiteSettings,
} from '@/lib/db/types';
import {
  COMPANY_IDENTITY,
  DEFAULT_COMPANY_JOURNEY,
  DEFAULT_CORE_VALUES_DETAILED,
  DEFAULT_DIRECTORS,
  INNOVATION_TEXT,
  MISSION_TEXT,
  VISION_TEXT,
  WHO_WE_ARE_TEXT,
} from '@/lib/company/identity';

interface HomeClientProps {
  settings: WebsiteSettings;
  divisions: CorporateDivisionItem[];
  publishedProjects: StudentProjectShowcase[];
  publishedActivities: ActivityItem[];
  publishedGallery: GalleryItem[];
}

const DIVISION_ICONS: Record<string, React.ReactNode> = {
  'education-training': <BookOpen className="w-5 h-5 text-teal-700" />,
  'software-technology': <Code2 className="w-5 h-5 text-teal-700" />,
  'digital-creative': <Palette className="w-5 h-5 text-teal-700" />,
  'research-innovation': <Lightbulb className="w-5 h-5 text-teal-700" />,
};

export default function HomeClient({
  settings,
  divisions,
  publishedProjects,
  publishedActivities,
  publishedGallery,
}: HomeClientProps) {
  const brandName = settings.brandName || COMPANY_IDENTITY.brandName;
  const legalName = settings.legalName || COMPANY_IDENTITY.legalName;
  const tagline = settings.tagline || COMPANY_IDENTITY.tagline;
  const heroHeading = settings.heroHeading || COMPANY_IDENTITY.heroHeading;
  const heroDescription = settings.heroDescription || COMPANY_IDENTITY.heroDescription;

  const whoWeAre = settings.whoWeAre || WHO_WE_ARE_TEXT;
  const mission = settings.missionStatement || MISSION_TEXT;
  const vision = settings.visionStatement || VISION_TEXT;
  const innovation = settings.innovationPhilosophy || INNOVATION_TEXT;

  const coreValues =
    Array.isArray(settings.coreValuesDetailed) && settings.coreValuesDetailed.length > 0
      ? settings.coreValuesDetailed
      : DEFAULT_CORE_VALUES_DETAILED;

  const directors =
    Array.isArray(settings.directors) && settings.directors.length > 0
      ? settings.directors
      : DEFAULT_DIRECTORS;

  const journey =
    Array.isArray(settings.companyJourney) && settings.companyJourney.length > 0
      ? settings.companyJourney
      : DEFAULT_COMPANY_JOURNEY;

  const hasGenuineHighlights =
    publishedProjects.length > 0 || publishedActivities.length > 0 || publishedGallery.length > 0;

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      {/* 1. Corporate Navigation */}
      <Navbar />

      <main className="flex-1 pt-16">
        {/* 2. Redesigned Corporate Hero (Restrained Editorial Hierarchy, No White Box Card, No Heavy Gradients) */}
        <section className="bg-[#0a2540] text-white border-b border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
              <div className="lg:col-span-7 space-y-6">
                <p className="text-xs font-medium tracking-[0.2em] uppercase text-teal-300">
                  {tagline}
                </p>

                <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold tracking-tight leading-[1.16] text-white">
                  {heroHeading}
                </h1>

                <p className="text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed font-normal">
                  {heroDescription}
                </p>

                <div className="flex flex-wrap items-center gap-3.5 pt-2">
                  <Link
                    href="/services"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-sm font-medium transition-colors"
                  >
                    <span>Explore Our Services</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                  <a
                    href="#contact"
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-transparent hover:bg-white/10 text-white text-sm font-medium border border-white/25 transition-colors"
                  >
                    <span>Connect With Us</span>
                  </a>
                </div>
              </div>

              <div className="lg:col-span-5">
                <div className="rounded-2xl border border-white/12 bg-white/[0.04] p-6 sm:p-7 space-y-4">
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <span className="text-xs font-medium tracking-wider uppercase text-teal-300">
                      Business Divisions
                    </span>
                    <Link
                      href="/services"
                      className="text-xs text-slate-300 hover:text-white transition-colors"
                    >
                      All Services →
                    </Link>
                  </div>

                  <div className="divide-y divide-white/10">
                    {divisions.map((div) => (
                      <Link
                        key={div.id}
                        href={`/services/${div.slug}`}
                        className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1 group"
                      >
                        <div>
                          <div className="text-sm font-medium text-white group-hover:text-teal-300 transition-colors">
                            {div.name}
                          </div>
                          <div className="text-xs text-slate-400 line-clamp-1 mt-0.5">
                            {div.shortLabel}
                          </div>
                        </div>
                        <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-teal-300 shrink-0 transition-colors" />
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Who We Are */}
        <section className="py-16 sm:py-20 bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-8 space-y-4">
              <div className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-teal-700">
                <Building2 className="w-4 h-4" />
                <span>Who We Are</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0a2540]">
                Connecting Learning, Technology, Creativity &amp; Innovation
              </h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed whitespace-pre-line max-w-3xl">
                {whoWeAre}
              </p>
              <div className="pt-2">
                <Link
                  href="/about"
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-[#0a2540] transition-colors"
                >
                  <span>About {brandName}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-4 rounded-2xl bg-slate-50 border border-slate-200 p-6 space-y-3">
              <div className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Registered Corporate Details
              </div>
              <div className="text-sm font-semibold text-[#0a2540]">{legalName}</div>
              <div className="text-xs font-mono text-teal-800">
                CIN: {settings.cin || COMPANY_IDENTITY.cin}
              </div>
              <div className="text-xs text-slate-600">
                Incorporated: {settings.incorporationDate || COMPANY_IDENTITY.incorporationDate}
              </div>
              <div className="text-xs text-slate-600 leading-relaxed pt-2 border-t border-slate-200">
                {settings.registeredOffice || COMPANY_IDENTITY.registeredOffice}
              </div>
            </div>
          </div>
        </section>

        {/* 4. Our Services & Solutions — Four Divisions */}
        <section className="py-16 sm:py-20 bg-slate-50 border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-widest text-teal-700">
                  Our Services &amp; Solutions
                </p>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0a2540] mt-1">
                  Four Core Business Divisions
                </h2>
                <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
                  Explore our four divisions to review individual service scope, focus areas, and
                  submit structured enquiries.
                </p>
              </div>
              <Link
                href="/services"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0a2540] hover:bg-[#113961] text-white text-xs font-medium shrink-0 transition-colors"
              >
                <span>View All Services</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {divisions.map((div) => (
                <Link
                  key={div.id}
                  href={`/services/${div.slug}`}
                  className="group rounded-2xl bg-white border border-slate-200 p-6 sm:p-7 hover:border-teal-500/60 transition-colors flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-100 flex items-center justify-center">
                        {DIVISION_ICONS[div.id] || <BookOpen className="w-5 h-5 text-teal-700" />}
                      </div>
                      <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                        {div.shortLabel}
                      </span>
                    </div>
                    <h3 className="text-lg font-semibold text-[#0a2540] group-hover:text-teal-700 transition-colors">
                      {div.name}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">{div.introduction}</p>
                  </div>
                  <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-medium text-teal-700">
                    <span>Explore Division</span>
                    <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Mission & Vision */}
        <section className="py-16 sm:py-20 bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-7 sm:p-8 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-teal-700">
                <Target className="w-5 h-5" />
              </div>
              <h2 className="text-xl font-semibold text-[#0a2540]">Our Mission</h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{mission}</p>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-7 sm:p-8 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#0a2540]">
                <Compass className="w-5 h-5" />
              </div>
              <h2 className="text-xl font-semibold text-[#0a2540]">Our Vision</h2>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">{vision}</p>
            </div>
          </div>
        </section>

        {/* 6. Our Core Values */}
        <section className="py-16 sm:py-20 bg-slate-50 border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-teal-700">
                <HeartHandshake className="w-4 h-4" />
                <span>Our Core Values</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0a2540] mt-1">
                Guided by Purpose and Responsibility
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {coreValues.map((val) => (
                <div
                  key={val.id}
                  className="rounded-xl bg-white border border-slate-200 p-5 space-y-1.5"
                >
                  <div className="flex items-center gap-2 font-semibold text-sm text-[#0a2540]">
                    <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
                    <span>{val.title}</span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{val.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 7. Learn • Explore • Create Approach */}
        <section className="py-16 sm:py-20 bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-widest text-teal-700">
                Our Approach
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0a2540] mt-1">
                {tagline}
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-6 space-y-2">
                <span className="text-xs font-semibold tracking-widest text-teal-700 uppercase">
                  LEARN
                </span>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Build knowledge through understanding, structured education and continuous
                  development.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-6 space-y-2">
                <span className="text-xs font-semibold tracking-widest text-teal-700 uppercase">
                  EXPLORE
                </span>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Discover possibilities through curiosity, creativity, experimentation and emerging
                  technologies.
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-6 space-y-2">
                <span className="text-xs font-semibold tracking-widest text-teal-700 uppercase">
                  CREATE
                </span>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Transform knowledge and ideas into practical applications, innovative solutions
                  and meaningful outcomes.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 8. Innovation & Technology */}
        <section className="py-14 sm:py-16 bg-[#0a2540] text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-3">
              <div className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-teal-300">
                <Cpu className="w-4 h-4" />
                <span>Innovation &amp; Technology</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                Practical &amp; Responsible Technology Application
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">{innovation}</p>
            </div>
            <div className="lg:col-span-4 flex lg:justify-end">
              <Link
                href="/services/research-innovation"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-sm font-medium transition-colors"
              >
                <span>Research &amp; Innovation</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </section>

        {/* 9. Our Initiatives */}
        <section className="py-16 sm:py-20 bg-slate-50 border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div>
              <p className="text-xs font-medium uppercase tracking-widest text-teal-700">
                Our Initiatives
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0a2540] mt-1">
                Educational Programs &amp; Platforms
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="rounded-xl bg-white border border-slate-200 p-6 flex flex-col justify-between space-y-4">
                <div>
                  <h3 className="text-base font-semibold text-[#0a2540]">
                    Pragathi AI Foundation Program
                  </h3>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                    An educational initiative introduced to help school students understand
                    Artificial Intelligence through structured learning, practical examples,
                    classroom activities and guided exploration.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-100">
                  <Link
                    href="/curriculum"
                    className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-[#0a2540]"
                  >
                    Explore Program <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    href="/register"
                    className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-[#0a2540]"
                  >
                    Admissions
                  </Link>
                </div>
              </div>

              <div className="rounded-xl bg-white border border-slate-200 p-6 flex flex-col justify-between space-y-4">
                <div>
                  <h3 className="text-base font-semibold text-[#0a2540]">
                    Pragathi Digital Learning Platform
                  </h3>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                    A technology-supported learning environment developed to connect learners,
                    instructors, administrators and parents across educational resources,
                    assessments, attendance and academic communication.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-100">
                  <Link
                    href="/login"
                    className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-[#0a2540]"
                  >
                    Portal Login <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    href="/verify-certificate"
                    className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-[#0a2540]"
                  >
                    Verify Certificate
                  </Link>
                </div>
              </div>

              <div className="rounded-xl bg-white border border-slate-200 p-6 flex flex-col justify-between space-y-4">
                <div>
                  <h3 className="text-base font-semibold text-[#0a2540]">
                    Student Projects &amp; Practical Innovation
                  </h3>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                    An initiative encouraging learners to transform theoretical knowledge into
                    practical projects through experimentation, creativity and problem-solving.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-100">
                  <Link
                    href="/projects"
                    className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-[#0a2540]"
                  >
                    Student Projects <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    href="/playground"
                    className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-[#0a2540]"
                  >
                    AI Playground
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 10. Genuine Achievements & Activities (Hidden completely when empty) */}
        {hasGenuineHighlights && (
          <section className="py-16 sm:py-20 bg-white border-b border-slate-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs font-medium uppercase tracking-widest text-teal-700">
                    Our Achievements &amp; Activities
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0a2540] mt-1">
                    Turning Ideas into Meaningful Progress
                  </h2>
                  <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
                    Our journey reflects a commitment to practical education, technological
                    development, creativity and continuous improvement.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 text-xs font-medium">
                  {publishedActivities.length > 0 && (
                    <Link href="/activities" className="text-teal-700 hover:underline">
                      Activities →
                    </Link>
                  )}
                  {publishedGallery.length > 0 && (
                    <Link href="/gallery" className="text-teal-700 hover:underline">
                      Gallery →
                    </Link>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {publishedProjects.slice(0, 3).map((proj) => (
                  <div
                    key={proj.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-2"
                  >
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-teal-700">
                      <FolderKanban className="w-3.5 h-3.5" />
                      <span>{proj.category}</span>
                    </div>
                    <h3 className="text-base font-semibold text-[#0a2540]">{proj.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{proj.summary}</p>
                  </div>
                ))}

                {publishedActivities.slice(0, 3).map((act) => (
                  <div
                    key={act.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-2"
                  >
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#0a2540]">
                      <Award className="w-3.5 h-3.5 text-teal-700" />
                      <span>{act.category}</span>
                    </div>
                    <h3 className="text-base font-semibold text-[#0a2540]">{act.title}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{act.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 11. Founders & Leadership */}
        <section className="py-16 sm:py-20 bg-slate-50 border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="max-w-3xl">
              <p className="text-xs font-medium uppercase tracking-widest text-teal-700">
                Founders &amp; Leadership
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0a2540] mt-1">
                The People Behind Pragathi Learnspaces
              </h2>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Pragathi Learnspaces was founded with a shared commitment to education, technology,
                creativity and innovation. Our leadership focuses on building meaningful
                initiatives, developing practical solutions and creating sustainable opportunities
                for growth.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {directors.map((director) => (
                <div
                  key={director.id}
                  className="rounded-xl bg-white border border-slate-200 p-6 flex items-start gap-4"
                >
                  <div className="w-14 h-14 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden">
                    {director.photoUrl ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        src={director.photoUrl}
                        alt={director.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <User className="w-6 h-6 text-slate-500" />
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-base font-semibold text-[#0a2540]">{director.name}</h3>
                    <div className="text-xs font-medium text-teal-700">{director.role}</div>
                    {director.bio && (
                      <p className="text-xs text-slate-600 leading-relaxed pt-1">{director.bio}</p>
                    )}
                    {director.message && (
                      <p className="text-xs italic text-slate-600 border-l-2 border-teal-500 pl-3 mt-1.5">
                        &ldquo;{director.message}&rdquo;
                      </p>
                    )}
                    {director.linkedinUrl && (
                      <a
                        href={director.linkedinUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline pt-1"
                      >
                        <span>Profile</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 12. Company Journey */}
        <section className="py-16 sm:py-20 bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div>
              <p className="text-xs font-medium uppercase tracking-widest text-teal-700">
                Milestones
              </p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0a2540] mt-1">
                Our Company Journey
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {journey.map((step) => (
                <div
                  key={step.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-5 space-y-2"
                >
                  <div className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-800">
                    <Calendar className="w-3.5 h-3.5 text-teal-700" />
                    <span>{step.date}</span>
                  </div>
                  <h3 className="text-sm font-semibold text-[#0a2540]">{step.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{step.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 13. Partnerships & Collaboration */}
        <section className="py-16 sm:py-20 bg-slate-50 border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-2xl bg-[#0a2540] text-white p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-3 max-w-3xl">
                <div className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-teal-300">
                  <Handshake className="w-4 h-4" />
                  <span>Partnerships &amp; Collaboration</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                  Growing Through Collaboration
                </h2>
                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  We believe meaningful collaboration creates opportunities for shared learning,
                  technological development and innovation. Pragathi Learnspaces welcomes
                  discussions with schools, colleges, educational institutions, businesses,
                  organisations, educators and technology communities interested in exploring
                  mutually beneficial opportunities.
                </p>
              </div>
              <div className="shrink-0">
                <Link
                  href="/partnerships"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-teal-600 hover:bg-teal-500 text-white text-sm font-medium transition-colors"
                >
                  <span>Connect for Collaboration</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* 14. Business Enquiry Section */}
        <div className="bg-white">
          <ContactSection settings={settings} />
        </div>
      </main>

      {/* 15. Corporate Footer */}
      <Footer settings={settings} />
    </div>
  );
}
