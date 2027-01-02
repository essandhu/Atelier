import type { RepositoryFacts } from '@/data/github/types';

// Month and year, in UTC, so the server and every visitor agree.
const MONTH = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

/** The facts worth showing, as labels and values. No stars is not a fact. */
export const describeRepository = ({
  updatedAt,
  languages,
  stars,
}: RepositoryFacts): Array<{ label: string; value: string }> => [
  ...(updatedAt
    ? [{ label: 'Last updated', value: MONTH.format(new Date(updatedAt)) }]
    : []),
  ...(languages.length > 0
    ? [
        {
          label: languages.length === 1 ? 'Language' : 'Languages',
          value: languages
            .map(({ name, percent }) => `${name} ${percent}%`)
            .join(', '),
        },
      ]
    : []),
  ...(stars > 0 ? [{ label: 'Stars', value: stars.toLocaleString('en-US') }] : []),
];
