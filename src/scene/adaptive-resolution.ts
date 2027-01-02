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

/** For machines without a usable graphics card. */
const CRAWL_RESOLUTION = 0.5;
/** A step down has to make frames at least this much faster to be worth it. */
const WORTHWHILE = 0.85;

/**
 * Watches frame times and answers with a resolution the machine can keep up
 * with. A smooth scene that is a little soft beats a sharp one that stutters.
 *
 * It mostly goes down, and takes back a step that did not help: a phone that
 * saves power draws 30 frames a second whatever the resolution, and would only
 * get blurry. Loading can look like a slow machine too, so it also returns to
 * full resolution once when frames turn out fast enough, and only once, so a
 * machine on the edge does not switch back and forth.
 */
export const createResolutionGovernor = (
  screenDpr: number,
): ((frameMs: number) => Resolution | null) => {
  const full = Math.min(2, Math.max(1, screenDpr));
  let current = full;
  let mayRestore = true;
  let isSettled = false;
  /** The last step down, until it has proved its worth. */
  let trial: { from: number; typical: number } | null = null;
  let frames: number[] = [];
  let elapsed = 0;

  const change = (next: number): Resolution => {
    current = next;
    return next === full ? FULL_RESOLUTION : next;
  };

  return (frameMs) => {
    frames.push(frameMs);
    elapsed += frameMs;
    if (frames.length < WINDOW_FRAMES || elapsed < WINDOW_MS) return null;
    const typical = median(frames);
    frames = [];
    elapsed = 0;

    if (typical > CRAWLING_MS) {
      trial = null;
      return current > CRAWL_RESOLUTION ? change(CRAWL_RESOLUTION) : null;
    }
    const isFastEnough =
      typical < (current === CRAWL_RESOLUTION ? VERY_SLOW_MS : SMOOTH_MS);
    if (isFastEnough && current < full && mayRestore) {
      mayRestore = false;
      trial = null;
      return change(full);
    }
    if (trial) {
      const { from, typical: before } = trial;
      trial = null;
      if (typical > before * WORTHWHILE) {
        isSettled = true;
        return change(from);
      }
    }
    if (isSettled || typical <= SLOW_MS) return null;
    const floor = Math.max(
      typical > VERY_SLOW_MS ? 0.75 : 1,
      full * (typical > VERY_SLOW_MS ? 0.5 : 0.75),
    );
    const next = Math.max(floor, current * 0.75);
    if (next >= current) return null;
    trial = { from: current, typical };
    return change(next);
  };
};
