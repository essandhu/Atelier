import type { ExperienceEntry } from '@/content/experience/schemas';

export const paycomExperience: ExperienceEntry = {
  id: 'paycom',
  company: 'Paycom',
  title: 'Software Developer',
  start: '2024-11',
  end: '2026-02',
  summary:
    'Built and maintained the shared design system used by product teams across the company, and worked with those teams on the features they built with it.',
  highlights: [
    'Redesigned the high-traffic employee landing page in React, with navigation and widgets suited to each role, cutting load times by up to 80% for the largest client accounts.',
    'Built 100+ reusable React and TypeScript components used by 1,300+ developers across 50+ product teams, and owned several of the most complex.',
    'Built and maintained PHP REST endpoints as the landing page moved out of the monolith into its own service, containerized with Docker and deployed on Kubernetes.',
    'Moved the component library off runtime CSS-in-JS in a redesign of how every component is styled, cutting the JavaScript bundle by about 40%.',
    'Designed and built a scheduling assistant with drag-and-drop placement and logic that rearranges overlapping events.',
    'Resolved dozens of accessibility audit findings, and added automated accessibility checks to merge requests.',
    'Released features weekly through GitLab CI/CD behind feature flags, and resolved production issues using Splunk.',
  ],
};
