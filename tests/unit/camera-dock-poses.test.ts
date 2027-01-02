import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  HOME_CAMERA_POSITION,
  HOME_CAMERA_TARGET,
  POSES,
  type DockableKind,
} from '@/interaction/camera-dock/poses';
import type { ReadingPose } from '@/interaction/camera-dock/pose';

const ALL_KINDS: DockableKind[] = [
  'projectBook',
  'heroBook',
  'contactCard',
  'skillsCatalog',
];

const isFinite3 = (v: readonly number[]): boolean =>
  v.length === 3 && v.every((n) => Number.isFinite(n));

describe('camera-dock POSES table', () => {
  it('provides a ReadingPose for every dockable kind', () => {
    for (const kind of ALL_KINDS) {
      expect(POSES[kind], `missing pose for ${kind}`).toBeDefined();
    }
  });

  it.each(ALL_KINDS)('pose %s has finite 3-tuples for position/rotation', (kind) => {
    const pose: ReadingPose = POSES[kind];
    expect(isFinite3(pose.position)).toBe(true);
    expect(isFinite3(pose.rotation)).toBe(true);
  });

  it.each(ALL_KINDS)('pose %s names a non-empty surfaceNode', (kind) => {
    const pose: ReadingPose = POSES[kind];
    expect(typeof pose.surfaceNode).toBe('string');
    expect(pose.surfaceNode.length).toBeGreaterThan(0);
  });

  it.each(ALL_KINDS)('pose %s has positive DOM surface dimensions', (kind) => {
    const pose: ReadingPose = POSES[kind];
    expect(pose.domSize.w).toBeGreaterThan(0);
    expect(pose.domSize.h).toBeGreaterThan(0);
  });

  // Seen from where the camera rests. Content that is
  // edge-on or outside the view is unreadable however it is styled.
  const camera = new THREE.Vector3(...HOME_CAMERA_POSITION);
  const view = new THREE.Vector3(...HOME_CAMERA_TARGET)
    .sub(camera)
    .normalize();
  const READING_NORMAL: Record<DockableKind, THREE.Vector3> = {
    projectBook: new THREE.Vector3(0, 1, 0),
    heroBook: new THREE.Vector3(0, 1, 0),
    contactCard: new THREE.Vector3(0, 1, 0),
    skillsCatalog: new THREE.Vector3(0, 0, 1),
  };

  it.each(ALL_KINDS)('pose %s turns its reading face to the camera', (kind) => {
    const normal = READING_NORMAL[kind]
      .clone()
      .applyEuler(new THREE.Euler(...POSES[kind].rotation));
    expect(normal.dot(view)).toBeLessThan(-0.99);
  });

  it.each(ALL_KINDS)('pose %s sits within arm\'s reach, near centre', (kind) => {
    const { position, rotation, surface = [0, 0, 0] } = POSES[kind];
    const offset = new THREE.Vector3(...surface)
      .applyEuler(new THREE.Euler(...rotation))
      .add(new THREE.Vector3(...position))
      .sub(camera);
    expect(offset.length()).toBeGreaterThan(0.3);
    expect(offset.length()).toBeLessThan(0.65);
    expect(offset.normalize().dot(view)).toBeGreaterThan(0.98);
  });
});
