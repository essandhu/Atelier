import type { Project } from '@/content/projects/schemas';

export const clarityProject: Project = {
  id: 'clarity',
  title: 'Clarity',
  summary:
    'Paste a job listing and get an interview-ready briefing on the company, with a source cited for every claim. It runs on your own machine, free with a local model or with your own API key.',
  role: 'Author, sole contributor.',
  problem:
    'Researching a company before applying takes an evening, and asking a chatbot instead gives confident answers with no way to tell which ones are true. Many tools also want your résumé and contacts on their servers.',
  approach:
    'Outreach hooks whose citations cannot be matched to a page the run actually fetched are dropped, not shown. Models run through one provider interface, so Ollama, OpenAI and Anthropic are interchangeable.',
  stack: [
    'Next.js',
    'React',
    'TypeScript',
    'AI SDK',
    'Ollama',
    'Zod',
    'Server-Sent Events',
    'Vitest',
  ],
  outcome:
    'A complete run works with no API key at all, from pasted listing to a draft note opened in your own mail client. When a company has little public information, the briefing says so instead of filling the gap.',
  screenshots: [],
  pictures: {
    demo: {
      video: '/projects/clarity/demo',
      card: '/projects/clarity/card',
      src: '/projects/clarity/demo.webp',
      width: 1200,
      height: 960,
      alt: 'A briefing being written. Each section has a badge for how sure it is and names its source, and two say Not found in available sources.',
      caption:
        'A made-up listing becomes a briefing. This plays back a recorded run of a local model, faster than it ran.',
    },
    how: [
      {
        src: '/projects/clarity/sources.webp',
        width: 1330,
        height: 1002,
        alt: 'Three sections of a briefing. Two cite the pasted listing. The one about the tech stack says Not found in available sources.',
        title: 'A source for every claim',
        caption:
          'The app extracts the role, reads the company’s public pages, and streams a briefing section by section, each with a confidence badge and its sources.',
      },
      {
        src: '/projects/clarity/resume.webp',
        width: 1400,
        height: 845,
        alt: 'A tailored résumé with sample data. Three points are ticked and three are left out. None were reworded.',
        title: 'Only what you have done',
        caption:
          'The same rule covers the résumé tailoring: it selects and reorders what you have really done and never invents a skill or a number.',
      },
    ],
  },
  links: [
    { label: 'Source on GitHub', href: 'https://github.com/essandhu/clarity' },
  ],
  spine: { color: '#34373d', material: 'cloth', accent: false },
};
