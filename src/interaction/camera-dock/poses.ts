import { CONTACT_CARD_SIZE } from '@/scene/ambient/positions';
import { framingFor, LANDSCAPE } from '@/scene/framing';
import { HERO_PAGE } from '@/scene/hero-book/positions';
import { SPREAD } from '@/scene/project-books/spine-design';
import { INDEX_CARD } from '@/scene/skills/positions';
import type { ReadingPose } from '@/interaction/camera-dock/pose';

type Vec3 = [number, number, number];

// Dockable object kinds (§5.5). The non-dockable pair (globe, pinboard)
// does not appear here — they route directly to the 2D PanelFrame.
export type DockableKind =
  | 'projectBook'
  | 'pictureBook'
  | 'heroBook'
  | 'contactCard'
  | 'skillsCatalog';

interface Reading {
  /** From the camera to the page, in a landscape window. */
  distance: number;
  /** Width of the page to read, which has to fit on the screen. */
  width: number;
  /** Which way the page faces at rest: up off the desk, or to the front. */
  faces: 'up' | 'front';
  /** Turns the object about the line of sight, in radians. */
  roll?: number;
  /** Moves the object sideways, to bring a page that is off-centre to the middle. */
  aside?: number;
  surface?: readonly [number, number, number];
  surfaceNode: string;
  domSize: ReadingPose['domSize'];
}

const READINGS: Record<DockableKind, Reading> = {
  // Aspect matches the 0.19 x 0.15 m page so text stays inside the book.
  projectBook: {
    distance: 0.42,
    width: 0.2,
    faces: 'up',
    surfaceNode: 'projectBook:page',
    domSize: { w: 590, h: 462 },
  },

  // The same book, turned so that its spine stands upright and the cover opens
  // to the left. Both pages are read, so the fold comes to the middle.
  pictureBook: {
    distance: 0.37,
    width: SPREAD.width,
    faces: 'up',
    roll: Math.PI / 2,
    aside: -SPREAD.fold,
    surfaceNode: 'projectBook:page',
    domSize: { w: 1120, h: 700 },
  },

  // Shifted left so the right-hand page, which carries the text, is centred.
  heroBook: {
    distance: 0.55,
    width: HERO_PAGE.width,
    faces: 'up',
    aside: -HERO_PAGE.centre[0],
    surfaceNode: 'heroBook:page',
    domSize: { w: 450, h: 688 },
  },

  // Small object, so it comes closest. Portrait, like the card itself.
  contactCard: {
    distance: 0.31,
    width: CONTACT_CARD_SIZE[0],
    faces: 'up',
    surfaceNode: 'contactCard:face',
    domSize: { w: 340, h: 510 },
  },

  // Presents the index card that stands up out of the top drawer. Only that
  // drawer stays in view, under the card.
  skillsCatalog: {
    distance: 0.39,
    width: INDEX_CARD.size[0],
    faces: 'front',
    surface: INDEX_CARD.centreWhenOpen,
    surfaceNode: 'skillsCatalog:card',
    domSize: { w: 620, h: 394 },
  },
};

/** Share of a narrow screen's width that a page takes up. */
const WIDEST_SHARE = 0.92;

const halfTan = (fovDeg: number): number =>
  Math.tan((fovDeg * Math.PI) / 360);

/** Where to put the origin so that `surface` comes to lie at `at`. */
const withSurfaceAt = (
  at: Vec3,
  [x, y, z]: readonly [number, number, number],
  pitch: number,
): Vec3 => [
  at[0] - x,
  at[1] - (y * Math.cos(pitch) - z * Math.sin(pitch)),
  at[2] - (y * Math.sin(pitch) + z * Math.cos(pitch)),
];

/**
 * Where an object goes to be read, in a window of this shape. It lands on the
 * camera's line of sight with its page turned back along it, so it is seen
 * square-on. The camera stands elsewhere on a phone, so the pose does too.
 */
export const readingPose = (
  kind: DockableKind,
  aspect: number,
): ReadingPose => {
  const { position: eye, lookAt, fov } = framingFor(aspect);
  const reading = READINGS[kind];
  const down = Math.atan2(eye[1] - lookAt[1], eye[2] - lookAt[2]);
  // As tall on the screen as in landscape, unless that is too wide for it.
  const distance = Math.max(
    (reading.distance * halfTan(LANDSCAPE.fov)) / halfTan(fov),
    reading.width / (2 * halfTan(fov) * aspect * WIDEST_SHARE),
  );
  const at: Vec3 = [
    eye[0] + (reading.aside ?? 0),
    eye[1] - Math.sin(down) * distance,
    eye[2] - Math.cos(down) * distance,
  ];
  const pitch = reading.faces === 'up' ? Math.PI / 2 - down : -down;
  const { surface, surfaceNode, domSize } = reading;
  return {
    position: surface ? withSurfaceAt(at, surface, pitch) : at,
    distance,
    ...(surface && { surface }),
    rotation: [pitch, reading.roll ?? 0, 0],
    surfaceNode,
    domSize,
  };
};
