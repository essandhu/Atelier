import type { Project } from '@/content/projects/schemas';

export const atelierProject: Project = {
  id: 'atelier',
  title: 'Atelier',
  summary:
    'A developer portfolio in the form of a study. Projects are books on the desk, skills are in the card catalogue, and recent GitHub activity is pinned to the wall. It is the site you are looking at now.',
  role: 'Author, sole contributor.',
  problem:
    'Most portfolios are a grid of cards or a reel of demos. They list what someone has made, but say little about how they work or what they care about.',
  approach:
    'The room is a real-time 3D scene in the browser, built with React Three Fiber. The models are made by Blender scripts kept in the repository, and the light is baked for morning, day, evening and night. Each object opens into readable, scrollable text. Everything works by mouse, touch and keyboard, and an optional mode lets you choose and read by moving your head, with the camera picture kept on your device. A plain text edition carries the same content.',
  stack: [
    'Next.js 15',
    'React 19',
    'TypeScript',
    'React Three Fiber',
    'Three.js',
    'Blender',
    'Zustand',
    'Tailwind CSS v4',
    'Radix Primitives',
    'MediaPipe',
    'Zod',
    'Vitest',
    'Playwright',
  ],
  outcome:
    'A working room with keyboard and screen-reader support, reduced-motion handling and a version that needs no JavaScript. Every model is checked against size and structure limits before it ships.',
  screenshots: [],
  links: [
    { label: 'Source on GitHub', href: 'https://github.com/essandhu/atelier' },
  ],
  spine: { color: '#8a3e1f', material: 'leather', accent: true },
};
