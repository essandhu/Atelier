export interface ContributionDay {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface ActivityEvent {
  id: string;
  at: string;
  repo: string;
  kind: 'commit' | 'pr_opened' | 'pr_merged' | 'issue' | 'release';
  title: string;
  url: string;
}

// What GitHub knows about a project's repository. Everything else on a project
// page is written by hand in `src/content/projects`.
export interface RepositoryFacts {
  nameWithOwner: string;
  // The newest commit on the main branch.
  updatedAt: string | null;
  // Largest first, as whole percentages of the code.
  languages: Array<{ name: string; percent: number }>;
  stars: number;
}

export interface GithubSnapshot {
  fetchedAt: string;
  username: string;
  contributions: ContributionDay[];
  events: ActivityEvent[];
  // Stable redirect — https://avatars.githubusercontent.com/{username}?size=460. Renders
  // in the GitHub frame on the wall (§5.11). The local public/scene/avatar.jpg
  // fetched at build/ISR time is the primary texture; this URL is the
  // runtime failover if the local JPEG is missing.
  avatarUrl: string;
  // Max-stargazer repo for the owner, derived at snapshot time from
  // `UserActivityResponse.user.repositories.nodes`. Surfaces on the
  // Pinboard "top repo" card (§5.11). Null when the owner has no public
  // repositories or the fixture/offline path carries no repo info.
  topRepo: { nameWithOwner: string; stars: number } | null;
  // Public repository count for the owner — pulled from
  // `UserActivityResponse.user.repositories.totalCount`, not from
  // `nodes.length` (which is capped by pagination).
  publicRepos: number;
  // The owner's public repositories. Empty when GitHub could not be asked.
  repositories: RepositoryFacts[];
}

// Derived stats displayed on the wall pinboard (§5.11). Computed by a
// pure transform from a GithubSnapshot — no additional network I/O.
export interface ActivityStats {
  commits90d: number;
  prsMerged90d: number;
  currentStreakDays: number;
  longestStreakDays: number;
  topRepo: { nameWithOwner: string; stars: number } | null;
  publicRepos: number;
}

export interface UserContributionsResponse {
  user: {
    contributionsCollection: {
      contributionCalendar: {
        weeks: Array<{
          contributionDays: Array<{
            date: string;
            contributionCount: number;
          }>;
        }>;
      };
    };
  } | null;
}

export interface PullRequestNode {
  id: string;
  title: string;
  url: string;
  state: 'OPEN' | 'MERGED' | 'CLOSED';
  createdAt: string;
  mergedAt: string | null;
  repository: { nameWithOwner: string };
}

export interface IssueNode {
  id: string;
  title: string;
  url: string;
  createdAt: string;
  repository: { nameWithOwner: string };
}

export interface ReleaseNode {
  id: string;
  name: string | null;
  tagName: string;
  url: string;
  publishedAt: string | null;
  createdAt: string;
}

export interface RepositoryNode {
  nameWithOwner: string;
  stargazerCount: number;
  releases: { nodes: ReleaseNode[] };
}

export interface UserActivityResponse {
  user: {
    pullRequests: { nodes: PullRequestNode[] };
    issues: { nodes: IssueNode[] };
    // `totalCount` reflects the public repo count for the owner; `nodes`
    // is capped by the paginated `first: N` request. `publicRepos` on
    // ActivityStats reads from `totalCount`, not `nodes.length`.
    repositories: { totalCount: number; nodes: RepositoryNode[] };
  } | null;
}

export interface UserRepositoriesResponse {
  user: {
    repositories: {
      nodes: Array<{
        nameWithOwner: string;
        stargazerCount: number;
        pushedAt: string | null;
        // An empty repository has no main branch yet.
        defaultBranchRef: { target: { committedDate?: string } | null } | null;
        languages: {
          totalSize: number;
          edges: Array<{ size: number; node: { name: string } }>;
        };
      }>;
    };
  } | null;
}
