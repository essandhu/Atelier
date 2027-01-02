import type { Project } from '@/content/projects/schemas';

export const artisanProject: Project = {
  id: 'artisan',
  title: 'Artisan',
  summary:
    'A tool that turns a written brief into a pull request, using AI coding agents that work in isolated sandboxes. It runs the checks itself before it opens anything. In progress.',
  role: 'Author, sole contributor.',
  problem:
    'A coding agent saying that its tests pass is not evidence. Agents left to run also spend money without a limit, and often hold credentials they do not need.',
  approach:
    'Each run starts from a brief that a person approves. The agent works in a container with no keys and no open network access, behind a proxy that allows only listed hosts and counts what the model costs. The checks then run again in a clean sandbox. State lives in PostgreSQL, so a restarted server carries on from the last finished step. The web interface shows each run live, with controls to steer, pause or stop it.',
  stack: [
    'TypeScript',
    'Next.js',
    'React',
    'Node.js',
    'PostgreSQL',
    'DBOS',
    'Docker',
    'Claude Agent SDK',
    'Zod',
  ],
  outcome:
    'The first stage is being built: one brief to one checked pull request. Runs can already be started, approved and followed in the browser. Next is the first full run with a real model.',
  screenshots: [],
  links: [
    { label: 'Source on GitHub', href: 'https://github.com/essandhu/artisan' },
  ],
  spine: { color: '#8c4a24', material: 'leather', accent: false },
};
