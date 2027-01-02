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
    'Sentinel finds routes by itself, learns a threshold for each, and hides content that always changes. It also compares live pages with design images from Figma, Sketch or Penpot.',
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
  pictures: {
    demo: {
      video: '/projects/sentinel/demo',
      card: '/projects/sentinel/card',
      src: '/projects/sentinel/demo.webp',
      width: 1200,
      height: 960,
      alt: 'The dashboard comparing a home page before and after a change. In the second picture the content has moved up.',
      caption:
        'One line of CSS breaks a page. The command line catches it, and the dashboard shows what moved.',
    },
    how: [
      {
        src: '/projects/sentinel/review.webp',
        width: 1169,
        height: 662,
        alt: 'The same page before and after, side by side, with buttons to reject or approve the change.',
        title: 'Before and after',
        caption:
          'Differences are reviewed in a local dashboard, in VS Code, or on the pull request through a GitHub Action.',
      },
      {
        src: '/projects/sentinel/heatmap.webp',
        width: 1169,
        height: 989,
        alt: 'The page in gray, with everything that moved or changed marked in red.',
        title: 'What moved, in red',
        caption:
          'Each difference goes through a pixel comparison, a structural one and a trained classifier, so a deliberate change can be told from a broken layout.',
      },
    ],
  },
  links: [
    { label: 'Source on GitHub', href: 'https://github.com/essandhu/Sentinel' },
  ],
  spine: { color: '#5a3d8a', material: 'cloth', accent: false },
};
