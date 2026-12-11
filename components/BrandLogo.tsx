'use client';

import React from 'react';
import { COMPANY_IDENTITY } from '@/lib/company/identity';

interface BrandLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md';
  showTagline?: boolean;
  className?: string;
}

export default function BrandLogo({
  variant = 'light',
  size = 'md',
  showTagline = false,
  className = '',
}: BrandLogoProps) {
  const isDark = variant === 'dark';
  const symbolSrc = isDark ? COMPANY_IDENTITY.symbolDarkUrl : COMPANY_IDENTITY.symbolUrl;
  const imgSizeClass = size === 'sm' ? 'w-8 h-8' : 'w-9 h-9 sm:w-10 sm:h-10';

  return (
    <div className={`inline-flex items-center gap-2.5 sm:gap-3 select-none ${className}`}>
      {/* Exact Extracted Original P Symbol (Transparent, Unframed) */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={symbolSrc}
        alt="Pragathi Learnspaces Symbol"
        className={`${imgSizeClass} object-contain shrink-0`}
      />

      <div
        className={`h-7 w-px shrink-0 hidden xs:block ${
          isDark ? 'bg-slate-700' : 'bg-slate-200'
        }`}
        aria-hidden="true"
      />

      <div className="flex flex-col leading-none">
        <span
          className={`font-semibold tracking-[0.04em] whitespace-nowrap ${
            size === 'sm' ? 'text-xs sm:text-[13px]' : 'text-[13px] sm:text-[15px]'
          } ${isDark ? 'text-white' : 'text-[#0a2540]'}`}
        >
          PRAGATHI LEARNSPACES
        </span>
        <span
          className={`font-medium tracking-[0.18em] uppercase mt-1 whitespace-nowrap ${
            size === 'sm' ? 'text-[8px] sm:text-[9px]' : 'text-[9px] sm:text-[10px]'
          } ${isDark ? 'text-teal-300' : 'text-teal-700'}`}
        >
          PRIVATE LIMITED
        </span>
        {showTagline && (
          <span
            className={`text-[9px] tracking-[0.12em] uppercase mt-1 ${
              isDark ? 'text-slate-400' : 'text-slate-500'
            }`}
          >
            {COMPANY_IDENTITY.tagline}
          </span>
        )}
      </div>
    </div>
  );
}
