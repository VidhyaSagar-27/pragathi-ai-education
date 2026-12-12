import React from 'react';
import type { Metadata } from 'next';
import LegalDocumentLayout, { LegalSectionItem } from '@/components/LegalDocumentLayout';
import { getDb, getFallbackPublicData } from '@/lib/db';
import { DatabaseSchema } from '@/lib/db/types';
import { resolveCompanySettings } from '@/lib/company/identity';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export const metadata: Metadata = {
  title: 'Privacy Policy | Pragathi Learnspaces',
  description:
    'Official Privacy Policy for PRAGATHI LEARNSPACES PRIVATE LIMITED detailing personal data handling, children privacy protections, Google OAuth and Gmail API Limited Use compliance, and user rights.',
  alternates: { canonical: 'https://pragathi-learnspaces.vercel.app/privacy-policy' },
};

const POLICY_DATE = '12 December 2026';

export default async function PrivacyPolicyPage() {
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
      title: 'Introduction',
      content: (
        <>
          <p>
            PRAGATHI LEARNSPACES PRIVATE LIMITED respects the privacy of individuals who access
            its website, educational programs, digital platforms, software solutions and related
            services.
          </p>
          <p>
            This Privacy Policy explains how we collect, use, store, disclose and protect personal
            information in connection with our services.
          </p>
        </>
      ),
    },
    {
      id: 'section-2',
      number: '2',
      title: 'Information We Collect',
      content: (
        <>
          <p>Depending on the services accessed, we may collect:</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Name, email address, telephone number and contact information.</li>
            <li>Student details, class, school and academic information.</li>
            <li>Parent or guardian contact information.</li>
            <li>Account registration and authentication information.</li>
            <li>Attendance, assessments, assignments and educational progress.</li>
            <li>Fee payment records and transaction references.</li>
            <li>Certificates and program participation records.</li>
            <li>
              Photographs and media associated with educational activities, subject to applicable
              permissions.
            </li>
            <li>Enquiries, feedback and support communications.</li>
            <li>
              Device, browser, session and technical information necessary for platform operation
              and security.
            </li>
          </ul>
        </>
      ),
    },
    {
      id: 'section-3',
      number: '3',
      title: 'How We Use Information',
      content: (
        <>
          <p>Information may be used to:</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Provide and administer educational and technology services.</li>
            <li>Create and manage user accounts.</li>
            <li>Verify identity and deliver authentication codes.</li>
            <li>Manage student registrations, attendance and academic activities.</li>
            <li>Maintain fee records and issue receipts.</li>
            <li>Generate and verify certificates.</li>
            <li>Communicate program updates and service-related information.</li>
            <li>Respond to enquiries and provide technical support.</li>
            <li>Improve platform functionality, reliability and security.</li>
            <li>Comply with applicable legal and regulatory obligations.</li>
          </ul>
        </>
      ),
    },
    {
      id: 'section-4',
      number: '4',
      title: "Children's Privacy",
      content: (
        <>
          <p>
            Our educational services may be accessed by school students, including individuals under
            18 years of age.
          </p>
          <p>
            Where required by applicable law, personal information relating to children will be
            processed with appropriate consent from a parent or lawful guardian.
          </p>
          <p>
            Children&apos;s personal information must not be used for behavioural monitoring,
            tracking or targeted advertising prohibited by applicable law.
          </p>
          <p>
            Parents and lawful guardians may contact us to request access, correction or deletion
            of their children&apos;s personal information, subject to applicable legal requirements.
          </p>
        </>
      ),
    },
    {
      id: 'section-5',
      number: '5',
      title: 'Google OAuth and Gmail API Integration',
      content: (
        <>
          <p>
            Our platform uses Google OAuth 2.0 and the Gmail API to enable authorized company email
            communications.
          </p>
          <p>
            The Gmail integration is intended for authorized company administrators and is used to
            send:
          </p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>One-time passwords and verification emails.</li>
            <li>Registration and admission communications.</li>
            <li>Payment receipts and service notifications.</li>
            <li>Educational and administrative communications.</li>
          </ul>
          <p>
            Our official email gateway uses{' '}
            <a
              href="mailto:pragathilearnspaces@gmail.com"
              className="text-teal-700 dark:text-teal-400 font-medium hover:underline"
            >
              pragathilearnspaces@gmail.com
            </a>
            .
          </p>
          <p>
            The integration requests permissions necessary for authorized email delivery and
            identification of the connected Google account.
          </p>
          <p>
            Our current Gmail integration does not require access to read users&apos; inboxes or
            personal Gmail messages.
          </p>
          <p>
            Google OAuth credentials and authorization tokens are used to operate the authorized
            email integration and are not intended for public disclosure.
          </p>
          <p>
            Our use and transfer to any other application of information received from Google APIs
            will adhere to the Google API Services User Data Policy, including the Limited Use
            requirements.
          </p>
          <p>
            Google user data obtained through this integration is not used for advertising, sold to
            data brokers or used to train generalized artificial intelligence or machine learning
            models.
          </p>
          <p>
            Google API Services User Data Policy:{' '}
            <a
              href="https://developers.google.com/terms/api-services-user-data-policy"
              target="_blank"
              rel="noopener noreferrer"
              className="text-teal-700 dark:text-teal-400 font-medium hover:underline break-all"
            >
              https://developers.google.com/terms/api-services-user-data-policy
            </a>
          </p>
          <p>
            Authorized administrators may disconnect the Google account through the platform settings
            or revoke access through their Google Account settings.
          </p>
        </>
      ),
    },
    {
      id: 'section-6',
      number: '6',
      title: 'Information Sharing',
      content: (
        <>
          <p>Personal information may be shared where necessary with:</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Authorized company personnel.</li>
            <li>Educational institutions involved in delivering relevant programs.</li>
            <li>Technology and infrastructure service providers supporting platform operations.</li>
            <li>Payment and communication service providers, where applicable.</li>
            <li>Government or regulatory authorities where disclosure is legally required.</li>
          </ul>
          <p>
            Information sharing must be limited to legitimate service, operational and legal
            purposes.
          </p>
          <p className="font-medium text-slate-900 dark:text-white">
            We do not sell personal information.
          </p>
        </>
      ),
    },
    {
      id: 'section-7',
      number: '7',
      title: 'Cookies and Session Management',
      content: (
        <>
          <p>
            Our website may use cookies, session identifiers and related technologies for
            authentication, security, user preferences and essential website functionality.
          </p>
          <p>
            Users may manage cookies through their browser settings. Disabling essential cookies
            may affect certain platform features.
          </p>
        </>
      ),
    },
    {
      id: 'section-8',
      number: '8',
      title: 'Data Security',
      content: (
        <>
          <p>
            We use technical and organizational measures intended to protect personal information
            against unauthorized access, disclosure, alteration and loss.
          </p>
          <p>
            These measures may include authentication controls, role-based access restrictions,
            secure communications and restricted access to sensitive information.
          </p>
          <p>No electronic system can guarantee absolute security.</p>
        </>
      ),
    },
    {
      id: 'section-9',
      number: '9',
      title: 'Data Retention',
      content: (
        <>
          <p>
            Personal information is retained for as long as reasonably necessary to provide
            services, maintain educational and business records, resolve disputes and comply with
            applicable legal obligations.
          </p>
          <p>
            Information that is no longer required may be deleted or anonymized, subject to
            applicable retention requirements.
          </p>
        </>
      ),
    },
    {
      id: 'section-10',
      number: '10',
      title: 'User Rights and Requests',
      content: (
        <>
          <p>Subject to applicable law, individuals may request:</p>
          <ul className="list-disc pl-5 space-y-1.5">
            <li>Access to their personal information.</li>
            <li>Correction or updating of inaccurate information.</li>
            <li>Deletion of personal information.</li>
            <li>Withdrawal of consent where processing is based on consent.</li>
            <li>Resolution of privacy-related grievances.</li>
          </ul>
          <p>
            Requests may be submitted to{' '}
            <a
              href="mailto:pragathilearnspaces@gmail.com"
              className="text-teal-700 dark:text-teal-400 font-medium hover:underline"
            >
              pragathilearnspaces@gmail.com
            </a>
            .
          </p>
          <p>Identity verification may be required before processing certain requests.</p>
        </>
      ),
    },
    {
      id: 'section-11',
      number: '11',
      title: 'Third-Party Services',
      content: (
        <>
          <p>
            Our platform may integrate with third-party hosting, database, authentication,
            communication and other technology services.
          </p>
          <p>
            Third-party services may be governed by their respective privacy policies and terms.
          </p>
        </>
      ),
    },
    {
      id: 'section-12',
      number: '12',
      title: 'Applicable Law',
      content: (
        <p>
          Personal information will be handled in accordance with applicable Indian laws, including
          the Digital Personal Data Protection Act, 2023, and associated rules and requirements to the
          extent applicable and in force.
        </p>
      ),
    },
    {
      id: 'section-13',
      number: '13',
      title: 'Changes to This Policy',
      content: (
        <>
          <p>
            This Privacy Policy may be updated to reflect changes in services, technology or legal
            requirements.
          </p>
          <p>
            The updated version will be published on this page with its applicable revision date.
          </p>
        </>
      ),
    },
    {
      id: 'section-14',
      number: '14',
      title: 'Contact and Privacy Grievances',
      content: (
        <div className="p-4 sm:p-5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1.5">
          <p>For privacy-related enquiries, requests or grievances, contact:</p>
          <p className="font-semibold text-[#0a2540] dark:text-white pt-1">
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
      documentType="privacy"
      pageHeading="Privacy Policy"
      subtitle="How PRAGATHI LEARNSPACES PRIVATE LIMITED collects, uses, stores, discloses, and protects personal information across our website, educational programs, and digital services."
      effectiveDate={POLICY_DATE}
      lastUpdated={POLICY_DATE}
      sections={sections}
    />
  );
}
