import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { loadSkills } from '@/data/loaders/projects';
import { groupSkills } from '@/content/skills/grouping';
import { buildPinboardCards } from '@/scene/background/pinboard-cards';
import {
  PINBOARD_CARD_OFFSET,
  PINBOARD_POSITION,
  WALL_PICTURE_POSITIONS,
} from '@/scene/background/positions';
import { weeksOf } from '@/scene/background/printed-cards';
import { DRAWERS, drawerNames } from '@/scene/skills/drawer-labels';
import type { ContributionDay } from '@/data/github/types';

const root = process.cwd();
const propsDir = join(root, 'public/scene/props');

interface Glb {
  extensionsUsed?: string[];
  nodes: { name?: string; translation?: number[] }[];
}

const readGlb = (name: string): Glb => {
  const bytes = readFileSync(join(propsDir, name));
  return JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
};

describe('props', () => {
  it.each(readdirSync(propsDir).filter((f) => f.endsWith('.glb')))(
    '%s is Draco-compressed',
    (file) => {
      expect(readGlb(file).extensionsUsed).toContain(
        'KHR_draco_mesh_compression',
      );
    },
  );

  it('has the pinboard cards where the page puts their text', () => {
    const { nodes } = readGlb('pinboard.glb');
    const stats = {
      commits90d: 1,
      prsMerged90d: 1,
      currentStreakDays: 1,
      longestStreakDays: 1,
      topRepo: null,
      publicRepos: 1,
    };
    for (const { kind, side } of buildPinboardCards(stats)) {
      const card = nodes.find((n) => n.name === `card:${kind}`);
      const pin = nodes.find((n) => n.name === `pin:${kind}`);
      expect(card, kind).toBeDefined();
      expect(pin, kind).toBeDefined();
      // A card turns about its pin, so only sideways do the two agree.
      expect(card!.translation![0]).toBeCloseTo(
        side[0] * PINBOARD_CARD_OFFSET[0],
        1,
      );
      expect(Math.sign(card!.translation![1]!)).toBe(side[1]);
    }
  });

  it('shades the wall where the board and the pictures hang', () => {
    const script = readFileSync(join(root, 'scripts/blender/room.py'), 'utf8');
    const placesOf = (name: string): number[][] =>
      [
        ...new RegExp(`'${name}': \\[(.+)\\],`)
          .exec(script)![1]!
          .matchAll(/\(([^)]+)\)/g),
      ].map((place) => place[1]!.split(',').map(Number));
    expect(placesOf('pinboard')).toEqual([PINBOARD_POSITION]);
    expect(placesOf('pictureFrame')).toEqual(
      Object.values(WALL_PICTURE_POSITIONS),
    );
  });
});

describe('weeksOf', () => {
  const days = (n: number): ContributionDay[] =>
    Array.from({ length: n }, (_, i) => ({
      date: `day ${i}`,
      count: 0,
      level: 0,
    }));

  it('ends with a full week and loses no day', () => {
    const weeks = weeksOf(days(90));
    expect(weeks).toHaveLength(13);
    expect(weeks[0]).toHaveLength(6);
    expect(weeks.at(-1)!.at(-1)!.date).toBe('day 89');
    expect(weeks.flat()).toHaveLength(90);
  });
});

describe('drawerNames', () => {
  it('names every group of skills on the drawers there are', () => {
    const skills = loadSkills();
    const names = drawerNames(skills);
    expect(names.length).toBeLessThanOrEqual(DRAWERS);
    for (const { label } of groupSkills(skills)) {
      expect(names.join(', ')).toContain(label);
    }
  });
});
