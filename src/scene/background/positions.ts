import { BOOKSHELF } from '@/scene/room/layout';

/**
 * Background geometry anchors.
 *
 * BACKGROUND_Z_CEILING is the most-positive Z any background mesh may
 * occupy. The desk ends at z = -0.6; -1.6 is clearly behind it, giving the background room to read as peripheral
 * even before Phase 10's depth-of-field pass lands.
 */

export const BACKGROUND_Z_CEILING = -1.6;

// Part of the room model, so its place comes from the shared layout.
export const BOOKSHELF_POSITION = BOOKSHELF.position;
export const BOOKSHELF_SIZE = BOOKSHELF.size;

// Two framed profile pictures side by side above the pinboard, each a link.
// The brief (§5.6) had one frame of 0.4 m; two of 0.36 m keep to the width of
// the board and to the top edge of a phone's view. The origin is the middle of
// a frame's back.
export const WALL_PICTURE_POSITIONS = {
  linkedin: [0, 1.385, -2.4],
  github: [0.42, 1.385, -2.4],
} as const satisfies Record<string, readonly [number, number, number]>;
export const WALL_PICTURE_SIZE: [number, number, number] = [0.36, 0.36, 0.0255];

// Phase 10 §5.11 — corkboard pinboard hosting four live-activity cards.
// Sits below the framed pictures on the centre back wall, and is large enough for
// its cards to be read from the desk. The origin is the middle of the cork.
export const PINBOARD_POSITION: [number, number, number] = [
  0.21, 0.815, -2.378,
];
export const PINBOARD_SIZE: [number, number, number] = [1.02, 0.66, 0.022];

// Cards on the board, as `build_pinboard.py` places them.
export const PINBOARD_CARD_SIZE: [number, number] = [0.44, 0.264];
export const PINBOARD_CARD_OFFSET: [number, number] = [0.241, 0.151];
