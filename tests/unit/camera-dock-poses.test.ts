import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  readingPose,
  type DockableKind,
} from '@/interaction/camera-dock/poses';
import { CONTACT_CARD_SIZE } from '@/scene/ambient/positions';
import { framingFor } from '@/scene/framing';
import { HERO_SPREAD } from '@/scene/hero-book/positions';
import { SPREAD } from '@/scene/project-books/spine-design';
import { INDEX_CARD } from '@/scene/skills/positions';

/** Size of the page to read, and which way it faces at rest. */
const PAGES: Record<
  DockableKind,
  {
    size: readonly [number, number];
    centre: readonly [number, number, number];
    normal: readonly [number, number, number];
    up: readonly [number, number, number];
  }
> = {
  projectBook: {
    size: [0.19, 0.15],
    centre: [0, 0, 0],
    normal: [0, 1, 0],
    up: [0, 0, -1],
  },
  pictureBook: {
    size: [SPREAD.height, SPREAD.width],
    centre: [0, 0, SPREAD.fold],
    normal: [0, 1, 0],
    // The long way across the pages, which lies level on the screen.
    up: [0, 0, -1],
  },
  heroBook: {
    size: [HERO_SPREAD.width, HERO_SPREAD.height],
    centre: [0, 0, 0],
    normal: [0, 1, 0],
    up: [0, 0, -1],
  },
  contactCard: {
    size: [CONTACT_CARD_SIZE[0], CONTACT_CARD_SIZE[2]],
    centre: [0, 0, 0],
    normal: [0, 1, 0],
    up: [0, 0, -1],
  },
  skillsCatalog: {
    size: INDEX_CARD.size,
    centre: INDEX_CARD.centreWhenOpen,
    normal: [0, 0, 1],
    up: [0, 1, 0],
  },
};
const KINDS = Object.keys(PAGES) as DockableKind[];

const VIEWS = {
  phone: 390 / 844,
  'phone with browser bars': 390 / 664,
  'small phone': 375 / 667,
  tablet: 820 / 1180,
  square: 1,
  laptop: 1.6,
  'phone on its side': 844 / 390,
};

const cameraFor = (aspect: number): THREE.PerspectiveCamera => {
  const { position, lookAt, fov } = framingFor(aspect);
  const camera = new THREE.PerspectiveCamera(fov, aspect, 0.1, 50);
  camera.position.set(...position);
  camera.lookAt(...lookAt);
  camera.updateMatrixWorld();
  return camera;
};

describe('reading poses', () => {
  it.each(KINDS)('%s names its surface and a page size', (kind) => {
    const { surfaceNode, domSize } = readingPose(kind, 1.6);
    expect(surfaceNode.length).toBeGreaterThan(0);
    expect(Math.min(domSize.w, domSize.h)).toBeGreaterThan(0);
  });

  it("holds objects within arm's reach in a landscape window", () => {
    expect(readingPose('projectBook', 1.6).distance).toBeCloseTo(0.42);
    expect(readingPose('heroBook', 1.6).distance).toBeCloseTo(0.52);
    expect(readingPose('contactCard', 1.6).distance).toBeCloseTo(0.31);
    expect(readingPose('skillsCatalog', 1.6).distance).toBeCloseTo(0.39);
  });

  // The phone view once kept the poses of the landscape view, so objects flew
  // past the edge of the screen.
  for (const [view, aspect] of Object.entries(VIEWS)) {
    it.each(KINDS)(`brings %s before the camera on a ${view}`, (kind) => {
      const { position, rotation, distance } = readingPose(kind, aspect);
      const { size, centre, normal, up } = PAGES[kind];
      const camera = cameraFor(aspect);
      const turn = new THREE.Euler(...rotation);
      const place = (v: THREE.Vector3): THREE.Vector3 =>
        v.applyEuler(turn).add(new THREE.Vector3(...position));

      const facing = new THREE.Vector3(...normal).applyEuler(turn);
      const gaze = camera.getWorldDirection(new THREE.Vector3());
      expect(facing.dot(gaze)).toBeLessThan(-0.999);

      const middle = place(new THREE.Vector3(...centre));
      expect(middle.distanceTo(camera.position)).toBeCloseTo(distance, 1);
      const seen = middle.clone().project(camera);
      expect(Math.abs(seen.x)).toBeLessThan(0.12);
      expect(Math.abs(seen.y)).toBeLessThan(0.05);

      const upright = new THREE.Vector3(...up).multiplyScalar(size[1] / 2);
      for (const side of [-1, 1]) {
        for (const end of [-1, 1]) {
          const corner = place(
            new THREE.Vector3(...centre)
              .add(new THREE.Vector3((side * size[0]) / 2, 0, 0))
              .addScaledVector(upright, end),
          ).project(camera);
          expect(Math.abs(corner.x)).toBeLessThan(1.05);
          expect(Math.abs(corner.y)).toBeLessThan(1);
        }
      }
    });
  }
});
