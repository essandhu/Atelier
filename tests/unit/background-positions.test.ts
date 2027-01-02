import { describe, expect, it } from 'vitest';
import {
  BACKGROUND_Z_CEILING,
  BOOKSHELF_POSITION,
  BOOKSHELF_SIZE,
  PINBOARD_POSITION,
  PINBOARD_SIZE,
  WALL_PIECE_POSITION,
  WALL_PIECE_SIZE,
} from '@/scene/background/positions';
import { BACK_WALL_Z } from '@/scene/room/layout';

describe('background positions (Phase 7)', () => {
  it('keeps the bookshelf behind the background Z ceiling', () => {
    expect(BOOKSHELF_POSITION[2]).toBeLessThan(BACKGROUND_Z_CEILING);
  });

  it('keeps the wall piece behind the background Z ceiling', () => {
    expect(WALL_PIECE_POSITION[2]).toBeLessThan(BACKGROUND_Z_CEILING);
  });

  it('places both anchors above the floor with positive Y', () => {
    expect(BOOKSHELF_POSITION[1]).toBeGreaterThan(0);
    expect(Number.isFinite(BOOKSHELF_POSITION[1])).toBe(true);
    expect(WALL_PIECE_POSITION[1]).toBeGreaterThan(0);
    expect(Number.isFinite(WALL_PIECE_POSITION[1])).toBe(true);
  });

  it('uses strictly positive size on every axis', () => {
    for (const axis of BOOKSHELF_SIZE) {
      expect(axis).toBeGreaterThan(0);
    }
    for (const axis of WALL_PIECE_SIZE) {
      expect(axis).toBeGreaterThan(0);
    }
  });
});

describe('Phase 10 wall piece — square avatar frame', () => {
  it('hangs between the window bay and the bookshelf', () => {
    const halfWidth = WALL_PIECE_SIZE[0] / 2;
    expect(WALL_PIECE_POSITION[0] - halfWidth).toBeGreaterThan(-0.48);
    expect(WALL_PIECE_POSITION[0] + halfWidth).toBeLessThan(
      BOOKSHELF_POSITION[0] - BOOKSHELF_SIZE[0] / 2,
    );
  });

  it('uses a square 0.4 × 0.4 m size', () => {
    expect(WALL_PIECE_SIZE).toEqual([0.4, 0.4]);
    expect(WALL_PIECE_SIZE[0]).toBe(WALL_PIECE_SIZE[1]);
  });
});

describe('Phase 10 pinboard anchor', () => {
  it('sits below the wall piece on the back wall', () => {
    expect(PINBOARD_POSITION[1] + PINBOARD_SIZE[1] / 2).toBeLessThan(
      WALL_PIECE_POSITION[1] - WALL_PIECE_SIZE[1] / 2,
    );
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
