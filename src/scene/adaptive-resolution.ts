/** Device pixels per CSS pixel. A range means "the screen's own, within". */
export type Resolution = number | [number, number];

export const FULL_RESOLUTION: Resolution = [1, 2];
/** For machines that draw without a graphics card. */
export const SOFTWARE_RESOLUTION = 0.5;

/** Loading makes any device look slow, so the first seconds do not count. */
const WARM_UP_MS = 6000;
const WINDOW_MS = 1000;
const WINDOW_FRAMES = 3;
const SLOW_MS = 25; // under 40 frames a second
const CRAWLING_MS = 100; // under 10
const SMOOTH_MS = 18;
/** Windows in a row that have to agree before anything changes. */
const SLOW_WINDOWS = 2;
const SMOOTH_WINDOWS = 5;
const CRAWLING_WINDOWS = 8;

const STEP = 0.8;
/** A step down has to make frames at least this much faster to be worth it. */
const WORTHWHILE = 0.85;

const median = (values: readonly number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
};

/** Whether WebGL runs on the processor, going by the name of the renderer. */
export const isSoftwareRenderer = (name: string): boolean =>
  /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);

/** The softest the picture gets on a screen that shows `full`. */
const softest = (full: number): number => (full > 1.25 ? full * 0.625 : 0.75);

/**
 * Watches frame times and answers with a resolution the machine can keep up
 * with. It gives up some sharpness for a smooth scene, but never so much that
 * the picture is blurry: a phone once sat at half a pixel per CSS pixel after a
 * slow start, with every label unreadable.
 *
 * A step down that does not help is taken back. A phone that saves power draws
 * 30 frames a second whatever the resolution.
 */
export const createResolutionGovernor = (
  screenDpr: number,
): ((frameMs: number) => Resolution | null) => {
  const full = Math.min(2, Math.max(1, screenDpr));
  const floor = softest(full);
  let current = full;
  let warmUp = WARM_UP_MS;
  let restoresLeft = 2;
  let isSettled = false;
  /** The last step down, until it has proved its worth. */
  let trial: { from: number; typical: number } | null = null;
  let frames: number[] = [];
  let elapsed = 0;
  let slow = 0;
  let smooth = 0;
  let crawling = 0;

  const change = (next: number): Resolution => {
    current = next;
    slow = 0;
    smooth = 0;
    crawling = 0;
    return next === full ? FULL_RESOLUTION : next;
  };

  return (frameMs) => {
    if (warmUp > 0) {
      warmUp -= frameMs;
      return null;
    }
    frames.push(frameMs);
    elapsed += frameMs;
    if (frames.length < WINDOW_FRAMES || elapsed < WINDOW_MS) return null;
    const typical = median(frames);
    frames = [];
    elapsed = 0;
    slow = typical > SLOW_MS ? slow + 1 : 0;
    smooth = typical < SMOOTH_MS ? smooth + 1 : 0;
    crawling = typical > CRAWLING_MS ? crawling + 1 : 0;

    if (trial) {
      const { from, typical: before } = trial;
      trial = null;
      if (typical > before * WORTHWHILE) {
        isSettled = true;
        return change(from);
      }
    }
    if (current < full && smooth >= SMOOTH_WINDOWS && restoresLeft > 0) {
      restoresLeft -= 1;
      return change(full);
    }
    if (crawling >= CRAWLING_WINDOWS && current > SOFTWARE_RESOLUTION) {
      // Nothing else helped, so this is a processor under another name.
      return change(SOFTWARE_RESOLUTION);
    }
    if (isSettled || slow < SLOW_WINDOWS) return null;
    const next = Math.max(floor, current * STEP);
    if (next >= current) return null;
    trial = { from: current, typical };
    return change(next);
  };
};
