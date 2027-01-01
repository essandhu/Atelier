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

// (x, y, z) in metres. Front and centre, raised on a low rest.
export const HERO_BOOK_POSITION: [number, number, number] = [-0.05, 0.84, 0.38];

// Euler (XYZ, radians). Tilted 16 degrees towards the viewer so the pages
// face the camera, with a slight turn so it reads as placed by hand.
export const HERO_BOOK_ROTATION: [number, number, number] = [
  (16 * Math.PI) / 180,
  (4 * Math.PI) / 180,
  0,
];

// The wedge under the book, in the book's own frame.
export const BOOK_REST: {
  offset: [number, number, number];
  size: [number, number, number];
} = { offset: [0, -0.0245, -0.05], size: [0.3, 0.035, 0.16] };

// Open-book footprint: (spreadWidth, coverThickness, pageDepth).
// With `SPINE_ALONG_Y` the spine is the thin local-Y dimension; the
// two pages fan symmetrically along local X from the spine centre.
export const HERO_BOOK_SIZE: [number, number, number] = [0.44, 0.008, 0.29];

// Page-fan tilt off the desk plane (radians). ~10° reads as an open
// book rather than a closed hardcover laid flat.
export const HERO_PAGE_FAN_RAD = (10 * Math.PI) / 180;

// Z-rotation that lifts a page's outer edge off the desk. The left page
// extends toward -X and the right page toward +X, so the signs differ; the
// wrong sign buries the page in the desk.
export const heroPageTilt = (side: 'left' | 'right'): number =>
  side === 'left' ? -HERO_PAGE_FAN_RAD : HERO_PAGE_FAN_RAD;
