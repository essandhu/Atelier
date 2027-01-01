/** Device pixels per CSS pixel. A range means "the screen's own, within". */
export type Resolution = number | [number, number];

export const FULL_RESOLUTION: Resolution = [1, 2];

const WINDOW_MS = 1000;
const WINDOW_FRAMES = 3;
const SLOW_MS = 25; // under 40 frames a second
const VERY_SLOW_MS = 45; // under 22
const CRAWLING_MS = 100; // under 10: no usable graphics card
const SMOOTH_MS = 18;

const median = (values: readonly number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

/**
 * Watches frame times and answers with a resolution the machine can keep up
 * with. A smooth scene that is a little soft beats a sharp one that stutters.
 *
 * It mostly goes down. Loading can look like a slow machine, so it returns to
 * full resolution once if frames turn out smooth, and only once, so a machine
 * on the edge does not switch back and forth.
 */
export const createResolutionGovernor = (
  screenDpr: number,
): ((frameMs: number) => Resolution | null) => {
  const full = Math.min(2, Math.max(1, screenDpr));
  let current = full;
  let mayRestore = true;
  let frames: number[] = [];
  let elapsed = 0;

  return (frameMs) => {
    frames.push(frameMs);
    elapsed += frameMs;
    if (frames.length < WINDOW_FRAMES || elapsed < WINDOW_MS) return null;
    const typical = median(frames);
    frames = [];
    elapsed = 0;

    if (typical < SMOOTH_MS && current < full && mayRestore) {
      mayRestore = false;
      current = full;
      return FULL_RESOLUTION;
    }
    if (typical <= SLOW_MS) return null;
    const floor = typical > VERY_SLOW_MS ? 0.75 : 1;
    const next =
      typical > CRAWLING_MS ? 0.5 : Math.max(floor, current * 0.75);
    if (next >= current) return null;
    current = next;
    return next;
  };
};
