import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { framingFor } from '@/scene/Camera';
import { HOME_CAMERA_POSITION } from '@/interaction/camera-dock/poses';
import { GLOBE_POSITION, GLOBE_RADIUS } from '@/scene/globe/positions';
import { LAMP_BULB_POSITION } from '@/scene/lamp/positions';
import { STACK_CENTER_X, STACK_Z } from '@/scene/project-books/stack-config';
import { CONTACT_CARD_POSITION } from '@/scene/ambient/positions';
import { HERO_BOOK_POSITION } from '@/scene/hero-book/positions';
import { PINBOARD_POSITION } from '@/scene/background/positions';

const screenPosition = (
  point: readonly [number, number, number],
  aspect: number,
): THREE.Vector3 => {
  const { position, lookAt, fov } = framingFor(aspect);
  const camera = new THREE.PerspectiveCamera(fov, aspect, 0.1, 50);
  camera.position.set(...position);
  camera.lookAt(...lookAt);
  camera.updateMatrixWorld();
  return new THREE.Vector3(...point).project(camera);
};

describe('framingFor', () => {
  it('keeps the view the reading poses are placed for, from square up', () => {
    for (const aspect of [1, 1.33, 1.6, 2.4]) {
      expect(framingFor(aspect).position).toEqual([...HOME_CAMERA_POSITION]);
    }
  });

  // Everything a visitor can open has to be on screen to be found.
  const objects: Record<string, readonly [number, number, number]> = {
    globe: [
      GLOBE_POSITION[0] - GLOBE_RADIUS,
      GLOBE_POSITION[1],
      GLOBE_POSITION[2],
    ],
    lamp: LAMP_BULB_POSITION,
    'project books': [STACK_CENTER_X + 0.1, 0.85, STACK_Z],
    'contact card': CONTACT_CARD_POSITION,
    'hero book': HERO_BOOK_POSITION,
    pinboard: PINBOARD_POSITION,
  };
  const views = { phone: 390 / 844, tablet: 820 / 1180, laptop: 1.6 };

  for (const [view, aspect] of Object.entries(views)) {
    it.each(Object.entries(objects))(`shows the %s on a ${view}`, (_, at) => {
      const { x, y } = screenPosition(at, aspect);
      expect(Math.abs(x)).toBeLessThan(1);
      expect(Math.abs(y)).toBeLessThan(1);
    });
  }
});
