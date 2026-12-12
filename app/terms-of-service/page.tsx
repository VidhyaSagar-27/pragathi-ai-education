import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import LegalDocumentLayout, { LegalSectionItem } from '@/components/LegalDocumentLayout';
import { getDb, getFallbackPublicData } from '@/lib/db';
import { DatabaseSchema } from '@/lib/db/types';
import { resolveCompanySettings } from '@/lib/company/identity';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Terms of Service | Pragathi Learnspaces',
  description:
    'Official Terms of Service for PRAGATHI LEARNSPACES PRIVATE LIMITED governing access to website, educational programs, digital platforms, software, and professional services.',
  alternates: { canonical: 'https://pragathi-learnspaces.vercel.app/terms-of-service' },
};

const TERMS_DATE = '12 December 2026';

export default async function TermsOfServicePage() {
  let dbData: Partial<DatabaseSchema> = getFallbackPublicData();
  try {
    dbData = await getDb();
  } catch {
    // Graceful fallback to official defaults
  }
  const settings = resolveCompanySettings(dbData.settings);

  const sections: LegalSectionItem[] = [
    {
      id: 'section-1',
      number: '1',
      title: 'Introduction and Acceptance',
      content: (
        <>
          <p>
            These Terms of Service govern access to the website, educational programs, digital
            platforms and related services operated by PRAGATHI LEARNSPACES PRIVATE LIMITED.
          </p>
          <p>
            By accessing or using our services, users agree to these Terms to the extent
            applicable.
          </p>
          <p>
            Users who are minors must participate with appropriate parent or guardian authorization
            where required by law.
          </p>
        </>
      ),
    },
    {
      id: 'section-2',
      number: '2',
      title: 'Scope of Services',
      content: (
        <>
          <p>Pragathi Learnspaces operates across the following business divisions:</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Education &amp; Training</li>
            <li>Software &amp; Technology</li>
            <li>Digital &amp; Creative Services</li>
            <li>Research &amp; Innovation</li>
          </ul>
          <p>
            Services are subject to availability, eligibility, individual program requirements and
            applicable agreements.
          </p>
          <p>Listing a service on the website does not guarantee its immediate availability.</p>
        </>
      ),
    },
    {
      id: 'section-3',
      number: '3',
      title: 'User Accounts',
      content: (
        <>
          <p>Users are responsible for:</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Providing accurate registration information.</li>
            <li>Maintaining the confidentiality of their account credentials.</li>
            <li>Using only accounts they are authorized to access.</li>
            <li>Informing the company of suspected unauthorized account activity.</li>
            <li>Complying with applicable platform rules.</li>
          </ul>
          <p>
            Accounts may be restricted or suspended for security reasons, misuse or violations of
            these Terms, subject to applicable law.
          </p>
        </>
      ),
    },
    {
      id: 'section-4',
      number: '4',
      title: 'Educational Programs',
      content: (
        <>
          <p>
            Educational programs may include classroom sessions, online learning, study materials,
            assessments, workshops, projects and mentoring.
          </p>
          <p>
            Program schedules, curriculum, eligibility requirements and assessment methods may vary
            depending on the particular program.
          </p>
          <p>
            Participation does not guarantee academic marks, employment, admission, placement or any
            particular professional outcome.
          </p>
        </>
      ),
    },
    {
      id: 'section-5',
      number: '5',
      title: 'Fees and Payments',
      content: (
        <>
          <p>
            Applicable fees, payment schedules and included services will be communicated before
            enrollment or purchase.
          </p>
          <p>
            Users must make payments through authorized payment methods communicated by the company.
          </p>
          <p>Payment receipts and transaction records should be retained for reference.</p>
        </>
      ),
    },
    {
      id: 'section-6',
      number: '6',
      title: 'Cancellations and Refunds',
      content: (
        <>
          <p>
            Cancellation, withdrawal and refund conditions depend on the applicable program,
            service agreement or purchase terms communicated to the customer.
          </p>
          <p>
            Nothing in these Terms limits statutory consumer rights or remedies available under
            applicable law.
          </p>
          <p>
            For cancellation or refund enquiries, contact{' '}
            <a
              href="mailto:pragathilearnspaces@gmail.com"
              className="text-teal-700 dark:text-teal-400 font-medium hover:underline"
            >
              pragathilearnspaces@gmail.com
            </a>
            .
          </p>
        </>
      ),
    },
    {
      id: 'section-7',
      number: '7',
      title: 'Certificates and Recognition',
      content: (
        <>
          <p>
            Certificates may be issued based on applicable participation, completion or assessment
            requirements.
          </p>
          <p>
            Certificates issued by Pragathi Learnspaces must not be represented as
            government-recognized degrees, professional licences or accredited qualifications unless
            such recognition has been expressly obtained and communicated.
          </p>
          <p>
            Unauthorized alteration, duplication or fraudulent use of certificates is prohibited.
          </p>
        </>
      ),
    },
    {
      id: 'section-8',
      number: '8',
      title: 'Intellectual Property',
      content: (
        <>
          <p>
            Company-owned branding, logos, original educational materials, website content, software
            and other intellectual property are protected under applicable laws.
          </p>
          <p>
            Users may access provided materials for their authorized educational or service-related
            purposes.
          </p>
          <p>
            Unauthorized commercial reproduction, redistribution, resale or misuse of protected
            content is prohibited.
          </p>
          <p>
            Ownership and usage rights for commissioned software, creative work and collaborative
            projects will be governed by the relevant service agreement.
          </p>
          <p>
            Third-party intellectual property remains subject to its respective ownership and
            licensing conditions.
          </p>
        </>
      ),
    },
    {
      id: 'section-9',
      number: '9',
      title: 'Acceptable Use',
      content: (
        <>
          <p>Users must not:</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Attempt unauthorized access to accounts, databases or systems.</li>
            <li>Upload malicious software or harmful content.</li>
            <li>Impersonate another person or organization.</li>
            <li>Misuse personal information belonging to other users.</li>
            <li>Engage in harassment, fraud or unlawful activities.</li>
            <li>Interfere with platform security or normal operations.</li>
            <li>Distribute protected educational content without authorization.</li>
          </ul>
        </>
      ),
    },
    {
      id: 'section-10',
      number: '10',
      title: 'Student Projects and Technology Activities',
      content: (
        <>
          <p>
            Educational projects, artificial intelligence tools, robotics activities and technology
            demonstrations are intended for learning, research and innovation.
          </p>
          <p>
            Users must follow applicable safety instructions and obtain appropriate supervision when
            working with equipment or potentially hazardous materials.
          </p>
        </>
      ),
    },
    {
      id: 'section-11',
      number: '11',
      title: 'Software and Professional Services',
      content: (
        <>
          <p>
            Website development, application development, software solutions, creative services and
            other professional engagements may be governed by separate written agreements.
          </p>
          <p>
            Project scope, pricing, delivery schedules, maintenance, ownership and support
            obligations will be determined through the applicable agreement.
          </p>
        </>
      ),
    },
    {
      id: 'section-12',
      number: '12',
      title: 'Third-Party Integrations',
      content: (
        <>
          <p>
            Our services may incorporate third-party technology platforms, hosting services,
            communication systems and external tools.
          </p>
          <p>Use of such services may be subject to their respective terms and policies.</p>
        </>
      ),
    },
    {
      id: 'section-13',
      number: '13',
      title: 'Service Availability',
      content: (
        <>
          <p>
            We aim to maintain reliable services. However, temporary interruptions may occur due to
            maintenance, technical failures, network issues or circumstances beyond our reasonable
            control.
          </p>
          <p>We do not guarantee uninterrupted or error-free availability.</p>
        </>
      ),
    },
    {
      id: 'section-14',
      number: '14',
      title: 'Privacy and Data Protection',
      content: (
        <>
          <p>
            Personal information is handled in accordance with our Privacy Policy and applicable
            law.
          </p>
          <p>
            Privacy Policy:{' '}
            <Link
              href="/privacy-policy"
              className="text-teal-700 dark:text-teal-400 font-medium hover:underline break-all"
            >
              https://pragathi-learnspaces.vercel.app/privacy-policy
            </Link>
          </p>
        </>
      ),
    },
    {
      id: 'section-15',
      number: '15',
      title: 'Limitation of Liability',
      content: (
        <>
          <p>
            To the extent permitted by applicable law, the company will not be responsible for
            losses arising solely from unauthorized use of services, misuse of educational materials
            or circumstances beyond its reasonable control.
          </p>
          <p>
            Nothing in these Terms excludes liability or consumer protections that cannot lawfully
            be excluded.
          </p>
        </>
      ),
    },
    {
      id: 'section-16',
      number: '16',
      title: 'Governing Law and Dispute Resolution',
      content: (
        <>
          <p>These Terms are governed by the applicable laws of India.</p>
          <p>Users are encouraged to contact the company to seek resolution of disputes.</p>
          <p>
            Unresolved disputes may be addressed through courts, consumer commissions or other
            competent authorities having jurisdiction under applicable law.
          </p>
        </>
      ),
    },
    {
      id: 'section-17',
      number: '17',
      title: 'Changes to Terms',
      content: (
        <>
          <p>
            These Terms may be updated when necessary to reflect changes in services, operations or
            legal requirements.
          </p>
          <p>Material changes will be communicated where required by applicable law.</p>
        </>
      ),
    },
    {
      id: 'section-18',
      number: '18',
      title: 'Contact Information',
      content: (
        <div className="p-4 sm:p-5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1.5">
          <p className="font-semibold text-[#0a2540] dark:text-white">
            PRAGATHI LEARNSPACES PRIVATE LIMITED
          </p>
          <p>CIN: U85211AP2026PTC129506</p>
          <p>Date of Incorporation: 17 November 2026</p>
          <p>
            18-3415, Railway Station Road, Mudigubba, Sri Sathya Sai District, Andhra Pradesh,
            India – 515511.
          </p>
          <p>
            Email:{' '}
            <a
              href="mailto:pragathilearnspaces@gmail.com"
              className="text-teal-700 dark:text-teal-400 font-medium hover:underline"
            >
              pragathilearnspaces@gmail.com
            </a>
          </p>
          <p>
            Phone:{' '}
            <a
              href="tel:+919347758057"
              className="text-teal-700 dark:text-teal-400 font-medium hover:underline"
            >
              +91 9347758057
            </a>
          </p>
          <p>
            Website:{' '}
            <a
              href="https://pragathi-learnspaces.vercel.app/"
              className="text-teal-700 dark:text-teal-400 font-medium hover:underline break-all"
            >
              https://pragathi-learnspaces.vercel.app/
            </a>
          </p>
        </div>
      ),
    },
  ];

  return (
    <LegalDocumentLayout
      settings={settings}
      documentType="terms"
      pageHeading="Terms of Service"
      subtitle="Terms and conditions governing access to websites, educational programs, digital platforms, software solutions, creative services, and research initiatives operated by PRAGATHI LEARNSPACES PRIVATE LIMITED."
      effectiveDate={TERMS_DATE}
      lastUpdated={TERMS_DATE}
      sections={sections}
    />
  );
}
