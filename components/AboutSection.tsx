'use client';

import React from 'react';
import { Building2, Compass, HeartHandshake, Lightbulb, ShieldCheck, Target, User } from 'lucide-react';
import { WebsiteSettings } from '@/lib/db/types';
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

interface AboutSectionProps {
  settings?: Partial<WebsiteSettings>;
}

export default function AboutSection({ settings }: AboutSectionProps) {
  const legalName = settings?.legalName || COMPANY_IDENTITY.legalName;
  const cin = settings?.cin || COMPANY_IDENTITY.cin;
  const incorporationDate = settings?.incorporationDate || COMPANY_IDENTITY.incorporationDate;
  const registeredOffice = settings?.registeredOffice || COMPANY_IDENTITY.registeredOffice;
  const whoWeAre = settings?.whoWeAre || WHO_WE_ARE_TEXT;
  const mission = settings?.missionStatement || MISSION_TEXT;
  const vision = settings?.visionStatement || VISION_TEXT;
  const innovation = settings?.innovationPhilosophy || INNOVATION_TEXT;

  const coreValues =
    Array.isArray(settings?.coreValuesDetailed) && settings.coreValuesDetailed.length > 0
      ? settings.coreValuesDetailed
      : DEFAULT_CORE_VALUES_DETAILED;

  const directors =
    Array.isArray(settings?.directors) && settings.directors.length > 0
      ? settings.directors
      : DEFAULT_DIRECTORS;

  const journey =
    Array.isArray(settings?.companyJourney) && settings.companyJourney.length > 0
      ? settings.companyJourney
      : DEFAULT_COMPANY_JOURNEY;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      {/* Who We Are & Official Corporate Profile */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-teal-700">
            <Building2 className="w-4 h-4" />
            <span>Who We Are</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#0a2540]">
            {legalName}
          </h2>
          <p className="text-sm sm:text-base text-slate-700 leading-relaxed whitespace-pre-line">
            {whoWeAre}
          </p>
        </div>

        <div className="rounded-3xl bg-[#0a2540] text-white p-6 sm:p-7 shadow-sm space-y-4">
          <div className="text-xs font-bold uppercase tracking-wider text-teal-300">
            Corporate Registry
          </div>
          <dl className="space-y-3 text-xs sm:text-sm">
            <div>
              <dt className="text-slate-400">Legal Name</dt>
              <dd className="font-bold text-white mt-0.5">{legalName}</dd>
            </div>
            <div>
              <dt className="text-slate-400">CIN</dt>
              <dd className="font-mono text-teal-300 mt-0.5">{cin}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Incorporation Date</dt>
              <dd className="font-semibold text-white mt-0.5">{incorporationDate}</dd>
            </div>
            <div>
              <dt className="text-slate-400">Company Type</dt>
              <dd className="font-semibold text-white mt-0.5">
                {settings?.companyType || COMPANY_IDENTITY.companyType}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Registered Office</dt>
              <dd className="text-slate-200 mt-0.5 leading-relaxed">{registeredOffice}</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* Mission & Vision */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 shadow-sm space-y-3">
          <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-teal-700">
            <Target className="w-5 h-5" />
          </div>
          <h3 className="text-xl font-bold text-[#0a2540]">Our Mission</h3>
          <p className="text-sm sm:text-base text-slate-700 leading-relaxed">{mission}</p>
        </div>

        <div className="rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 shadow-sm space-y-3">
          <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-[#0a2540]">
            <Compass className="w-5 h-5" />
          </div>
          <h3 className="text-xl font-bold text-[#0a2540]">Our Vision</h3>
          <p className="text-sm sm:text-base text-slate-700 leading-relaxed">{vision}</p>
        </div>
      </section>

      {/* Learn • Explore • Create Approach & Innovation Philosophy */}
      <section className="rounded-3xl bg-white border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
              Our Approach &amp; Philosophy
            </span>
            <h3 className="text-2xl font-extrabold text-[#0a2540] mt-1">
              Learn • Explore • Create
            </h3>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5">
            <div className="text-xs font-extrabold tracking-widest text-teal-700 uppercase">
              Learn
            </div>
            <p className="text-sm text-slate-700 mt-2 leading-relaxed">
              Build knowledge through understanding, structured education and continuous development.
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5">
            <div className="text-xs font-extrabold tracking-widest text-teal-700 uppercase">
              Explore
            </div>
            <p className="text-sm text-slate-700 mt-2 leading-relaxed">
              Discover possibilities through curiosity, creativity, experimentation and emerging technologies.
            </p>
          </div>
          <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5">
            <div className="text-xs font-extrabold tracking-widest text-teal-700 uppercase">
              Create
            </div>
            <p className="text-sm text-slate-700 mt-2 leading-relaxed">
              Transform knowledge and ideas into practical applications, innovative solutions and meaningful outcomes.
            </p>
          </div>
        </div>
        <div className="rounded-2xl bg-teal-50/70 border border-teal-200 p-5 flex items-start gap-3">
          <Lightbulb className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
          <div>
            <h4 className="text-sm font-bold text-[#0a2540]">Innovation &amp; Technology</h4>
            <p className="text-sm text-slate-700 mt-1 leading-relaxed">{innovation}</p>
          </div>
        </div>
      </section>

      {/* Core Values */}
      <section className="space-y-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-teal-700">
            <HeartHandshake className="w-4 h-4" />
            <span>Principles We Uphold</span>
          </div>
          <h3 className="text-2xl font-semibold tracking-tight text-[#0a2540] mt-1">Our Core Values</h3>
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
      </section>

      {/* Founders & Leadership */}
      <section className="space-y-5">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
            Founders &amp; Leadership
          </span>
          <h3 className="text-2xl font-semibold tracking-tight text-[#0a2540] mt-1">
            The People Behind Pragathi Learnspaces
          </h3>
          <p className="text-sm text-slate-600 mt-1.5 max-w-3xl">
            Pragathi Learnspaces was founded with a shared commitment to education, technology,
            creativity and innovation. Our leadership focuses on building meaningful initiatives,
            developing practical solutions and creating sustainable opportunities for growth.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {directors.map((director) => (
            <div
              key={director.id}
              className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm flex items-start gap-4"
            >
              <div className="w-16 h-16 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden">
                {director.photoUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={director.photoUrl}
                    alt={director.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-7 h-7 text-slate-500" />
                )}
              </div>
              <div className="space-y-1.5">
                <h4 className="text-base font-extrabold text-[#0a2540]">{director.name}</h4>
                <div className="text-xs font-semibold text-teal-700">{director.role}</div>
                {director.bio && (
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed pt-1">
                    {director.bio}
                  </p>
                )}
                {director.message && (
                  <blockquote className="text-xs italic text-slate-600 border-l-2 border-teal-400 pl-3 mt-2">
                    &ldquo;{director.message}&rdquo;
                  </blockquote>
                )}
                {director.linkedinUrl && (
                  <a
                    href={director.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block text-xs font-semibold text-teal-700 hover:underline pt-1"
                  >
                    Professional Profile →
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Company Journey */}
      <section className="space-y-5">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-teal-700">
            Milestones
          </span>
          <h3 className="text-2xl font-semibold tracking-tight text-[#0a2540] mt-1">Our Company Journey</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {journey.map((step) => (
            <div
              key={step.id}
              className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-2"
            >
              <div className="inline-block rounded-full bg-teal-50 border border-teal-200 px-3 py-0.5 text-[11px] font-bold text-teal-800">
                {step.date}
              </div>
              <h4 className="text-sm font-bold text-[#0a2540]">{step.title}</h4>
              <p className="text-xs text-slate-600 leading-relaxed">{step.description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
