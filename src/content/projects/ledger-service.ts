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
    'Amounts are whole numbers from end to end. Every transfer is a balanced entry that can be reversed but never edited, and the database itself refuses changes to history. A repeated request returns the original answer instead of running again. Property-based tests and tests that run many transfers at once try to break each promise, and a reconciliation job recomputes every balance to detect drift.',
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
  links: [
    {
      label: 'Source on GitHub',
      href: 'https://github.com/essandhu/ledger-service',
    },
  ],
  spine: { color: '#2c4a38', material: 'leather', accent: false },
};
