import type { Skill } from '@/content/skills/schemas';

// A short list rather than a complete one. Within a group, skills appear in
// this order. `years` is optional and left out where it is not known.
export const skills: Skill[] = [
  // Frontend
  {
    id: 'typescript',
    label: 'TypeScript and JavaScript',
    category: 'frontend',
    contextNote: 'Main language across products, libraries and tools.',
    relatedProjectIds: ['atelier', 'twitch-chat-lab', 'sentinel', 'clarity'],
  },
  {
    id: 'react',
    label: 'React',
    category: 'frontend',
    contextNote: 'Component libraries and product interfaces.',
    relatedProjectIds: ['atelier', 'twitch-chat-lab', 'notch', 'synapse-oms'],
  },
  {
    id: 'nextjs',
    label: 'Next.js',
    category: 'frontend',
    relatedProjectIds: ['atelier', 'artisan', 'clarity'],
  },
  {
    id: 'design-systems',
    label: 'Design systems',
    category: 'frontend',
    contextNote: 'Shared components, design tokens and the documentation that goes with them.',
    relatedProjectIds: [],
  },
  {
    id: 'accessibility',
    label: 'Accessibility',
    category: 'frontend',
    contextNote: 'WCAG 2.2 AA, keyboard patterns and screen reader testing.',
    relatedProjectIds: ['atelier'],
  },
  {
    id: 'tailwind',
    label: 'Tailwind CSS',
    category: 'frontend',
    relatedProjectIds: ['atelier', 'twitch-chat-lab', 'synapse-oms'],
  },
  {
    id: 'emotion',
    label: 'Emotion (CSS-in-JS)',
    category: 'frontend',
    relatedProjectIds: [],
  },
  {
    id: 'radix-primitives',
    label: 'Radix Primitives',
    category: 'frontend',
    relatedProjectIds: ['atelier'],
  },
  {
    id: 'zustand',
    label: 'Redux and Zustand',
    category: 'frontend',
    relatedProjectIds: ['atelier', 'twitch-chat-lab', 'synapse-oms'],
  },
  {
    id: 'react-three-fiber',
    label: 'React Three Fiber',
    category: 'frontend',
    contextNote: 'Real-time 3D in the browser, with Three.js.',
    relatedProjectIds: ['atelier'],
  },
  // Backend
  {
    id: 'nodejs',
    label: 'Node.js',
    category: 'backend',
    relatedProjectIds: ['notch', 'sentinel'],
  },
  {
    id: 'python',
    label: 'Python',
    category: 'backend',
    relatedProjectIds: ['synapse-oms'],
  },
  {
    id: 'go',
    label: 'Go',
    category: 'backend',
    contextNote: 'Concurrent services that merge and route live streams.',
    relatedProjectIds: ['twitch-chat-lab', 'synapse-oms'],
  },
  {
    id: 'java',
    label: 'Java and Spring Boot',
    category: 'backend',
    relatedProjectIds: ['ledger-service'],
  },
  {
    id: 'php',
    label: 'PHP',
    category: 'backend',
    relatedProjectIds: [],
  },
  {
    id: 'rest-graphql',
    label: 'REST and GraphQL APIs',
    category: 'backend',
    relatedProjectIds: ['ledger-service', 'notch', 'sentinel'],
  },
  {
    id: 'sql',
    label: 'SQL',
    category: 'backend',
    relatedProjectIds: ['notch', 'synapse-oms', 'ledger-service'],
  },
  {
    id: 'kafka',
    label: 'Kafka and gRPC',
    category: 'backend',
    contextNote: 'Order events and risk checks between services.',
    relatedProjectIds: ['synapse-oms'],
  },
  {
    id: 'llm',
    label: 'LLM integration',
    category: 'backend',
    contextNote: 'Streaming answers that cite their sources, with local or hosted models.',
    relatedProjectIds: ['artisan', 'clarity'],
  },
  // Tooling
  {
    id: 'playwright',
    label: 'Playwright',
    category: 'tooling',
    relatedProjectIds: ['atelier', 'sentinel'],
  },
  {
    id: 'vitest',
    label: 'Vitest and Jest',
    category: 'tooling',
    relatedProjectIds: ['atelier', 'clarity', 'twitch-chat-lab'],
  },
  {
    id: 'storybook-figma',
    label: 'Storybook and Figma',
    category: 'tooling',
    contextNote: 'Component documentation and handover with designers.',
    relatedProjectIds: ['sentinel'],
  },
  {
    id: 'docker',
    label: 'Docker and Kubernetes',
    category: 'tooling',
    relatedProjectIds: ['artisan', 'synapse-oms', 'ledger-service'],
  },
  {
    id: 'github-actions',
    label: 'GitHub Actions and GitLab CI/CD',
    category: 'tooling',
    relatedProjectIds: ['atelier', 'sentinel', 'ledger-service'],
  },
  {
    id: 'cloud',
    label: 'AWS and Google Cloud',
    category: 'tooling',
    relatedProjectIds: ['ledger-service', 'notch'],
  },
  {
    id: 'splunk',
    label: 'Splunk',
    category: 'tooling',
    contextNote: 'Finding and fixing problems in production.',
    relatedProjectIds: [],
  },
  {
    id: 'git',
    label: 'Git',
    category: 'tooling',
    relatedProjectIds: [],
  },
  {
    id: 'claude-code',
    label: 'Claude Code',
    category: 'tooling',
    contextNote: 'AI agents for building, testing and review.',
    relatedProjectIds: ['atelier', 'notch'],
  },
];
