import type { Project } from '@/content/projects/schemas';

export const twitchChatLabProject: Project = {
  id: 'twitch-chat-lab',
  title: 'Twitch Chat Lab',
  summary:
    'A Twitch chat client built for very busy streams. It stays smooth at more than 1,000 messages a second, charts engagement live, and compares up to three streams side by side.',
  role: 'Author, sole contributor.',
  problem:
    'Chat on a large stream moves faster than anyone can read, and rendering every message slows the browser down. The moments that matter, such as a raid or a wave of questions, scroll past unseen.',
  approach:
    'Only the messages on screen are rendered, so the page stays the same size however long the stream runs. Filters for first-time chatters, subscribers, keywords and sudden bursts can be combined, and a rolling chart marks raids and subscriptions as they happen. Search by meaning runs in a Web Worker with a small model, so chat never leaves the browser. For side-by-side viewing, a Go proxy holds one connection per stream and merges them into one.',
  stack: [
    'React',
    'TypeScript',
    'Zustand',
    'TanStack Virtual',
    'Recharts',
    'Go',
    'WebSockets',
    'Transformers.js',
    'Tailwind CSS',
  ],
  outcome:
    'Each frame of the message list renders in under 16 ms at 1,000 messages a second, and a built-in overlay shows the live numbers. A demo runs without signing in.',
  screenshots: [],
  links: [
    { label: 'Live demo', href: 'https://twitch-chat-lab.vercel.app/?demo=1' },
    {
      label: 'Source on GitHub',
      href: 'https://github.com/essandhu/twitch-chat-lab',
    },
  ],
  spine: { color: '#74283f', material: 'leather', accent: false },
};
