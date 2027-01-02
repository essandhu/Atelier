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

// Phase 10 brief §5.6 — square avatar frame on the centre back wall. The
// texture is authored from `public/scene/avatar.jpg` (P10-03 fetch script)
// with a runtime failover to the GitHub redirect URL.
export const WALL_PIECE_POSITION: [number, number, number] = [0.16, 1.36, -2.38];
export const WALL_PIECE_SIZE: [number, number] = [0.4, 0.4];

// Phase 10 §5.11 — corkboard pinboard hosting four live-activity cards.
// Sits below the avatar frame on the centre back wall. 2 cm deep so it
// reads as a real object under raking window light.
export const PINBOARD_POSITION: [number, number, number] = [0.16, 0.86, -2.37];
export const PINBOARD_SIZE: [number, number, number] = [0.8, 0.5, 0.02];
