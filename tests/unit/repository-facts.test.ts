import { describe, expect, it, vi } from 'vitest';
import {
  findRepositoryFacts,
  toRepositoryFacts,
} from '@/data/github/transform';
import type {
  RepositoryFacts,
  UserRepositoriesResponse,
} from '@/data/github/types';
import { loadProjects, withRepositoryFacts } from '@/data/loaders/projects';
import { describeRepository } from '@/ui/repository-facts';
import { GITHUB_MOCK_SNAPSHOT } from '../e2e/fixtures/github-mock';

vi.mock('server-only', () => ({}));

const facts = (over: Partial<RepositoryFacts> = {}): RepositoryFacts => ({
  nameWithOwner: 'essandhu/Atelier',
  updatedAt: '2026-12-31T23:30:00Z',
  languages: [{ name: 'TypeScript', percent: 90 }],
  stars: 0,
  ...over,
});

type Node = NonNullable<
  UserRepositoriesResponse['user']
>['repositories']['nodes'][number];

const respond = (over: Partial<Node>): UserRepositoriesResponse => ({
  user: {
    repositories: {
      nodes: [
        {
          nameWithOwner: 'a/b',
          stargazerCount: 3,
          pushedAt: '2026-05-01T00:00:00Z',
          defaultBranchRef: { target: { committedDate: '2026-04-01T00:00:00Z' } },
          languages: { totalSize: 0, edges: [] },
          ...over,
        },
      ],
    },
  },
});

describe('toRepositoryFacts', () => {
  it('dates a repository by its main branch, not by the newest push anywhere', () => {
    expect(toRepositoryFacts(respond({}))[0].updatedAt).toBe(
      '2026-04-01T00:00:00Z',
    );
    expect(
      toRepositoryFacts(respond({ defaultBranchRef: null }))[0].updatedAt,
    ).toBe('2026-05-01T00:00:00Z');
  });

  it('keeps the three largest languages and drops traces', () => {
    const edge = (name: string, size: number) => ({ size, node: { name } });
    const sizes = (...edges: ReturnType<typeof edge>[]) =>
      toRepositoryFacts(
        respond({ languages: { totalSize: 1000, edges } }),
      )[0].languages.map((l) => `${l.name} ${l.percent}`);
    expect(sizes(edge('Go', 984), edge('Shell', 16), edge('Make', 4))).toEqual([
      'Go 98',
      'Shell 2',
    ]);
    expect(
      sizes(edge('A', 400), edge('B', 300), edge('C', 200), edge('D', 100)),
    ).toEqual(['A 40', 'B 30', 'C 20']);
  });

  it('copes with an unknown user', () => {
    expect(toRepositoryFacts({ user: null })).toEqual([]);
  });
});

describe('findRepositoryFacts', () => {
  const find = (href: string) => findRepositoryFacts([{ href }], [facts()]);

  it('matches the linked repository, whatever its capitals', () => {
    expect(find('https://github.com/essandhu/atelier')).toBeDefined();
    expect(find('https://github.com/essandhu/Atelier/')).toBeDefined();
  });

  it('ignores other links and other repositories', () => {
    expect(find('https://notchnotes.net')).toBeUndefined();
    expect(find('https://github.com/essandhu/atelier-two')).toBeUndefined();
    expect(find('https://github.com/essandhu/atelier/issues')).toBeUndefined();
  });
});

describe('withRepositoryFacts', () => {
  it('adds facts to projects with a public repository, and only to those', () => {
    const projects = withRepositoryFacts(loadProjects(), GITHUB_MOCK_SNAPSHOT);
    const github = (id: string) => projects.find((p) => p.id === id)?.github;
    expect(github('atelier')?.stars).toBe(12);
    expect(github('notch')).toBeUndefined();
  });

  it('leaves every project as written when GitHub is unavailable', () => {
    const projects = withRepositoryFacts(loadProjects(), null);
    expect(projects.every((p) => p.github === undefined)).toBe(true);
  });
});

describe('describeRepository', () => {
  it('gives the month in UTC and leaves out a count of no stars', () => {
    expect(describeRepository(facts())).toEqual([
      { label: 'Last updated', value: 'December 2026' },
      { label: 'Language', value: 'TypeScript 90%' },
    ]);
  });

  it('shows stars once there are some', () => {
    expect(describeRepository(facts({ stars: 1200 })).at(-1)).toEqual({
      label: 'Stars',
      value: '1,200',
    });
  });

  it('has nothing to say about an empty repository', () => {
    expect(describeRepository(facts({ updatedAt: null, languages: [] }))).toEqual(
      [],
    );
  });
});
