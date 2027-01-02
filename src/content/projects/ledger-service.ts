import type { Project } from '@/content/projects/schemas';

export const ledgerServiceProject: Project = {
  id: 'ledger-service',
  title: 'Ledger Service',
  summary:
    'A double-entry ledger API in Java and Spring Boot. It makes seventeen promises about the money it records, and each one is proven by an automated test.',
  role: 'Author, sole contributor.',
  problem:
    'Money code tends to fail quietly: rounding loses cents, a retried request charges twice, and two transfers at once overdraw an account. Most of these only show up when the books no longer match.',
  approach:
    'Amounts are whole numbers from end to end. Property-based tests and tests that run many transfers at once try to break each promise.',
  stack: [
    'Java 21',
    'Spring Boot',
    'PostgreSQL',
    'Keycloak',
    'OpenAPI',
    'AWS Lambda',
    'Docker',
    'GitHub Actions',
  ],
  outcome:
    'Seventeen numbered guarantees, each named in the tests that prove it, including balanced entries, no lost updates and no overdrafts under concurrent load. It has been deployed on AWS Lambda behind Amazon API Gateway.',
  screenshots: [],
  pictures: {
    demo: {
      video: '/projects/ledger-service/demo',
      card: '/projects/ledger-service/card',
      src: '/projects/ledger-service/demo.webp',
      width: 1200,
      height: 960,
      alt: 'The console showing an account with a balance of 1,487.00 euros and the three postings that add up to it.',
      caption:
        'Made-up accounts. Editing history is denied. A balance changed behind the ledger’s back is found by the next check.',
    },
    how: [
      {
        src: '/projects/ledger-service/tour.webp',
        width: 1400,
        height: 590,
        alt: 'Output of a script that calls the API. Unbalanced entries, overdrafts, edits to history and a second reversal are all refused.',
        title: 'What it refuses',
        caption:
          'Every transfer is a balanced entry that can be reversed but never edited, and the database itself refuses changes to history. A repeated request returns the original answer instead of running again.',
      },
      {
        src: '/projects/ledger-service/drift.webp',
        width: 1400,
        height: 725,
        alt: 'A reconciliation run marked Drift: one of three accounts has a stored balance that is 700 cents away from what its postings add up to.',
        title: 'Seven euros out of place',
        caption:
          'A reconciliation job recomputes every balance to detect drift.',
      },
    ],
  },
  links: [
    {
      label: 'Source on GitHub',
      href: 'https://github.com/essandhu/ledger-service',
    },
  ],
  spine: { color: '#2c4a38', material: 'leather', accent: false },
};
