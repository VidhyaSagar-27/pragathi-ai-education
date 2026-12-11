import type {
  CompanyMilestone,
  CoreValueItem,
  CorporateDivisionId,
  CorporateDivisionItem,
  CorporateServiceItem,
  DirectorProfile,
  WebsiteSettings,
} from '@/lib/db/types';

export const COMPANY_IDENTITY = {
  legalName: 'PRAGATHI LEARNSPACES PRIVATE LIMITED',
  brandName: 'Pragathi Learnspaces',
  tagline: 'Learn • Explore • Create',
  heroHeading: 'Empowering Education. Enabling Technology. Driving Innovation.',
  heroDescription:
    'Bringing together education, technology, digital creativity and research to develop meaningful solutions, empower individuals and support institutional and business growth.',
  cin: 'U85211AP2026PTC129506',
  incorporationDate: '17 November 2026',
  companyType: 'Private Limited Company',
  registeredOffice:
    '18-3415, Railway Station Road, Mudigubba, Sri Sathya Sai District, Andhra Pradesh, India – 515511.',
  officialEmail: 'pragathilearnspaces@gmail.com',
  officialPhone: '+91 9347758057',
  additionalPhones: ['+91 9618611522', '+91 6281738986'] as string[],
  websiteUrl: 'https://pragathi-learnspaces.vercel.app',
  logoUrl: '/images/logo.png',
  symbolUrl: '/images/logo-symbol.png',
  symbolDarkUrl: '/images/logo-symbol-dark.png',
  programName: 'Pragathi AI Foundation Program',
} as const;

export const WHO_WE_ARE_TEXT =
  'Pragathi Learnspaces Private Limited is a multidisciplinary company focused on education, software and technology, digital creativity, research and innovation.\n\nOur journey began with a vision to make Artificial Intelligence and emerging technologies accessible to young learners through structured and practical education.\n\nBuilding on this foundation, we aim to develop an ecosystem that connects learning, technological development, creative solutions and practical innovation.\n\nWe believe that education builds knowledge, technology enables possibilities, creativity strengthens communication, and innovation transforms ideas into meaningful solutions.';

export const MISSION_TEXT =
  'To empower individuals, institutions and businesses through accessible education, innovative technology, creative digital solutions and practical research, transforming knowledge and ideas into meaningful opportunities.';

export const VISION_TEXT =
  'To become a trusted multidisciplinary company that drives progress through education, technology, creativity and innovation, contributing to a knowledgeable, skilled and digitally empowered society.';

export const INNOVATION_TEXT =
  'At Pragathi Learnspaces, we view technology as a means of improving learning, solving problems and creating opportunities. Our approach encourages the responsible application of Artificial Intelligence, software development, automation, digital creativity and emerging technologies. We aim to develop solutions that are useful, accessible and aligned with real-world requirements.';

export const DEFAULT_CORE_VALUES_DETAILED: CoreValueItem[] = [
  {
    id: 'val_integrity',
    title: 'Integrity',
    description: 'Maintaining honesty, transparency and responsibility in everything we do.',
  },
  {
    id: 'val_innovation',
    title: 'Innovation',
    description: 'Encouraging new ideas, experimentation and practical problem-solving.',
  },
  {
    id: 'val_quality',
    title: 'Quality',
    description: 'Striving for reliable solutions and meaningful outcomes.',
  },
  {
    id: 'val_accessibility',
    title: 'Accessibility',
    description: 'Making education and technology approachable and inclusive.',
  },
  {
    id: 'val_creativity',
    title: 'Creativity',
    description: 'Transforming ideas into engaging experiences and effective solutions.',
  },
  {
    id: 'val_collaboration',
    title: 'Collaboration',
    description: 'Building meaningful relationships with individuals, institutions and organisations.',
  },
  {
    id: 'val_growth',
    title: 'Continuous Growth',
    description: 'Embracing learning, improvement and adaptation.',
  },
  {
    id: 'val_responsibility',
    title: 'Responsibility',
    description: 'Promoting ethical and thoughtful use of technology.',
  },
];

export const DEFAULT_DIRECTORS: DirectorProfile[] = [
  {
    id: 'dir_chavati_vidhya_sagar',
    name: 'CHAVATI VIDHYA SAGAR',
    role: 'Co-Founder & Director',
    photoUrl: '',
    bio: '',
    message: '',
    linkedinUrl: '',
  },
  {
    id: 'dir_maasireddy_bhanuprakash_reddy',
    name: 'MAASIREDDY BHANUPRAKASH REDDY',
    role: 'Co-Founder & Director',
    photoUrl: '',
    bio: '',
    message: '',
    linkedinUrl: '',
  },
];

export const DEFAULT_COMPANY_JOURNEY: CompanyMilestone[] = [
  {
    id: 'journey_2026_08',
    date: '14 August 2026',
    phase: 'The Beginning',
    title: 'The Beginning — Pragathi AI Foundation Program',
    description:
      'The journey began with the Pragathi AI Foundation Program, focused on introducing Artificial Intelligence to school students.',
  },
  {
    id: 'journey_2026_10',
    date: '16 October 2026',
    phase: 'Brand Evolution',
    title: 'Brand Evolution — Pragathi Learnspace',
    description:
      'The initiative evolved into Pragathi Learnspace, reflecting a broader direction beyond a single educational program.',
  },
  {
    id: 'journey_2026_11',
    date: '17 November 2026',
    phase: 'Company Incorporation',
    title: 'Company Incorporation — PRAGATHI LEARNSPACES PRIVATE LIMITED',
    description:
      'PRAGATHI LEARNSPACES PRIVATE LIMITED was incorporated, establishing a formal corporate identity.',
  },
  {
    id: 'journey_future',
    date: 'Looking Ahead',
    phase: 'Growth & Multidisciplinary Expansion',
    title: 'Looking Ahead',
    description:
      'Expanding our capabilities across education, software and technology, digital creativity, research and innovation while building meaningful relationships with individuals and institutions.',
  },
];

export const DEFAULT_DIVISIONS: CorporateDivisionItem[] = [
  {
    id: 'education-training',
    slug: 'education-training',
    name: 'Education & Training',
    shortLabel: 'Division 01',
    introduction:
      'Developing knowledge, practical skills and technological confidence through structured education, training and application-oriented learning experiences.',
    ctaOptions: ['Explore Programs', 'Express Your Interest', 'Enquire About Enrollment', 'Request Training'],
    sortOrder: 1,
    isPublished: true,
    archived: false,
  },
  {
    id: 'software-technology',
    slug: 'software-technology',
    name: 'Software & Technology',
    shortLabel: 'Division 02',
    introduction:
      'Exploring and developing practical digital solutions that address educational, institutional, organisational and business requirements.',
    ctaOptions: ['Discuss Your Requirements', 'Request a Consultation', 'Submit Your Project Idea'],
    sortOrder: 2,
    isPublished: true,
    archived: false,
  },
  {
    id: 'digital-creative',
    slug: 'digital-creative',
    name: 'Digital & Creative Services',
    shortLabel: 'Division 03',
    introduction:
      'Combining creativity, design and digital technology to help individuals and organisations communicate effectively and establish a consistent professional identity.',
    ctaOptions: ['Discuss Your Requirements', 'Request Creative Services', 'Share Your Design Requirements'],
    sortOrder: 3,
    isPublished: true,
    archived: false,
  },
  {
    id: 'research-innovation',
    slug: 'research-innovation',
    name: 'Research & Innovation',
    shortLabel: 'Division 04',
    introduction:
      'Exploring emerging technologies, practical experimentation and innovative approaches to educational and real-world challenges.',
    ctaOptions: ['Share Your Idea', 'Explore Collaboration', 'Discuss Your Project'],
    sortOrder: 4,
    isPublished: true,
    archived: false,
  },
];

export const CORPORATE_SERVICES_SEED: CorporateServiceItem[] = [
  // DIVISION 1 — EDUCATION & TRAINING (7)
  {
    id: 'srv_edu_ai_tech',
    slug: 'ai-emerging-technologies',
    divisionId: 'education-training',
    title: 'AI & Emerging Technologies',
    audience: 'School students, college students, educators and technology enthusiasts.',
    summary:
      'Explore Artificial Intelligence, Machine Learning, Generative AI and emerging technologies through conceptual understanding and practical applications.',
    whatItInvolves:
      'Structured guided exploration covering conceptual foundations, hands-on classroom activities, responsible usage principles, and age-appropriate practical exposure to modern AI systems.',
    focusAreas: [
      'AI fundamentals',
      'Machine learning concepts',
      'Generative AI tools',
      'Prompt engineering',
      'Responsible AI',
      'Practical applications',
    ],
    benefits: [
      'Builds clear foundational understanding of how modern AI systems work.',
      'Encourages thoughtful, responsible, and practical engagement with emerging tools.',
      'Connects theoretical curiosity with guided classroom experimentation.',
    ],
    deliverables: ['AI fundamentals', 'Machine learning concepts', 'Generative AI tools', 'Prompt engineering'],
    ctaLabel: 'Explore Programs',
    ctaHref: '/services/education-training/ai-emerging-technologies',
    sortOrder: 1,
    isPublished: true,
    archived: false,
  },
  {
    id: 'srv_edu_programming',
    slug: 'programming-technology-courses',
    divisionId: 'education-training',
    title: 'Programming & Technology Courses',
    audience: 'Students, beginners and aspiring technology professionals.',
    summary:
      'Explore programming fundamentals, computational thinking, software development and modern technology skills.',
    whatItInvolves:
      'Step-by-step coverage of programming logic, problem formulation, data storage concepts, and software building blocks designed for beginners and developing learners.',
    focusAreas: [
      'Python',
      'Java',
      'C',
      'Web development',
      'Databases',
      'Problem-solving',
      'Programming fundamentals',
    ],
    benefits: [
      'Strengthens structured problem-solving and logical thinking habits.',
      'Provides guided grounding across foundational programming languages and databases.',
      'Supports transition from introductory concepts to applied software building.',
    ],
    deliverables: ['Python', 'Java', 'C', 'Web development', 'Databases'],
    ctaLabel: 'Enquire About Enrollment',
    ctaHref: '/services/education-training/programming-technology-courses',
    sortOrder: 2,
    isPublished: true,
    archived: false,
  },
  {
    id: 'srv_edu_competitive',
    slug: 'competitive-exam-preparation',
    divisionId: 'education-training',
    title: 'Competitive Exam Preparation',
    audience: 'College students, graduates and competitive examination aspirants.',
    summary:
      'Explore structured academic preparation through conceptual explanations, study resources, practice assessments and examination-oriented learning.',
    whatItInvolves:
      'Organised topic-by-topic preparation combining core subject fundamentals, quantitative and logical reasoning practice, and timed evaluation strategies.',
    focusAreas: ['GATE', 'Aptitude', 'Reasoning', 'Technical subjects', 'Examination preparation strategies'],
    benefits: [
      'Promotes disciplined concept revision across technical and aptitude subjects.',
      'Reinforces analytical speed and accuracy through structured practice.',
      'Helps learners organise examination preparation plans steadily.',
    ],
    deliverables: ['GATE', 'Aptitude', 'Reasoning', 'Technical subjects'],
    ctaLabel: 'Express Your Interest',
    ctaHref: '/services/education-training/competitive-exam-preparation',
    sortOrder: 3,
    isPublished: true,
    archived: false,
  },
  {
    id: 'srv_edu_workshops',
    slug: 'technical-workshops-bootcamps',
    divisionId: 'education-training',
    title: 'Technical Workshops & Bootcamps',
    audience: 'Schools, colleges, students, educators and institutions.',
    summary:
      'Explore focused learning experiences designed to introduce technical concepts and encourage practical skill development.',
    whatItInvolves:
      'Focused, topic-centred interactive sessions uniting conceptual orientation with supervised hands-on exercises and small-group practical tasks.',
    focusAreas: ['AI', 'Programming', 'Emerging technologies', 'Hands-on activities', 'Project-based learning'],
    benefits: [
      'Introduces learners to new technological domains in an approachable format.',
      'Encourages active classroom participation and peer teamwork.',
      'Can be adapted to specific institutional themes and learner levels.',
    ],
    deliverables: ['AI workshops', 'Programming sessions', 'Hands-on activities', 'Project-based learning'],
    ctaLabel: 'Request Training',
    ctaHref: '/services/education-training/technical-workshops-bootcamps',
    sortOrder: 4,
    isPublished: true,
    archived: false,
  },
  {
    id: 'srv_edu_teacher_training',
    slug: 'teacher-training-programs',
    divisionId: 'education-training',
    title: 'Teacher Training Programs',
    audience: 'Teachers, faculty members, schools and educational institutions.',
    summary:
      'Explore professional development opportunities that help educators understand technology and improve digital teaching practices.',
    whatItInvolves:
      'Orientation sessions and guided workshops supporting faculty members in integrating classroom technology, AI literacy concepts, and ethical digital practices.',
    focusAreas: [
      'AI-assisted teaching',
      'Digital classroom tools',
      'Educational technology',
      'Responsible AI usage',
    ],
    benefits: [
      'Builds educator confidence with contemporary digital classroom tools.',
      'Supports consistent, ethical integration of AI concepts in school instruction.',
      'Encourages collaborative curriculum planning within teaching teams.',
    ],
    deliverables: ['AI-assisted teaching', 'Digital classroom tools', 'Responsible AI usage'],
    ctaLabel: 'Request Training',
    ctaHref: '/services/education-training/teacher-training-programs',
    sortOrder: 5,
    isPublished: true,
    archived: false,
  },
  {
    id: 'srv_edu_mentoring',
    slug: 'student-project-mentoring',
    divisionId: 'education-training',
    title: 'Student Project Mentoring',
    audience: 'School students, college students and project teams.',
    summary:
      'Explore guidance for transforming ideas into practical academic and technology projects.',
    whatItInvolves:
      'Structured mentoring covering problem scoping, technical architecture planning, prototype execution, testing reflections, and clear project presentation.',
    focusAreas: [
      'Idea selection',
      'Project planning',
      'Development',
      'Experimentation',
      'Documentation',
      'Presentation',
    ],
    benefits: [
      'Helps students progress from an initial idea to a structured project outcome.',
      'Strengthens documentation, technical communication, and presentation skills.',
      'Encourages independent curiosity and practical experimentation.',
    ],
    deliverables: ['Idea selection', 'Project planning', 'Development', 'Documentation & Presentation'],
    ctaLabel: 'Express Your Interest',
    ctaHref: '/services/education-training/student-project-mentoring',
    sortOrder: 6,
    isPublished: true,
    archived: false,
  },
  {
    id: 'srv_edu_digital_skills',
    slug: 'computer-digital-skills',
    divisionId: 'education-training',
    title: 'Computer & Digital Skills',
    audience: 'Students, educators, beginners and individuals.',
    summary:
      'Explore essential computer knowledge and digital capabilities for education, professional development and everyday applications.',
    whatItInvolves:
      'Foundational instruction in everyday computing, document productivity, safe internet practices, and digital communication skills.',
    focusAreas: [
      'Computer fundamentals',
      'Productivity tools',
      'Digital literacy',
      'Internet usage',
      'Digital safety',
    ],
    benefits: [
      'Establishes practical digital confidence for academic and workplace tasks.',
      'Reinforces safe, responsible everyday online behaviour.',
      'Makes essential computing accessible to first-time and developing learners.',
    ],
    deliverables: ['Computer fundamentals', 'Productivity tools', 'Digital literacy', 'Digital safety'],
    ctaLabel: 'Explore Programs',
    ctaHref: '/services/education-training/computer-digital-skills',
    sortOrder: 7,
    isPublished: true,
    archived: false,
  },

  // DIVISION 2 — SOFTWARE & TECHNOLOGY (7)
  {
    id: 'srv_soft_website',
    slug: 'website-development',
    divisionId: 'software-technology',
    title: 'Website Development',
    audience: 'Businesses, institutions, organisations and professionals.',
    summary:
      'Explore responsive and professional websites tailored to individual, institutional and business requirements.',
    whatItInvolves:
      'Discovery and architecture for responsive web presences, institutional portals, interactive web applications, and structured content workflows across mobile and desktop screens.',
    focusAreas: [
      'Corporate websites',
      'School websites',
      'Business websites',
      'Portfolios',
      'Web applications',
      'Content management systems',
    ],
    benefits: [
      'Delivers accessible layouts tailored for modern desktop, tablet, and mobile browsers.',
      'Supports clean administrator content management without complexity.',
      'Aligns online structure directly with organisational goals and enquiries.',
    ],
    deliverables: ['Corporate & school websites', 'Web applications', 'Content management systems'],
    ctaLabel: 'Discuss Your Requirements',
    ctaHref: '/services/software-technology/website-development',
    sortOrder: 8,
    isPublished: true,
    archived: false,
  },
  {
    id: 'srv_soft_mobile',
    slug: 'mobile-application-development',
    divisionId: 'software-technology',
    title: 'Mobile Application Development',
    audience: 'Businesses, institutions, startups and individuals.',
    summary:
      'Explore mobile application solutions focused on usability, accessibility and practical functionality.',
    whatItInvolves:
      'Planning and building clean, intuitive mobile interfaces and cross-platform experiences designed around user workflows and dependable performance.',
    focusAreas: [
      'Educational applications',
      'Business applications',
      'Mobile interfaces',
      'Utility applications',
      'Cross-platform development',
    ],
    benefits: [
      'Focuses on straightforward everyday usability across mobile form factors.',
      'Connects mobile workflows cleanly with web and institutional backends.',
      'Prioritises reliability and clear information hierarchy.',
    ],
    deliverables: ['Educational apps', 'Business apps', 'Cross-platform development'],
    ctaLabel: 'Request a Consultation',
    ctaHref: '/services/software-technology/mobile-application-development',
    sortOrder: 9,
    isPublished: true,
    archived: false,
  },
  {
    id: 'srv_soft_custom',
    slug: 'custom-software-solutions',
    divisionId: 'software-technology',
    title: 'Custom Software Solutions',
    audience: 'Businesses, institutions and organisations.',
    summary:
      'Explore software systems designed around specific operational and organisational requirements.',
    whatItInvolves:
      'Requirements analysis, data modelling, internal dashboards, workflow management systems, and custom digital utilities scoped specifically around how an organisation works.',
    focusAreas: [
      'Management platforms',
      'Dashboards',
      'Databases',
      'Workflow systems',
      'Customised digital tools',
    ],
    benefits: [
      'Adapts software structure to real operational processes rather than rigid templates.',
      'Improves visibility across teams through structured role-based dashboards.',
      'Emphasises secure database architecture and maintainable codebases.',
    ],
    deliverables: ['Management platforms', 'Dashboards', 'Databases', 'Workflow systems'],
    ctaLabel: 'Submit Your Project Idea',
    ctaHref: '/services/software-technology/custom-software-solutions',
    sortOrder: 10,
    isPublished: true,
    archived: false,
  },
  {
    id: 'srv_soft_school_erp',
    slug: 'school-institution-management-systems',
    divisionId: 'software-technology',
    title: 'School / Institution Management Systems',
    audience: 'Schools, colleges and educational institutions.',
    summary:
      'Explore integrated digital platforms that support educational administration and institutional management.',
    whatItInvolves:
      'Role-aware institutional software uniting student registries, attendance, fee tracking, assessments, learning materials, and guardian communication tools.',
    focusAreas: [
      'Student records',
      'Attendance',
      'Fee management',
      'Examinations',
      'Learning resources',
      'Parent communication',
      'Administrative dashboards',
    ],
    benefits: [
      'Organises student, faculty, guardian, and administrative workflows in one place.',
      'Maintains role-scoped access to sensitive academic and financial records.',
      'Reduces fragmented manual record-keeping for academic coordinators.',
    ],
    deliverables: ['Student records & attendance', 'Fee & assessment tools', 'Parent & admin portals'],
    ctaLabel: 'Request a Consultation',
    ctaHref: '/services/software-technology/school-institution-management-systems',
    sortOrder: 11,
    isPublished: true,
    archived: false,
  },
  {
    id: 'srv_soft_automation',
    slug: 'business-automation-ai-solutions',
    divisionId: 'software-technology',
    title: 'Business Automation & AI Solutions',
    audience: 'Businesses, institutions and organisations.',
    summary:
      'Explore technology-driven approaches to simplifying repetitive workflows and improving operational efficiency.',
    whatItInvolves:
      'Evaluation of repetitive administrative tasks, notification routing, document or data workflows, and practical automation pipelines tailored to business constraints.',
    focusAreas: [
      'Workflow automation',
      'Automated communication',
      'Data processing',
      'AI-assisted operations',
      'Digital productivity',
    ],
    benefits: [
      'Identifies repetitive bottlenecks suited for dependable software automation.',
      'Integrates structured communication and data workflows with human oversight.',
      'Focuses on verifiable accuracy and operational simplicity.',
    ],
    deliverables: ['Workflow automation', 'Automated communication', 'Data processing'],
    ctaLabel: 'Discuss Your Requirements',
    ctaHref: '/services/software-technology/business-automation-ai-solutions',
    sortOrder: 12,
    isPublished: true,
    archived: false,
  },
  {
    id: 'srv_soft_chatbots',
    slug: 'ai-chatbots-integration',
    divisionId: 'software-technology',
    title: 'AI Chatbots & Integration',
    audience: 'Businesses, educational institutions and digital platforms.',
    summary:
      'Explore conversational interfaces and AI-enabled integrations for communication, information access and workflow assistance.',
    whatItInvolves:
      'Scoping and integration of guided website assistants, information lookup helpers, structured enquiry capture workflows, and verified API connections.',
    focusAreas: [
      'Website chatbots',
      'Knowledge assistants',
      'Customer enquiry systems',
      'AI integrations',
      'Automated information services',
    ],
    benefits: [
      'Helps visitors quickly locate structured information and enquiry pathways.',
      'Connects conversational routing directly with administrative CRM queues.',
      'Grounded around verified content with clear fallback to human support.',
    ],
    deliverables: ['Website chatbots', 'Knowledge assistants', 'Customer enquiry integrations'],
    ctaLabel: 'Submit Your Project Idea',
    ctaHref: '/services/software-technology/ai-chatbots-integration',
    sortOrder: 13,
    isPublished: true,
    archived: false,
  },
  {
    id: 'srv_soft_support',
    slug: 'technical-support-maintenance',
    divisionId: 'software-technology',
    title: 'Technical Support & Maintenance',
    audience: 'Businesses, institutions and existing digital platform owners.',
    summary:
      'Explore support requirements for maintaining and improving digital systems.',
    whatItInvolves:
      'Ongoing upkeep scoping including website content updates, bug diagnosis, performance reviews, dependency hygiene, and structured technical assistance.',
    focusAreas: [
      'Website maintenance',
      'Software updates',
      'Troubleshooting',
      'Performance improvements',
      'Technical assistance',
    ],
    benefits: [
      'Helps keep existing web and software assets dependable over time.',
      'Addresses routine issues and compatibility updates cleanly.',
      'Provides structured technical communication when changes are required.',
    ],
    deliverables: ['Website maintenance', 'Troubleshooting', 'Performance updates'],
    ctaLabel: 'Discuss Your Requirements',
    ctaHref: '/services/software-technology/technical-support-maintenance',
    sortOrder: 14,
    isPublished: true,
    archived: false,
  },

  // DIVISION 3 — DIGITAL & CREATIVE SERVICES (8)
  {
    id: 'srv_crv_branding',
    slug: 'branding-logo-design',
    divisionId: 'digital-creative',
    title: 'Branding & Logo Design',
    audience: 'Businesses, startups, institutions and professionals.',
    summary:
      'Explore visual identity and branding solutions aligned with organisational purpose and communication requirements.',
    whatItInvolves:
      'Collaborative exploration of visual identity systems including logo design, structured colour palettes, typographic hierarchy, and practical usage guidelines.',
    focusAreas: ['Logo design', 'Brand identity', 'Colour systems', 'Typography', 'Brand guidelines'],
    benefits: [
      'Establishes a cohesive, recognisable look across digital and print surfaces.',
      'Documents clear colour and typography choices for consistent reuse.',
      'Aligns visual presentation with the organisation’s actual mission and audience.',
    ],
    deliverables: ['Logo design', 'Brand identity systems', 'Brand guidelines'],
    ctaLabel: 'Request Creative Services',
    ctaHref: '/services/digital-creative/branding-logo-design',
    sortOrder: 15,
    isPublished: true,
    archived: false,
  },
  {
    id: 'srv_crv_graphic',
    slug: 'graphic-poster-design',
    divisionId: 'digital-creative',
    title: 'Graphic & Poster Design',
    audience: 'Businesses, institutions, event organisers and individuals.',
    summary:
      'Explore professional visual communication for educational, organisational and promotional purposes.',
    whatItInvolves:
      'Creation of clean, readable layouts for event posters, institutional banners, visual announcements, and structured educational graphics.',
    focusAreas: [
      'Posters',
      'Banners',
      'Social media graphics',
      'Educational visuals',
      'Promotional materials',
    ],
    benefits: [
      'Communicates announcements and programs with clarity across print and screen.',
      'Maintains visual consistency with the organisation’s brand identity.',
      'Supports educational, campus, and business communication campaigns.',
    ],
    deliverables: ['Posters & banners', 'Educational visuals', 'Social media graphics'],
    ctaLabel: 'Share Your Design Requirements',
    ctaHref: '/services/digital-creative/graphic-poster-design',
    sortOrder: 16,
    isPublished: true,
    archived: false,
  },
  {
    id: 'srv_crv_marketing',
    slug: 'digital-marketing',
    divisionId: 'digital-creative',
    title: 'Digital Marketing',
    audience: 'Businesses, institutions, startups and professionals.',
    summary:
      'Explore digital communication and promotional strategies aligned with organisational objectives.',
    whatItInvolves:
      'Structured planning for ethical digital outreach, audience-appropriate campaign messaging, and clear communication materials aligned with institutional goals.',
    focusAreas: [
      'Online visibility',
      'Campaign planning',
      'Content strategies',
      'Audience engagement',
      'Digital promotion',
    ],
    benefits: [
      'Brings structure to how organisations communicate announcements and programs online.',
      'Aligns messaging across websites and communication channels thoughtfully.',
      'Focuses on clear, authentic communication without exaggerated promises.',
    ],
    deliverables: ['Campaign planning', 'Content strategies', 'Digital promotion briefs'],
    ctaLabel: 'Discuss Your Requirements',
    ctaHref: '/services/digital-creative/digital-marketing',
    sortOrder: 17,
    isPublished: true,
    archived: false,
  },
  {
    id: 'srv_crv_social',
    slug: 'social-media-management',
    divisionId: 'digital-creative',
    title: 'Social Media Management',
    audience: 'Businesses, institutions, creators and professionals.',
    summary:
      'Explore structured approaches to maintaining a consistent and professional social media presence.',
    whatItInvolves:
      'Organising recurring content themes, cohesive post formats, brand-aligned visuals, and clear audience communication guidelines.',
    focusAreas: [
      'Content planning',
      'Publishing strategies',
      'Visual consistency',
      'Audience communication',
      'Social media branding',
    ],
    benefits: [
      'Supports steady, well-structured communication with students, parents, or customers.',
      'Keeps visual posts aligned with official branding standards.',
      'Simplifies coordination between design and content planning.',
    ],
    deliverables: ['Content calendars', 'Visual templates', 'Social media branding'],
    ctaLabel: 'Request Creative Services',
    ctaHref: '/services/digital-creative/social-media-management',
    sortOrder: 18,
    isPublished: true,
    archived: false,
  },
  {
    id: 'srv_crv_video',
    slug: 'video-production-editing',
    divisionId: 'digital-creative',
    title: 'Video Production & Editing',
    audience: 'Businesses, institutions, educators and content creators.',
    summary:
      'Explore visual storytelling through educational, informational and promotional video content.',
    whatItInvolves:
      'Post-production editing, structured presentation videos, informational clips, motion titles, and educational explainer pacing.',
    focusAreas: [
      'Educational videos',
      'Promotional videos',
      'Presentations',
      'Short-form content',
      'Video editing',
      'Motion graphics',
    ],
    benefits: [
      'Makes complex topics and demonstrations easier to follow visually.',
      'Produces polished educational and informational video formats.',
      'Supports presentations, digital lessons, and public outreach.',
    ],
    deliverables: ['Educational & informational edits', 'Presentation videos', 'Motion graphics'],
    ctaLabel: 'Share Your Design Requirements',
    ctaHref: '/services/digital-creative/video-production-editing',
    sortOrder: 19,
    isPublished: true,
    archived: false,
  },
  {
    id: 'srv_crv_content',
    slug: 'content-creation',
    divisionId: 'digital-creative',
    title: 'Content Creation',
    audience: 'Businesses, institutions, educators and individuals.',
    summary:
      'Explore written, visual and digital content tailored to educational, organisational and communication requirements.',
    whatItInvolves:
      'Drafting clear, accurate, reader-friendly copy and structured informational resources for websites, educational materials, and institutional communication.',
    focusAreas: [
      'Educational content',
      'Website content',
      'Social media content',
      'Informational materials',
      'Promotional communication',
    ],
    benefits: [
      'Improves clarity and consistency across institutional and business communication.',
      'Tailors tone and structure appropriately for students, parents, or stakeholders.',
      'Supports accurate documentation of services and educational initiatives.',
    ],
    deliverables: ['Website copy', 'Educational write-ups', 'Informational communication'],
    ctaLabel: 'Discuss Your Requirements',
    ctaHref: '/services/digital-creative/content-creation',
    sortOrder: 20,
    isPublished: true,
    archived: false,
  },
  {
    id: 'srv_crv_brochure',
    slug: 'brochure-catalogue-design',
    divisionId: 'digital-creative',
    title: 'Brochure & Catalogue Design',
    audience: 'Businesses, institutions and organisations.',
    summary:
      'Explore professional informational and promotional documents that communicate services, products and organisational identity.',
    whatItInvolves:
      'Clean layout, visual hierarchy, and print/PDF-ready composition for institutional prospectuses, service catalogues, and overview decks.',
    focusAreas: [
      'Corporate brochures',
      'Service catalogues',
      'Educational brochures',
      'Product catalogues',
      'Presentations',
    ],
    benefits: [
      'Presents organisational offerings cleanly in shareable PDF and print formats.',
      'Maintains structured visual layout from cover page to contact details.',
      'Supports meetings, institutional introductions, and informational distribution.',
    ],
    deliverables: ['Corporate & educational brochures', 'Service catalogues', 'Presentation layouts'],
    ctaLabel: 'Share Your Design Requirements',
    ctaHref: '/services/digital-creative/brochure-catalogue-design',
    sortOrder: 21,
    isPublished: true,
    archived: false,
  },
  {
    id: 'srv_crv_cards',
    slug: 'digital-business-cards',
    divisionId: 'digital-creative',
    title: 'Digital Business Cards',
    audience: 'Business owners, professionals, entrepreneurs and organisations.',
    summary:
      'Explore modern digital identity solutions for convenient sharing of professional and business information.',
    whatItInvolves:
      'Designing mobile-friendly shareable digital contact profiles, QR-linked contact pages, and streamlined business information cards.',
    focusAreas: [
      'Digital contact cards',
      'QR-enabled profiles',
      'Professional information pages',
      'Shareable business identities',
    ],
    benefits: [
      'Makes sharing verified phone, email, location, and company links effortless.',
      'Eliminates frequent re-printing when organisational details change.',
      'Presents an accessible, modern point of contact across devices.',
    ],
    deliverables: ['QR-enabled profiles', 'Digital contact cards', 'Mobile-ready pages'],
    ctaLabel: 'Request Creative Services',
    ctaHref: '/services/digital-creative/digital-business-cards',
    sortOrder: 22,
    isPublished: true,
    archived: false,
  },

  // DIVISION 4 — RESEARCH & INNOVATION (7)
  {
    id: 'srv_res_ai_product',
    slug: 'ai-product-development',
    divisionId: 'research-innovation',
    title: 'AI Product Development',
    audience: 'Innovators, businesses, students and institutions.',
    summary:
      'Explore AI-enabled product ideas and applications designed around practical requirements.',
    whatItInvolves:
      'Structured ideation, workflow design, feasibility evaluation, and experimental application building for practical AI tools and educational utilities.',
    focusAreas: [
      'Intelligent applications',
      'AI assistants',
      'Automation tools',
      'Educational AI',
      'Experimental AI products',
    ],
    benefits: [
      'Evaluates practical usefulness and responsible boundaries from the start.',
      'Translates applied AI concepts into structured software workflows.',
      'Supports experimentation around real educational and operational needs.',
    ],
    deliverables: ['AI workflow exploration', 'Educational AI tools', 'Experimental builds'],
    ctaLabel: 'Share Your Idea',
    ctaHref: '/services/research-innovation/ai-product-development',
    sortOrder: 23,
    isPublished: true,
    archived: false,
  },
  {
    id: 'srv_res_robotics',
    slug: 'robotics-iot-solutions',
    divisionId: 'research-innovation',
    title: 'Robotics & IoT Solutions',
    audience: 'Students, institutions, technology enthusiasts and innovators.',
    summary:
      'Explore robotics, embedded systems, connected devices and intelligent automation.',
    whatItInvolves:
      'Hands-on hardware-software exploration involving microcontrollers, sensor readings, embedded control loops, and educational IoT concepts.',
    focusAreas: ['Arduino', 'Sensors', 'Microcontrollers', 'Robotics', 'IoT applications', 'Automation prototypes'],
    benefits: [
      'Bridges programming logic with tangible physical computing systems.',
      'Encourages curiosity around sensors, feedback, and connected automation.',
      'Supports structured prototype exploration in academic and innovation settings.',
    ],
    deliverables: ['Sensor & Arduino exploration', 'Robotics prototypes', 'IoT workflows'],
    ctaLabel: 'Discuss Your Project',
    ctaHref: '/services/research-innovation/robotics-iot-solutions',
    sortOrder: 24,
    isPublished: true,
    archived: false,
  },
  {
    id: 'srv_res_rd',
    slug: 'research-development',
    divisionId: 'research-innovation',
    title: 'Research & Development',
    audience: 'Students, researchers, institutions and organisations.',
    summary:
      'Explore emerging ideas and technologies through structured investigation, experimentation and development.',
    whatItInvolves:
      'Systematic literature exploration, technical feasibility assessments, controlled experiments, and documented findings on practical challenges.',
    focusAreas: [
      'Applied research',
      'Technology exploration',
      'Feasibility studies',
      'Experimental development',
      'Problem-solving',
    ],
    benefits: [
      'Encourages disciplined, evidence-based exploration before full-scale builds.',
      'Documents technical trade-offs, limitations, and validated learnings clearly.',
      'Connects curious learners and institutions with structured R&D inquiry.',
    ],
    deliverables: ['Feasibility studies', 'Structured experimentation', 'Technical documentation'],
    ctaLabel: 'Explore Collaboration',
    ctaHref: '/services/research-innovation/research-development',
    sortOrder: 25,
    isPublished: true,
    archived: false,
  },
  {
    id: 'srv_res_prototype',
    slug: 'prototype-design-testing',
    divisionId: 'research-innovation',
    title: 'Prototype Design & Testing',
    audience: 'Students, innovators, startups and project teams.',
    summary:
      'Explore the process of transforming concepts into functional prototypes through development and evaluation.',
    whatItInvolves:
      'Iterative concept sketching, functional proof-of-concept creation, usability testing, and structured evaluation of early technical builds.',
    focusAreas: [
      'Concept design',
      'Prototype development',
      'Testing',
      'Evaluation',
      'Iterative improvement',
    ],
    benefits: [
      'Validates core assumptions early through tangible, testable models.',
      'Highlights design improvements through practical evaluation cycles.',
      'Prepares teams to communicate project viability clearly.',
    ],
    deliverables: ['Concept prototypes', 'Testing & evaluation notes', 'Iterative refinements'],
    ctaLabel: 'Share Your Idea',
    ctaHref: '/services/research-innovation/prototype-design-testing',
    sortOrder: 26,
    isPublished: true,
    archived: false,
  },
  {
    id: 'srv_res_edapps',
    slug: 'educational-applications',
    divisionId: 'research-innovation',
    title: 'Educational Applications',
    audience: 'Schools, colleges, educators and learners.',
    summary:
      'Explore interactive digital applications designed to improve learning experiences and educational engagement.',
    whatItInvolves:
      'Designing and experimenting with interactive visualisers, subject simulators, self-check quizzes, and intuitive digital learning interfaces.',
    focusAreas: [
      'Learning applications',
      'Interactive simulations',
      'Educational games',
      'Assessments',
      'Digital learning tools',
    ],
    benefits: [
      'Helps learners explore abstract concepts through visual interaction.',
      'Supports concept practice alongside classroom instruction.',
      'Accessible across standard desktop and mobile web browsers.',
    ],
    deliverables: ['Interactive simulations', 'Assessment tools', 'Digital learning aids'],
    ctaLabel: 'Explore Collaboration',
    ctaHref: '/services/research-innovation/educational-applications',
    sortOrder: 27,
    isPublished: true,
    archived: false,
  },
  {
    id: 'srv_res_resources',
    slug: 'digital-learning-resources',
    divisionId: 'research-innovation',
    title: 'Digital Learning Resources',
    audience: 'Students, educators and institutions.',
    summary:
      'Explore structured educational materials and technology-supported learning content.',
    whatItInvolves:
      'Preparing well-structured study guides, visual slide decks, guided worksheets, assessment banks, and reference notes across foundational technical topics.',
    focusAreas: [
      'Study materials',
      'Presentations',
      'Worksheets',
      'Interactive content',
      'Assessments',
      'Educational videos',
    ],
    benefits: [
      'Supports organised self-study and consistent classroom delivery.',
      'Breaks down complex technical principles into clear, step-by-step explanations.',
      'Reduces preparation overhead for educators and academic coordinators.',
    ],
    deliverables: ['Study guides & worksheets', 'Presentations', 'Assessments & reference notes'],
    ctaLabel: 'Explore Collaboration',
    ctaHref: '/services/research-innovation/digital-learning-resources',
    sortOrder: 28,
    isPublished: true,
    archived: false,
  },
  {
    id: 'srv_res_projects',
    slug: 'technology-innovation-projects',
    divisionId: 'research-innovation',
    title: 'Technology Innovation Projects',
    audience: 'Students, institutions, innovators and technology enthusiasts.',
    summary:
      'Explore practical projects that encourage creativity, experimentation and meaningful application of technology.',
    whatItInvolves:
      'Hands-on exploration across AI, software utilities, robotics, and educational automation tackling practical everyday challenges.',
    focusAreas: [
      'AI projects',
      'Software projects',
      'Robotics',
      'Automation',
      'Educational innovation',
      'Real-world problem-solving',
    ],
    benefits: [
      'Cultivates creative technical confidence and collaborative problem-solving.',
      'Connects academic learning with real-world practical experimentation.',
      'Encourages thoughtful documentation and responsible implementation.',
    ],
    deliverables: ['Applied AI & software projects', 'Robotics & automation builds', 'Project documentation'],
    ctaLabel: 'Discuss Your Project',
    ctaHref: '/services/research-innovation/technology-innovation-projects',
    sortOrder: 29,
    isPublished: true,
    archived: false,
  },
];

export const DEFAULT_CORE_VALUES: string[] = DEFAULT_CORE_VALUES_DETAILED.map((v) => v.title);

const LEGACY_PLACEHOLDER_PHONES = new Set([
  '+91 9618611522',
  '9618611522',
  '+919618611522',
  '+91 6281738986',
  '6281738986',
  '+916281738986',
]);

const LEGACY_PLACEHOLDER_EMAILS = new Set([
  'hello.pragathiai@gmail.com',
  'support@pragathiai.com',
  'admissions@pragathiai.com',
]);

function normalizePhoneField(val: string | undefined, fallback: string): string {
  const trimmed = String(val || '').trim();
  if (!trimmed || LEGACY_PLACEHOLDER_PHONES.has(trimmed)) {
    return fallback;
  }
  return trimmed;
}

export function resolveCorporateCatalog(rawCatalog?: CorporateServiceItem[] | null): CorporateServiceItem[] {
  const existing = Array.isArray(rawCatalog) ? rawCatalog : [];
  const bySlug = new Map<string, CorporateServiceItem>();
  for (const item of existing) {
    if (item && (item.slug || item.id)) {
      bySlug.set(item.slug || item.id, item);
    }
  }

  // Merge all 29 authoritative corporate services so they are immediately present and individually manageable by Admin
  const merged: CorporateServiceItem[] = CORPORATE_SERVICES_SEED.map((seed) => {
    const override = bySlug.get(seed.slug || seed.id) || bySlug.get(seed.id);
    if (override) {
      bySlug.delete(override.slug || override.id);
      return {
        ...seed,
        ...override,
        slug: override.slug || seed.slug,
        divisionId: override.divisionId || seed.divisionId,
        focusAreas:
          Array.isArray(override.focusAreas) && override.focusAreas.length > 0
            ? override.focusAreas
            : seed.focusAreas,
        benefits:
          Array.isArray(override.benefits) && override.benefits.length > 0
            ? override.benefits
            : seed.benefits,
        whatItInvolves: override.whatItInvolves || seed.whatItInvolves,
      };
    }
    return seed;
  });

  // Include any additional Admin-created custom services cleanly
  for (const extra of Array.from(bySlug.values())) {
    if (extra.id.startsWith('srv_school_ai_lab') || extra.id.startsWith('srv_online_courses') || extra.id.startsWith('srv_corporate_upskilling') || extra.id.startsWith('srv_internships_mentorship')) {
      continue; // Exclude superseded old 4 placeholder items unless explicitly published
    }
    merged.push(extra);
  }

  return merged.sort((a, b) => (a.sortOrder || 999) - (b.sortOrder || 999));
}

export function resolveCorporateDivisions(rawDivisions?: CorporateDivisionItem[] | null): CorporateDivisionItem[] {
  const existing = Array.isArray(rawDivisions) ? rawDivisions : [];
  const byId = new Map<string, CorporateDivisionItem>();
  for (const d of existing) {
    if (d?.id) byId.set(d.id, d);
  }
  return DEFAULT_DIVISIONS.map((seed) => ({
    ...seed,
    ...(byId.get(seed.id) || {}),
  })).sort((a, b) => a.sortOrder - b.sortOrder);
}

export function getDivisionBySlug(slug: string, customDivisions?: CorporateDivisionItem[] | null) {
  const list = resolveCorporateDivisions(customDivisions);
  return list.find((d) => d.slug === slug || d.id === slug) || null;
}

export function getServiceBySlugs(
  divisionSlug: string,
  serviceSlug: string,
  catalog?: CorporateServiceItem[] | null
) {
  const list = resolveCorporateCatalog(catalog);
  return (
    list.find(
      (s) =>
        (s.divisionId === divisionSlug) &&
        (s.slug === serviceSlug || s.id === serviceSlug) &&
        s.isPublished !== false &&
        !s.archived
    ) || null
  );
}

export function getWhatsAppServiceHref(serviceName: string, phoneNumber?: string): string {
  const digits = (phoneNumber || COMPANY_IDENTITY.officialPhone).replace(/\D/g, '');
  const waNum = digits.length === 10 ? `91${digits}` : digits;
  const text = `Hello Pragathi Learnspaces, I am interested in ${serviceName} and would like to discuss my requirements.`;
  return `https://wa.me/${waNum}?text=${encodeURIComponent(text)}`;
}

/**
 * Resolves verified official PRAGATHI LEARNSPACES PRIVATE LIMITED company settings cleanly
 * while preserving Admin customizations and keeping backend integration secrets untouched.
 */
export function resolveCompanySettings(raw?: Partial<WebsiteSettings> | null): WebsiteSettings {
  const s = (raw || {}) as Partial<WebsiteSettings>;
  const rawEmail = String(s.email || '').trim();
  const resolvedEmail =
    !rawEmail || LEGACY_PLACEHOLDER_EMAILS.has(rawEmail.toLowerCase())
      ? COMPANY_IDENTITY.officialEmail
      : rawEmail;

  const rawHeading = String(s.heroHeading || '').trim();
  const resolvedHeroHeading =
    !rawHeading ||
    rawHeading.toUpperCase() === 'PRAGATHI AI' ||
    rawHeading === 'Pragathi Learnspaces'
      ? COMPANY_IDENTITY.heroHeading
      : rawHeading;

  const rawTagline = String(s.tagline || '').trim();
  const resolvedTagline =
    !rawTagline || rawTagline === 'Empowering Students for the AI-Powered Future'
      ? COMPANY_IDENTITY.tagline
      : rawTagline;

  const rawHeroTagline = String(s.heroTagline || '').trim();
  const resolvedHeroTagline =
    !rawHeroTagline || rawHeroTagline === 'Empowering Students for the AI-Powered Future'
      ? COMPANY_IDENTITY.tagline
      : rawHeroTagline;

  const rawHeroDesc = String(s.heroDescription || '').trim();
  const resolvedHeroDesc =
    !rawHeroDesc || /Discover the exciting world/i.test(rawHeroDesc) || /structured learning, interactive/i.test(rawHeroDesc)
      ? COMPANY_IDENTITY.heroDescription
      : rawHeroDesc;

  const rawProgramName = String(s.programName || '').trim();
  const resolvedProgramName =
    !rawProgramName || /pragathi ai foundation/i.test(rawProgramName)
      ? COMPANY_IDENTITY.programName
      : rawProgramName;

  const rawAbout = String(s.aboutOverview || '').trim();
  const resolvedAbout =
    !rawAbout || /^PRAGATHI AI\b/i.test(rawAbout) ? WHO_WE_ARE_TEXT : rawAbout;

  const rawSecPhone = String(s.phoneSecondary || '').trim();
  const resolvedSecPhone =
    !s.showAdditionalContacts && LEGACY_PLACEHOLDER_PHONES.has(rawSecPhone) ? '' : rawSecPhone;

  const journeyList: CompanyMilestone[] =
    Array.isArray(s.companyJourney) && s.companyJourney.length >= 4
      ? s.companyJourney
      : DEFAULT_COMPANY_JOURNEY;

  const coreDetailed: CoreValueItem[] =
    Array.isArray(s.coreValuesDetailed) && s.coreValuesDetailed.length > 0
      ? s.coreValuesDetailed
      : DEFAULT_CORE_VALUES_DETAILED;

  return {
    websiteName: s.websiteName || COMPANY_IDENTITY.legalName,
    legalName: s.legalName || COMPANY_IDENTITY.legalName,
    brandName: s.brandName || COMPANY_IDENTITY.brandName,
    programName: resolvedProgramName,
    tagline: resolvedTagline,
    cin: s.cin || COMPANY_IDENTITY.cin,
    incorporationDate: s.incorporationDate || COMPANY_IDENTITY.incorporationDate,
    companyType: s.companyType || COMPANY_IDENTITY.companyType,
    registeredOffice: s.registeredOffice || COMPANY_IDENTITY.registeredOffice,
    logoUrl: s.logoUrl || COMPANY_IDENTITY.logoUrl,
    heroHeading: resolvedHeroHeading,
    heroTagline: resolvedHeroTagline,
    heroDescription: resolvedHeroDesc,
    phonePrimary: normalizePhoneField(s.phonePrimary, COMPANY_IDENTITY.officialPhone),
    phoneSecondary: resolvedSecPhone,
    additionalPhones:
      Array.isArray(s.additionalPhones) && s.additionalPhones.length > 0
        ? s.additionalPhones
        : [...COMPANY_IDENTITY.additionalPhones],
    showAdditionalContacts: s.showAdditionalContacts !== false,
    email: resolvedEmail,
    instagramHandle: s.instagramHandle && s.instagramHandle !== '@pragathi_ai' ? s.instagramHandle : '',
    instagramUrl: s.instagramUrl && !s.instagramUrl.includes('pragathi_ai') ? s.instagramUrl : '',
    linkedinUrl: s.linkedinUrl || '',
    whoWeAre: s.whoWeAre || WHO_WE_ARE_TEXT,
    aboutOverview: resolvedAbout,
    missionStatement:
      s.missionStatement && !s.missionStatement.includes('Artificial Intelligence education accessible, engaging')
        ? s.missionStatement
        : MISSION_TEXT,
    visionStatement:
      s.visionStatement && !s.visionStatement.includes('prepare students for an AI-powered future')
        ? s.visionStatement
        : VISION_TEXT,
    innovationPhilosophy: s.innovationPhilosophy || INNOVATION_TEXT,
    coreValues: coreDetailed.map((v) => v.title),
    coreValuesDetailed: coreDetailed,
    directors:
      Array.isArray(s.directors) && s.directors.length > 0 ? s.directors : DEFAULT_DIRECTORS,
    companyJourney: journeyList,
    corporateDivisions: resolveCorporateDivisions(s.corporateDivisions),
    showHomepageStats: Boolean(s.showHomepageStats),
    privacyNotice: s.privacyNotice || '',
    termsNotice: s.termsNotice || '',
    automationRules: s.automationRules || {
      registrationSubmitted: true,
      registrationAccepted: true,
      registrationRejected: true,
      passwordReset: true,
      paymentConfirmed: true,
      attendanceAlerts: true,
      announcements: true,
      contactEnquiries: true,
      crmFollowups: true,
    },
    whatsappConfig: s.whatsappConfig,
    emailConfig: s.emailConfig,
    gmailConfig: s.gmailConfig,
    updatedAt: s.updatedAt || new Date().toISOString(),
  };
}

export function sanitizeCorporateCatalogForSave(items: CorporateServiceItem[]): CorporateServiceItem[] {
  return items.map((s) => ({
    ...s,
    deliverables:
      Array.isArray(s.deliverables) && s.deliverables.length > 0
        ? s.deliverables
        : (s.focusAreas || []).slice(0, 4),
    updatedAt: new Date().toISOString(),
  }));
}

export function getDivisionLabel(id?: CorporateDivisionId | string): string {
  const found = DEFAULT_DIVISIONS.find((d) => d.id === id);
  return found ? found.name : 'General Enquiries';
}
