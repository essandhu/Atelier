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
    'The agent works in a container with no keys and no open network access, behind a proxy that allows only listed hosts and counts what the model costs. State lives in PostgreSQL, so a restarted server carries on from the last finished step.',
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
  pictures: {
    demo: {
      video: '/projects/artisan/demo',
      card: '/projects/artisan/card',
      src: '/projects/artisan/demo.webp',
      width: 1200,
      height: 960,
      alt: 'A finished run. A timeline shows when the agent read, edited and ran commands, then the checks passing, under the heading Pull request #1 is open.',
      caption:
        'A practice run with the built-in stand-in agent, sped up: a person approves the brief, the agent works, the checks run, a pull request opens.',
    },
    how: [
      {
        src: '/projects/artisan/brief.webp',
        width: 1400,
        height: 501,
        alt: 'A run waiting for approval, with a field for the budget in dollars, a field for minutes, and the button Approve and start.',
        title: 'Nothing starts without a yes',
        caption:
          'Each run starts from a brief that a person approves, with a limit on money and time.',
      },
      {
        src: '/projects/artisan/done.webp',
        width: 1400,
        height: 478,
        alt: 'Timeline of a finished run: asked, approved, files read and edited, commands run, and the checks marked as passed.',
        title: 'Checked again, somewhere clean',
        caption:
          'The checks run again in a clean sandbox before the pull request opens. The web interface shows each run live, with controls to steer, pause or stop it.',
      },
    ],
  },
  links: [
    { label: 'Source on GitHub', href: 'https://github.com/essandhu/artisan' },
  ],
  spine: { color: '#8c4a24', material: 'leather', accent: false },
};
