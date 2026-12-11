'use client';

import React from 'react';
import {
  Target,
  Eye,
  Brain,
  Puzzle,
  Lightbulb,
  Binary,
  Rocket,
  Building2,
  UserCheck,
  Calendar,
  Compass,
} from 'lucide-react';
import {
  COMPANY_IDENTITY,
  DEFAULT_COMPANY_JOURNEY,
  DEFAULT_CORE_VALUES,
  DEFAULT_DIRECTORS,
} from '@/lib/company/identity';
import { CompanyMilestone, DirectorProfile } from '@/lib/db/types';

interface AboutSectionProps {
  settings?: {
    legalName?: string;
    brandName?: string;
    tagline?: string;
    cin?: string;
    incorporationDate?: string;
    companyType?: string;
    registeredOffice?: string;
    email?: string;
    phonePrimary?: string;
    aboutOverview?: string;
    missionStatement?: string;
    visionStatement?: string;
    coreValues?: string[];
    directors?: DirectorProfile[];
    companyJourney?: CompanyMilestone[];
  };
}

export default function AboutSection({ settings }: AboutSectionProps) {
  const brandName = settings?.brandName || COMPANY_IDENTITY.brandName;
  const legalName = settings?.legalName || COMPANY_IDENTITY.legalName;
  const aboutText =
    settings?.aboutOverview ||
    `${brandName} (${legalName}) is an Artificial Intelligence and technology education initiative designed to introduce students to Artificial Intelligence in a simple, practical, engaging, and understandable way.`;

  const missionText =
    settings?.missionStatement ||
    'To make Artificial Intelligence education accessible, engaging, practical, and understandable for students.';

  const visionText =
    settings?.visionStatement ||
    'To prepare students for a technology-driven future by developing curiosity, creativity, practical understanding, and problem-solving skills.';

  const directors =
    Array.isArray(settings?.directors) && settings.directors.length > 0
      ? settings.directors
      : DEFAULT_DIRECTORS;

  const journey =
    Array.isArray(settings?.companyJourney) && settings.companyJourney.length > 0
      ? settings.companyJourney
      : DEFAULT_COMPANY_JOURNEY;

  const coreValues =
    Array.isArray(settings?.coreValues) && settings.coreValues.length > 0
      ? settings.coreValues
      : DEFAULT_CORE_VALUES;

  const focusAreas = [
    {
      title: 'AI Awareness',
      description:
        'Understanding how modern digital systems interpret information, recognize patterns, and assist everyday work.',
      icon: Brain,
      color: 'text-teal-600 bg-teal-50 border-teal-100',
    },
    {
      title: 'Problem-Solving Skills',
      description:
        'Cultivating systematic thinking, structured reasoning, and analytical logic to solve practical challenges.',
      icon: Puzzle,
      color: 'text-indigo-600 bg-indigo-50 border-indigo-100',
    },
    {
      title: 'Creativity',
      description:
        'Encouraging students to explore ideas thoughtfully using structured prompts and guided projects.',
      icon: Lightbulb,
      color: 'text-amber-600 bg-amber-50 border-amber-100',
    },
    {
      title: 'Technology Understanding',
      description:
        'Building foundational clarity on algorithms, neural networks, data training, and responsible technology use.',
      icon: Binary,
      color: 'text-sky-600 bg-sky-50 border-sky-100',
    },
    {
      title: 'Future-Ready Skills',
      description:
        'Preparing students for higher studies and evolving careers with practical digital and analytical literacy.',
      icon: Rocket,
      color: 'text-brand-purple bg-purple-50 border-purple-100',
    },
  ];

  return (
    <section id="about" className="py-16 lg:py-24 bg-white border-b border-slate-100 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto">
          <span className="text-xs sm:text-sm font-bold tracking-wider text-teal-700 uppercase bg-teal-50 px-3.5 py-1 rounded-full border border-teal-100 select-none">
            About {brandName}
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 mt-4 tracking-tight">
            {legalName}
          </h2>
          <p className="text-xs sm:text-sm font-bold text-teal-700 tracking-wide mt-2">
            {settings?.tagline || COMPANY_IDENTITY.tagline}
          </p>
          <p className="text-base sm:text-lg text-slate-600 mt-4 leading-relaxed">
            {aboutText}
          </p>
        </div>

        {/* Official Corporate Details Card */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-2xs">
          <div className="flex items-center space-x-2.5 mb-5">
            <Building2 className="w-5 h-5 text-teal-700" />
            <h3 className="text-lg font-bold text-slate-900">Official Company Information</h3>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 text-sm">
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                Registered Legal Name
              </span>
              <p className="font-bold text-slate-900 mt-1">{legalName}</p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                Corporate Identification Number (CIN)
              </span>
              <p className="font-mono font-bold text-slate-900 mt-1">
                {settings?.cin || COMPANY_IDENTITY.cin}
              </p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                Incorporation &amp; Structure
              </span>
              <p className="font-semibold text-slate-900 mt-1">
                {settings?.incorporationDate || COMPANY_IDENTITY.incorporationDate} •{' '}
                {settings?.companyType || COMPANY_IDENTITY.companyType}
              </p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 sm:col-span-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                Registered Office Address
              </span>
              <p className="font-medium text-slate-800 mt-1">
                {settings?.registeredOffice || COMPANY_IDENTITY.registeredOffice}
              </p>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                Official Contact Details
              </span>
              <p className="font-semibold text-teal-700 mt-1">
                <a
                  href={`tel:${(settings?.phonePrimary || COMPANY_IDENTITY.officialPhone).replace(/\s+/g, '')}`}
                  className="hover:underline"
                >
                  {settings?.phonePrimary || COMPANY_IDENTITY.officialPhone}
                </a>
              </p>
              <p className="text-xs text-slate-600 mt-0.5 break-all">
                <a
                  href={`mailto:${settings?.email || COMPANY_IDENTITY.officialEmail}`}
                  className="hover:underline"
                >
                  {settings?.email || COMPANY_IDENTITY.officialEmail}
                </a>
              </p>
            </div>
          </div>
        </div>

        {/* Mission, Vision, and Core Values */}
        <div className="space-y-8">
          <div className="grid md:grid-cols-2 gap-8">
            <div className="relative overflow-hidden p-8 sm:p-10 rounded-2xl bg-gradient-to-br from-slate-50 via-white to-teal-50/40 border border-slate-200/80 shadow-card">
              <div className="flex items-center space-x-4 mb-5">
                <div className="w-12 h-12 rounded-xl bg-teal-600 flex items-center justify-center text-white shadow-md">
                  <Target className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs font-semibold text-teal-700 uppercase tracking-wider">Our Purpose</span>
                  <h3 className="text-2xl font-bold text-slate-900">Our Mission</h3>
                </div>
              </div>
              <p className="text-base sm:text-lg text-slate-700 leading-relaxed font-normal">
                {missionText}
              </p>
            </div>

            <div className="relative overflow-hidden p-8 sm:p-10 rounded-2xl bg-gradient-to-br from-slate-50 via-white to-indigo-50/40 border border-slate-200/80 shadow-card">
              <div className="flex items-center space-x-4 mb-5">
                <div className="w-12 h-12 rounded-xl bg-brand-navy flex items-center justify-center text-white shadow-md">
                  <Eye className="w-6 h-6" />
                </div>
                <div>
                  <span className="text-xs font-semibold text-indigo-700 uppercase tracking-wider">Our Direction</span>
                  <h3 className="text-2xl font-bold text-slate-900">Our Vision</h3>
                </div>
              </div>
              <p className="text-base sm:text-lg text-slate-700 leading-relaxed font-normal">
                {visionText}
              </p>
            </div>
          </div>

          <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center space-x-2 text-slate-800 font-bold text-sm">
              <Compass className="w-4 h-4 text-teal-700" />
              <span>Our Values</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {coreValues.map((val) => (
                <span
                  key={val}
                  className="px-3.5 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-700"
                >
                  {val}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Founders & Directors */}
        <div>
          <div className="text-center mb-8">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
              Leadership
            </span>
            <h3 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
              Founders &amp; Directors
            </h3>
          </div>

          <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {directors.map((director) => (
              <div
                key={director.id}
                className="bg-white rounded-2xl p-6 border border-slate-200 shadow-subtle flex items-start space-x-4"
              >
                {director.photoUrl ? (
                  <img
                    src={director.photoUrl}
                    alt={director.name}
                    className="w-16 h-16 rounded-2xl object-cover border border-slate-200 shrink-0"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-slate-100 text-brand-navy border border-slate-200 flex items-center justify-center shrink-0">
                    <UserCheck className="w-7 h-7 text-teal-700" />
                  </div>
                )}
                <div className="space-y-1 min-w-0">
                  <h4 className="text-base font-bold text-slate-900">{director.name}</h4>
                  <p className="text-xs font-semibold text-teal-700">{director.role}</p>
                  {director.bio && (
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed pt-1">
                      {director.bio}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Company Journey Timeline */}
        <div>
          <div className="text-center mb-8">
            <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
              Milestones
            </span>
            <h3 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
              Our Company Journey
            </h3>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            {journey.map((step) => (
              <div
                key={step.id}
                className="bg-slate-50 rounded-2xl p-6 border border-slate-200 space-y-2.5"
              >
                <div className="inline-flex items-center space-x-1.5 px-3 py-1 rounded-full bg-white border border-slate-200 text-xs font-bold text-teal-700">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{step.date}</span>
                </div>
                <h4 className="text-base font-bold text-slate-900">{step.title}</h4>
                {step.description && (
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {step.description}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* 5 Core Pillars */}
        <div>
          <div className="text-center mb-10">
            <h3 className="text-xl sm:text-2xl font-bold text-slate-900">
              Five Pillars of the {brandName} Learning Experience
            </h3>
            <p className="text-sm text-slate-500 mt-2">
              Designed for school students to build lasting foundational competencies
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-5">
            {focusAreas.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="p-6 rounded-2xl bg-white border border-slate-200/90 shadow-subtle hover:shadow-card transition-all duration-200 flex flex-col justify-between"
                >
                  <div>
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center border mb-4 ${item.color}`}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <h4 className="text-lg font-bold text-slate-900 mb-2">{item.title}</h4>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
