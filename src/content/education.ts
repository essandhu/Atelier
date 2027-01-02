export interface Credential {
  id: string;
  title: string;
  issuer: string;
  /** Shown as written, such as a range of dates, a year or "In progress". */
  when: string;
}

export const education: Credential[] = [
  {
    id: 'ut-dallas',
    title: 'Bachelor of Science in Computer Science',
    issuer: 'The University of Texas at Dallas',
    when: '2020-08 – 2024-05',
  },
];

export const certifications: Credential[] = [
  {
    id: 'dhs-trusted-tester',
    title: 'DHS Trusted Tester',
    issuer: 'Section 508 Conformance Testing',
    when: '2026',
  },
  {
    id: 'google-cloud-developer',
    title: 'Cloud Developer',
    issuer: 'Google Cloud Skills',
    when: '2024',
  },
  {
    id: 'aws-developer-associate',
    title: 'AWS Certified Developer – Associate',
    issuer: 'Amazon Web Services',
    when: 'In progress',
  },
];
