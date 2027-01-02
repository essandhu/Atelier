import type { Project } from '@/content/projects/schemas';

export const sentinelProject: Project = {
  id: 'sentinel',
  title: 'Sentinel',
  summary:
    'An open-source command-line tool that catches unintended visual changes. It captures your pages and components in three browser engines and compares them with approved versions, with no servers to set up.',
  role: 'Author, maintainer.',
  problem:
    'Comparing screenshots pixel by pixel flags every harmless spacing change as a failure. Teams either loosen the threshold until real bugs slip through, or stop running the check.',
  approach:
    'Each difference goes through a pixel comparison, a structural one and a trained classifier, so a deliberate change can be told from a broken layout. Sentinel finds routes by itself, learns a threshold for each, and hides content that always changes. It also compares live pages with design images from Figma, Sketch or Penpot. Differences are reviewed in a local dashboard, in VS Code, or on the pull request through a GitHub Action.',
  stack: [
    'TypeScript',
    'Playwright',
    'SQLite',
    'Drizzle ORM',
    'ONNX Runtime',
    'React',
    'Fastify',
    'GitHub Actions',
  ],
  outcome:
    'The same tool covers local development, continuous integration and review. It captures Storybook, Ladle and Histoire components as well as full pages, in Chromium, Firefox and WebKit.',
  screenshots: [],
  links: [
    { label: 'Source on GitHub', href: 'https://github.com/essandhu/Sentinel' },
  ],
  spine: { color: '#5a3d8a', material: 'cloth', accent: false },
};
