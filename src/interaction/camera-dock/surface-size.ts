import type { ReadingPose } from '@/interaction/camera-dock/pose';

/** On-screen width, in CSS pixels, of a surface held square to the camera. */
export const projectedWidthPx = (
  worldWidth: number,
  distance: number,
  viewportHeight: number,
  fovDeg: number,
): number => {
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
