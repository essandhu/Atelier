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
    'Only the messages on screen are rendered, so the page stays the same size however long the stream runs. Search by meaning runs in a Web Worker with a small model, so chat never leaves the browser.',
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
  pictures: {
    demo: {
      video: '/projects/twitch-chat-lab/demo',
      card: '/projects/twitch-chat-lab/card',
      src: '/projects/twitch-chat-lab/demo.webp',
      width: 1200,
      height: 960,
      alt: 'The app during a raid: the chart of messages per second jumps from 3 to 10, and the chat beside it is filtered to first-time chatters.',
      caption: 'A raid arrives, and chat is filtered to first-time chatters.',
    },
    how: [
      {
        src: '/projects/twitch-chat-lab/chart.webp',
        width: 1400,
        height: 814,
        alt: 'Line chart of messages per second over 50 seconds. Dashed lines mark a subscription and a raid, after which the line jumps from 4 to 10.',
        title: 'The busy moments, marked',
        caption:
          'Filters for first-time chatters, subscribers, keywords and sudden bursts can be combined, and a rolling chart marks raids and subscriptions as they happen.',
      },
      {
        src: '/projects/twitch-chat-lab/streams.webp',
        width: 1400,
        height: 1169,
        alt: 'Three live chats in columns beside each other, each with its own filters.',
        title: 'Three streams at once',
        caption:
          'For side-by-side viewing, a Go proxy holds one connection per stream and merges them into one.',
      },
    ],
    outcome: {
      src: '/projects/twitch-chat-lab/numbers.webp',
      width: 762,
      height: 437,
      alt: 'The overlay on top of a running chat, showing messages rendered per second, render time, page size, memory and delay.',
    },
  },
  links: [
    { label: 'Live demo', href: 'https://twitch-chat-lab.vercel.app/?demo=1' },
    {
      label: 'Source on GitHub',
      href: 'https://github.com/essandhu/twitch-chat-lab',
    },
  ],
  spine: { color: '#74283f', material: 'leather', accent: false },
};
