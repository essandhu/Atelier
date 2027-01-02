import * as THREE from 'three';
import type { ReadingPose } from '@/interaction/camera-dock/pose';
import { HOME_CAMERA_POSITION } from '@/interaction/camera-dock/poses';

type SurfacePlace = Pick<ReadingPose, 'position' | 'rotation' | 'surface'>;

/** On-screen width, in CSS pixels, of a surface docked square to the camera. */
export const projectedWidthPx = (
  worldWidth: number,
  { position, rotation, surface = [0, 0, 0] }: SurfacePlace,
  viewportHeight: number,
  fovDeg: number,
): number => {
  const distance = new THREE.Vector3(...surface)
    .applyEuler(new THREE.Euler(...rotation))
    .add(new THREE.Vector3(...position))
    .distanceTo(new THREE.Vector3(...HOME_CAMERA_POSITION));
  const visibleHeight = 2 * distance * Math.tan((fovDeg * Math.PI) / 360);
  return (worldWidth / visibleHeight) * viewportHeight;
};

/**
 * DOM size for a surface that is `projectedPx` wide on screen. The authored
 * size is the largest: a smaller surface gets a smaller page that scrolls
 * further, so text is never drawn below its CSS size. A larger surface keeps
 * the authored size and its text grows, which keeps line lengths readable.
 */
export const fitDomSize = (
  authored: ReadingPose['domSize'],
  projectedPx: number,
): ReadingPose['domSize'] => {
  const scale = Math.min(1, projectedPx / authored.w);
  return {
    w: Math.round(authored.w * scale),
    h: Math.round(authored.h * scale),
  };
};
