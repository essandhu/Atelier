import { BOOK_REST } from '@/scene/room/layout';

/**
 * Hero-book world-space anchors.
 *
 * P10-09 replaces the retired `LiveActivityBook` with a desk-centre
 * hero book that presents Atelier as the entry project (brief §5.3):
 * open tilted hardcover, spine along local Y, pages fan ~10° off the
 * desk plane. The former live-activity GitHub surface moved to the
 * wall pinboard (§5.11) + events-feed panel — see the checklist rows
 * describing the re-host.
 *
 * Desk surface sits at y ≈ 0.79; the book's origin is at the spine
 * centre, half a cover-thickness above the surface (negligible for
 * world-space lookups).
 */

// Front and centre, tilted towards the viewer so the pages face the camera,
// with a slight turn so it reads as placed by hand. Shared with the room model,
// which holds the rest underneath.
export const HERO_BOOK_POSITION = BOOK_REST.position;
export const HERO_BOOK_ROTATION = BOOK_REST.rotation;

// Open-book footprint: (spreadWidth, coverThickness, pageDepth).
// With `SPINE_ALONG_Y` the spine is the thin local-Y dimension; the
// two pages fan symmetrically along local X from the spine centre.
export const HERO_BOOK_SIZE: [number, number, number] = [0.44, 0.008, 0.29];

// The flat part of the right page, where text to read goes. heroBook.glb marks
// its centre with the node `heroBook:page`.
export const HERO_PAGE: {
  centre: [number, number, number];
  /** How far the page falls towards its outer edge, in radians. */
  slope: number;
  width: number;
} = { centre: [0.11625, 0.01403, 0], slope: 0.0192, width: 0.178 };

// Page-fan tilt of the placeholder off the desk plane (radians). ~10° reads as an open
// book rather than a closed hardcover laid flat.
export const HERO_PAGE_FAN_RAD = (10 * Math.PI) / 180;

// Z-rotation that lifts a page's outer edge off the desk. The left page
// extends toward -X and the right page toward +X, so the signs differ; the
// wrong sign buries the page in the desk.
export const heroPageTilt = (side: 'left' | 'right'): number =>
  side === 'left' ? -HERO_PAGE_FAN_RAD : HERO_PAGE_FAN_RAD;
