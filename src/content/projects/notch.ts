import type { Project } from '@/content/projects/schemas';

export const notchProject: Project = {
  id: 'notch',
  title: 'Notch',
  summary:
    'A note-taking app for video and audio. Upload a recording and get a transcript and timestamped notes that follow along as it plays.',
  role: 'Author, sole contributor.',
  problem:
    'Notes taken from a video lose their place in it. Finding the moment behind a note later means scrubbing through the whole recording again.',
  approach:
    'Every note keeps its timestamp, and the transcript scrolls in step with playback. AI transcription turns an upload into a first set of notes to edit. Full-text search, tags and export work across web and mobile layouts. It runs on Google Cloud with Firebase and serverless functions, a Node.js REST API, PostgreSQL and Stripe payments.',
  stack: [
    'React',
    'TypeScript',
    'Node.js',
    'PostgreSQL',
    'Google Cloud',
    'Firebase',
    'Stripe',
    'AI transcription',
  ],
  outcome:
    'Live at notchnotes.net, and improved from the feedback of the people using it.',
  screenshots: [],
  links: [{ label: 'Visit Notch', href: 'https://notchnotes.net' }],
  spine: { color: '#37677c', material: 'cloth', accent: false },
};
