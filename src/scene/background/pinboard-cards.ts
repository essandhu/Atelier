import type { ActivityStats } from '@/data/github/types';

// Session-storage key: per-tab hashes of the last-shown stats, bucketed by
// card kind. See `buildPulseSet` / `hashActivityStats` for the comparison
// semantics. Distinct from the events-feed key (`atelier.lastSeenEventIds`)
// so a visitor clearing one feed's pulse state doesn't wipe the other.
export const PINBOARD_PULSE_STORAGE_KEY = 'atelier:pinboard:last-stats';

export type PinboardCardKind = 'commits' | 'streak' | 'prs' | 'heatmap';

export interface PinboardCardModel {
  kind: PinboardCardKind;
  // Primary typography — single number or short token. String so we can
  // render "5" and "15K" through the same component.
  value: string;
  // Small-caps label under the number.
  label: string;
  // Optional muted subtitle (e.g. "longest 21" for the streak card).
  subtitle?: string;
  // Screen-reader + hover tooltip text.
  tooltip: string;
  /** Which side of the board's middle it is on: right and up are 1. */
  side: [-1 | 1, -1 | 1];
}

export const buildPinboardCards = (
  stats: ActivityStats,
): PinboardCardModel[] => [
  {
    kind: 'commits',
    value: String(stats.commits90d),
    label: 'commits in 90 days',
    tooltip: `${stats.commits90d} commits in 90 days`,
    side: [-1, 1],
  },
  {
    kind: 'streak',
    value: String(stats.currentStreakDays),
    label: 'day streak',
    subtitle: `longest ${stats.longestStreakDays}`,
    tooltip: `${stats.currentStreakDays} day streak (longest ${stats.longestStreakDays})`,
    side: [1, 1],
  },
  {
    kind: 'prs',
    value: String(stats.prsMerged90d),
    label: 'PRs merged in 90 days',
    tooltip: `${stats.prsMerged90d} PRs merged in 90 days`,
    side: [-1, -1],
  },
  {
    kind: 'heatmap',
    value: '',
    label: 'contributions, last 90 days',
    tooltip: 'Contribution heatmap — last 90 days',
    side: [1, -1],
  },
];

// Lightweight hash — a deterministic string of the numeric stats pulled
// by each card. Not cryptographic; we just need equality. Using a
// colon-joined primitive string keeps the session-storage payload small
// and JSON-safe.
export const hashActivityStats = (stats: ActivityStats): string =>
  [
    stats.commits90d,
    stats.prsMerged90d,
    stats.currentStreakDays,
    stats.longestStreakDays,
    stats.publicRepos,
    stats.topRepo?.nameWithOwner ?? '-',
    stats.topRepo?.stars ?? 0,
  ].join(':');

// Per-card hash — only the fields that card actually renders. Changes to
// unrelated fields (e.g. topRepo churn) shouldn't pulse the commits card.
const cardHash = (
  kind: PinboardCardKind,
  stats: ActivityStats,
): string => {
  switch (kind) {
    case 'commits':
      return `c:${stats.commits90d}`;
    case 'streak':
      return `s:${stats.currentStreakDays}:${stats.longestStreakDays}`;
    case 'prs':
      return `p:${stats.prsMerged90d}`;
    case 'heatmap':
      // Heatmap is driven by the contributions array, not ActivityStats;
      // we pulse it whenever commits90d changes as a coarse proxy.
      return `h:${stats.commits90d}`;
  }
};

type PerKindHash = Record<PinboardCardKind, string>;

const readStoredHashes = (
  storage: Pick<Storage, 'getItem'> | null,
): PerKindHash | null => {
  if (!storage) return null;
  const raw = storage.getItem(PINBOARD_PULSE_STORAGE_KEY);
  if (raw === null) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') return parsed as PerKindHash;
  } catch {
    /* corrupted entry falls through to "first visit" */
  }
  return null;
};

const writeStoredHashes = (
  storage: Pick<Storage, 'setItem'> | null,
  hashes: PerKindHash,
): void => {
  storage?.setItem(PINBOARD_PULSE_STORAGE_KEY, JSON.stringify(hashes));
};

// Pure pulse resolver. Returns the set of card kinds whose per-card hash
// differs from the last stored value; first-visit (no key) returns an
// empty set and silently seeds storage so subsequent visits compare
// against today's baseline. Mirrors the `diffNewEventIds` semantics used
// by the events feed so the two systems feel coherent.
export const resolvePulseKinds = (
  stats: ActivityStats,
  storage: Pick<Storage, 'getItem' | 'setItem'> | null,
): Set<PinboardCardKind> => {
  const current: PerKindHash = {
    commits: cardHash('commits', stats),
    streak: cardHash('streak', stats),
    prs: cardHash('prs', stats),
    heatmap: cardHash('heatmap', stats),
  };
  const stored = readStoredHashes(storage);
  if (stored === null) {
    writeStoredHashes(storage, current);
    return new Set();
  }
  const changed = new Set<PinboardCardKind>();
  (Object.keys(current) as PinboardCardKind[]).forEach((kind) => {
    if (stored[kind] !== current[kind]) changed.add(kind);
  });
  if (changed.size > 0) writeStoredHashes(storage, current);
  return changed;
};

export const safeSessionStorage = (): Storage | null => {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
};
