import { describe, expect, it } from 'vitest';
import {
  BACKGROUND_Z_CEILING,
  BOOKSHELF_POSITION,
  BOOKSHELF_SIZE,
  PINBOARD_POSITION,
  PINBOARD_SIZE,
  WALL_PICTURE_POSITIONS,
  WALL_PICTURE_SIZE,
} from '@/scene/background/positions';
import { BACK_WALL_Z } from '@/scene/room/layout';

const PICTURES = Object.values(WALL_PICTURE_POSITIONS);
const [PICTURE_WIDTH, PICTURE_HEIGHT] = WALL_PICTURE_SIZE;

describe('background positions (Phase 7)', () => {
  it('keeps the bookshelf behind the background Z ceiling', () => {
    expect(BOOKSHELF_POSITION[2]).toBeLessThan(BACKGROUND_Z_CEILING);
  });

  it('keeps the wall pictures behind the background Z ceiling', () => {
    for (const [, , z] of PICTURES) expect(z).toBeLessThan(BACKGROUND_Z_CEILING);
  });

  it('places everything above the floor with positive Y', () => {
    expect(BOOKSHELF_POSITION[1]).toBeGreaterThan(0);
    expect(Number.isFinite(BOOKSHELF_POSITION[1])).toBe(true);
    for (const [, y] of PICTURES) expect(y).toBeGreaterThan(0);
  });

  it('uses strictly positive size on every axis', () => {
    for (const axis of BOOKSHELF_SIZE) {
      expect(axis).toBeGreaterThan(0);
    }
    for (const axis of WALL_PICTURE_SIZE) {
      expect(axis).toBeGreaterThan(0);
    }
  });
});

describe('framed profile pictures', () => {
  it('hang side by side, over the pinboard and no wider than it', () => {
    const [left, right] = PICTURES.map(([x]) => x) as [number, number];
    expect(right - left).toBeGreaterThan(PICTURE_WIDTH);
    const halfBoard = PINBOARD_SIZE[0] / 2;
    expect(left - PICTURE_WIDTH / 2).toBeGreaterThan(
      PINBOARD_POSITION[0] - halfBoard,
    );
    expect(right + PICTURE_WIDTH / 2).toBeLessThan(
      PINBOARD_POSITION[0] + halfBoard,
    );
    expect((left + right) / 2).toBeCloseTo(PINBOARD_POSITION[0]);
  });

  it('are square', () => {
    expect(PICTURE_WIDTH).toBe(PICTURE_HEIGHT);
  });
});

describe('Phase 10 pinboard anchor', () => {
  it('sits below the wall pictures on the back wall', () => {
    for (const [, y] of PICTURES) {
      expect(PINBOARD_POSITION[1] + PINBOARD_SIZE[1] / 2).toBeLessThan(
        y - PICTURE_HEIGHT / 2,
      );
    }
  });

  it('is behind the background Z ceiling and in front of the wall', () => {
    expect(PINBOARD_POSITION[2]).toBeLessThan(BACKGROUND_Z_CEILING);
    expect(PINBOARD_POSITION[2]).toBeGreaterThan(BACK_WALL_Z);
  });

  it('is about a metre wide, so its cards can be read from the desk', () => {
    expect(PINBOARD_SIZE).toEqual([1.02, 0.66, 0.022]);
    for (const axis of PINBOARD_SIZE) {
      expect(axis).toBeGreaterThan(0);
    }
  });
});
