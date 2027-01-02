import { describe, expect, it } from 'vitest';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import * as THREE from 'three';
import { INTERACTIVE_ASSET_CONTRACTS } from '@/asset/interactive-asset-contract';
import { DESK_TOP_Y } from '@/scene/room/layout';
import {
  HERO_BOOK_POSITION,
  HERO_BOOK_ROTATION,
  HERO_BOOK_SIZE,
  HERO_SPREAD,
  HERO_PAGE_FAN_RAD,
} from '@/scene/hero-book/positions';

/**
 * Agreed recomposition: the open book sits front and centre on a low rest,
 * tilted towards the viewer.
 */
describe('hero-book anchors (P10-09)', () => {
  it('lays the text just above the pages of the model', async () => {
    const io = new NodeIO()
      .registerExtensions(ALL_EXTENSIONS)
      .registerDependencies({
        'draco3d.decoder': await draco3d.createDecoderModule(),
      });
    const document = await io.read('public/scene/models/heroBook.glb');
    const marker = document
      .getRoot()
      .listNodes()
      .find((node) => node.getName() === 'heroBook:page');
    const [x = 0, y = 0] = marker?.getWorldTranslation() ?? [];
    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(HERO_SPREAD.width / 2);
    expect(HERO_SPREAD.aboveOrigin).toBeGreaterThan(y);
    expect(HERO_SPREAD.aboveOrigin - y).toBeLessThan(0.004);
  });

  it('sits at the agreed anchor, front and centre', () => {
    expect(HERO_BOOK_POSITION).toEqual([-0.05, 0.84, 0.38]);
  });

  it('tilts the pages towards the viewer', () => {
    const up = new THREE.Vector3(0, 1, 0).applyEuler(
      new THREE.Euler(...HERO_BOOK_ROTATION),
    );
    expect(up.z).toBeGreaterThan(0.2);
  });

  it('keeps every corner of the cover above the desk', () => {
    const euler = new THREE.Euler(...HERO_BOOK_ROTATION);
    for (const x of [-0.5, 0.5]) {
      for (const z of [-0.5, 0.5]) {
        const corner = new THREE.Vector3(
          x * HERO_BOOK_SIZE[0],
          -0.006,
          z * HERO_BOOK_SIZE[2],
        ).applyEuler(euler);
        expect(corner.y + HERO_BOOK_POSITION[1]).toBeGreaterThan(DESK_TOP_Y);
      }
    }
  });

  it('has the width and depth the asset contract asks for', () => {
    const { dimensions } = INTERACTIVE_ASSET_CONTRACTS.heroBook;
    expect(HERO_BOOK_SIZE[0]).toBeCloseTo(dimensions.x);
    expect(HERO_BOOK_SIZE[2]).toBeCloseTo(dimensions.z);
  });

  it('exports a finite rotation 3-tuple', () => {
    expect(HERO_BOOK_ROTATION).toHaveLength(3);
    for (const r of HERO_BOOK_ROTATION) {
      expect(Number.isFinite(r)).toBe(true);
    }
  });

  it('page fan is ~10 degrees off the desk plane', () => {
    // 10° expressed in radians — pages tilt up off the desk, not flat.
    expect(HERO_PAGE_FAN_RAD).toBeGreaterThan(0);
    expect(HERO_PAGE_FAN_RAD).toBeLessThanOrEqual((15 * Math.PI) / 180);
  });

  it('book size stays within the brief §5.3 desk footprint', () => {
    // Open hero book is wider than a stacked book (two pages) but still
    // fits inside a desk footprint that is ≤ 1 m on the x-axis.
    expect(HERO_BOOK_SIZE[0]).toBeGreaterThan(0);
    expect(HERO_BOOK_SIZE[0]).toBeLessThan(0.6);
    expect(HERO_BOOK_SIZE[2]).toBeGreaterThan(0);
    expect(HERO_BOOK_SIZE[2]).toBeLessThan(0.4);
  });
});
