import type { Project } from '@/content/projects/schemas';

export const synapseOmsProject: Project = {
  id: 'synapse-oms',
  title: 'SynapseOMS',
  summary:
    'An open-source trading terminal for people who trade both equities and crypto. Orders, positions and risk sit in one dashboard, and it runs entirely on your own machine.',
  role: 'Author, architect, sole contributor.',
  problem:
    'Professional terminals cost thousands a year, and retail tools cover only half of a mixed portfolio. Hosted platforms also keep your keys, orders and strategies on someone else’s servers.',
  approach:
    'A Go gateway takes each order and asks a Python risk engine over gRPC whether it may go through, checking value at risk, concentration and cash. A separate Python service scores venues with XGBoost, and Kafka carries order events between the parts. The React dashboard updates over WebSocket. New exchanges plug in behind one interface, with Alpaca, Binance and a simulated exchange included. Credentials are encrypted at rest with Argon2id and AES-256-GCM.',
  stack: [
    'Go',
    'Python',
    'React',
    'TypeScript',
    'Kafka',
    'PostgreSQL',
    'Redis',
    'gRPC',
    'XGBoost',
    'Docker',
  ],
  outcome:
    'One Docker Compose command starts the whole system with a simulated exchange, so it can be tried without any account or key. Includes cross-asset risk views and AI analysis of completed trades.',
  screenshots: [],
  links: [
    {
      label: 'Source on GitHub',
      href: 'https://github.com/essandhu/SynapseOMS',
    },
  ],
  spine: { color: '#1d2a3a', material: 'paper', accent: false },
};
