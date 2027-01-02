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
    'One listing goes in. The app extracts the role, reads the company’s public pages, and streams a briefing section by section, each with a confidence badge and its sources. Outreach hooks whose citations cannot be matched to a page the run actually fetched are dropped, not shown. The same rule covers the résumé tailoring: it selects and reorders what you have really done and never invents a skill or a number. Models run through one provider interface, so Ollama, OpenAI and Anthropic are interchangeable.',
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
  links: [
    { label: 'Source on GitHub', href: 'https://github.com/essandhu/clarity' },
  ],
  spine: { color: '#34373d', material: 'cloth', accent: false },
};
