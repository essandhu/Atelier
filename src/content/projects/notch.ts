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
    'Google Gemini transcribes an upload and writes a first set of notes to edit. Notebooks keep related videos together, on web and mobile layouts. It runs on Google Cloud with Firebase: notes live in Firestore, and Node.js Cloud Functions handle the AI work and Stripe payments.',
  stack: [
    'React',
    'TypeScript',
    'Node.js',
    'Google Cloud',
    'Firebase',
    'Firestore',
    'Cloud Functions',
    'Google Gemini',
    'Stripe',
  ],
  outcome:
    'Live at notchnotes.net, and improved from the feedback of the people using it.',
  screenshots: [],
  pictures: {
    demo: {
      video: '/projects/notch/demo',
      card: '/projects/notch/card',
      src: '/projects/notch/demo.webp',
      width: 1200,
      height: 960,
      alt: 'A video of a desk at night beside four notes. Each note starts with the time it belongs to, and the one at 1:12 is highlighted.',
      caption:
        'The transcript scrolls in step with playback. A new note keeps its place, and clicking a time jumps back to it. The video and its notes are made up.',
    },
    how: [
      {
        src: '/projects/notch/notes.webp',
        width: 1400,
        height: 907,
        alt: 'A paused video beside its list of notes, with times from 0:08 to 1:12. Two of them have a small AI badge.',
        title: 'Every note keeps its time',
        caption:
          'The note that belongs to the current moment lights up. Notes written by AI carry a badge, and can be edited like your own.',
      },
      {
        src: '/projects/notch/search.webp',
        width: 1248,
        height: 715,
        alt: 'A search for the word window finds three notes in two videos, each with its time and its notebook.',
        title: 'Search across every video',
        caption:
          'Full-text search covers all notes, and each result opens its video at that moment. Notes export to Markdown, plain text, JSON or CSV.',
      },
    ],
  },
  links: [{ label: 'Visit Notch', href: 'https://notchnotes.net' }],
  spine: { color: '#37677c', material: 'cloth', accent: false },
};
