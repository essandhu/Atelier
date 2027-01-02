import type { ReadingPose } from '@/interaction/camera-dock/pose';
import { HOME_CAMERA_POSITION } from '@/interaction/camera-dock/poses';

/** On-screen width, in CSS pixels, of a surface docked square to the camera. */
export const projectedWidthPx = (
  worldWidth: number,
  position: ReadingPose['position'],
  viewportHeight: number,
  fovDeg: number,
): number => {
  const distance = Math.hypot(
    position[0] - HOME_CAMERA_POSITION[0],
    position[1] - HOME_CAMERA_POSITION[1],
    position[2] - HOME_CAMERA_POSITION[2],
  );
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
