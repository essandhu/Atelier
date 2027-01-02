// Takes the pictures and the recording shown in README.md from the running
// site, and writes them to .github/media/.
//
//   pnpm build && pnpm start              # in one terminal
//   node scripts/capture-showcase.mjs     # in another
//
//   --url=https://www.ericksandhu.dev     take them from the live site instead,
//                                         with its real GitHub activity
//   --only=evening,demo                   only some of them (see SHOTS)
//   --clip=/tmp/atelier                   the frames of the clip in Atelier's own
//                                         book instead, for make_video.py in
//                                         scripts/project-media
//
// Needs ffmpeg for the recording. CHROMIUM_PATH picks another browser.
//
// Nothing is staged: every picture is the page as a visitor sees it. The
// recording is the exception in one way. Without a graphics card a frame takes
// a second or more to draw, so the page's clock is stopped and moved on by one
// frame at a time. The motion then plays at its real speed, however slow the
// machine. A drawn pointer shows where the real one is, because a headless
// browser has none.

import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import sharp from 'sharp';

const MEDIA = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../.github/media',
);
const SCREENS = {
  laptop: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 },
  phone: {
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
  },
  recording: { viewport: { width: 960, height: 600 }, deviceScaleFactor: 1 },
  clip: { viewport: { width: 1200, height: 960 }, deviceScaleFactor: 1 },
};
const STILL_WIDTH = 1920;
const GIF_WIDTH = 800;
const FPS = 12;
const CLIP_FPS = 15;
const LOAD_MS = 120_000;

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [, key, value] = /^--([a-z]+)=(.+)$/.exec(a) ?? [];
    if (!key) throw new Error(`Unknown argument: ${a}`);
    return [key, value];
  }),
);
const BASE = args.url ?? 'http://localhost:3000';

const launch = () =>
  chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    proxy:
      process.env.HTTPS_PROXY && BASE.startsWith('https:')
        ? { server: process.env.HTTPS_PROXY }
        : undefined,
  });

const openDesk = async (browser, { time, screen }) => {
  const page = await browser.newPage(SCREENS[screen]);
  await page.addInitScript(() => {
    localStorage.setItem('atelier:prefs:hasSeenIntro', 'true');
  });
  if (screen === 'recording' || screen === 'clip') await page.clock.install();
  await page.goto(`${BASE}/?time=${time}&resolution=full`, {
    waitUntil: 'domcontentloaded',
  });
  await page
    .getByTestId('project-book-stack')
    .waitFor({ state: 'attached', timeout: LOAD_MS });
  // Models, pictures and the light arrive one after another.
  await page.waitForLoadState('networkidle', { timeout: LOAD_MS });
  await page.waitForTimeout(6000);
  return page;
};

const saveStill = async (page, name) => {
  const png = await page.screenshot({ timeout: LOAD_MS });
  await sharp(png)
    .resize({ width: STILL_WIDTH, withoutEnlargement: true })
    .jpeg({ quality: 84, mozjpeg: true })
    .toFile(path.join(MEDIA, `${name}.jpg`));
};

const still =
  (name, time, prepare, screen = 'laptop') =>
  async (browser) => {
    const page = await openDesk(browser, { time, screen });
    await prepare?.(page);
    await saveStill(page, name);
    await page.close();
  };

/** Opens an object with the keyboard and waits until its page can be read. */
const openObject = (hotspot, panel) => async (page) => {
  await page.getByTestId(hotspot).focus();
  await page.keyboard.press('Enter');
  await page.getByTestId(panel).waitFor({ timeout: LOAD_MS });
  await page.waitForTimeout(6000);
};

// --- The recording -----------------------------------------------------------

const middleOf = async (target, below = 0) => {
  const { x, y, width, height } = await target.boundingBox();
  return [x + width / 2, y + height / 2 + below];
};

/** Moves a page on by single frames and keeps a picture of each. */
const createRecorder = async (
  page,
  dir,
  { fps = FPS, type = 'png', from = 0 } = {},
) => {
  await page.evaluate(() => {
    const pointer = document.createElement('div');
    pointer.id = 'capture-pointer';
    pointer.innerHTML =
      '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M5 2v17l4.5-4.2 2.9 6.6 2.9-1.3-2.9-6.4H19z" fill="#fff" stroke="#111" stroke-width="1.4"/></svg>';
    pointer.style.cssText =
      'position:fixed;left:-5px;top:-2px;z-index:2147483647;pointer-events:none';
    document.body.append(pointer);
  });
  // Far enough ahead that the page's clock has not passed it on arrival.
  const now = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(now + 20_000);
  let count = from;
  let at = [0, 0];

  const movePointer = async (x, y) => {
    at = [x, y];
    await page.mouse.move(x, y);
    await page.evaluate(([px, py]) => {
      const pointer = document.getElementById('capture-pointer');
      pointer.style.transform = `translate(${px}px, ${py}px)`;
    }, at);
  };
  const frame = async () => {
    const step = 1000 / fps;
    await page.clock.fastForward(step);
    // CSS transitions follow the browser's own clock.
    await page.evaluate((ms) => {
      for (const animation of document.getAnimations()) {
        if (animation.playState === 'finished') continue;
        animation.pause();
        const end = animation.effect?.getComputedTiming().endTime ?? 0;
        const next = Number(animation.currentTime ?? 0) + ms;
        if (Number.isFinite(end) && next >= end) animation.finish();
        else animation.currentTime = next;
      }
      // So do films. This one plays on, but hardly.
      const film = document.querySelector('video');
      if (!film) return;
      film.playbackRate = 0.0625;
      film.dataset.at = Number(film.dataset.at ?? 0) + ms / 1000;
      film.currentTime = Number(film.dataset.at);
      return new Promise((done) => {
        film.addEventListener('seeked', done, { once: true });
        setTimeout(done, 1000);
      });
    }, step);
    await page.screenshot({
      path: path.join(dir, `${String(count).padStart(4, '0')}.${type}`),
      ...(type === 'jpg' && { type: 'jpeg', quality: 95 }),
      timeout: LOAD_MS,
    });
    count += 1;
  };

  const ease = (t) => t * t * (3 - 2 * t);
  return {
    movePointer,
    frames: () => count,
    hold: async (seconds) => {
      for (let i = 0; i < seconds * fps; i++) await frame();
    },
    glide: async (x, y, seconds) => {
      const [x0, y0] = at;
      const frames = Math.round(seconds * fps);
      for (let i = 1; i <= frames; i++) {
        const t = ease(i / frames);
        await movePointer(x0 + (x - x0) * t, y0 + (y - y0) * t);
        await frame();
      }
    },
    click: () => page.mouse.click(...at),
    press: () => page.mouse.down(),
    release: () => page.mouse.up(),
  };
};

// In the bottom middle of the desk, clear of everything.
const REST = [480, 555];

const recordDemo = async (browser) => {
  const page = await openDesk(browser, {
    time: 'evening',
    screen: 'recording',
  });
  const { movePointer, hold, glide, click } = await createRecorder(
    page,
    FRAMES,
  );
  await movePointer(...REST);

  await hold(0.5);
  await glide(450, 405, 0.8);
  await hold(0.4);
  await click();
  await hold(3.2);
  const next = page.getByRole('button', { name: 'Next page' });
  await glide(...(await middleOf(next)), 0.6);
  await click();
  await hold(2);
  await page.keyboard.press('Escape');
  await hold(1);

  await glide(630, 309, 0.6);
  await hold(0.4);
  await click();
  await hold(3);
  await page.keyboard.press('Escape');
  await hold(1);
  await glide(...REST, 0.6);

  // The scene has film grain, which GIF stores badly. Average it away where
  // little changes, and leave what moves alone.
  const limits = [0, 1, 2].map((i) => `${i}a=0.05:${i}b=0.08`).join(':');
  const filter =
    `scale=${GIF_WIDTH}:-1:flags=lanczos,atadenoise=${limits}:s=9,split[a][b];` +
    '[a]palettegen=max_colors=160[p];' +
    '[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle';
  execFileSync(
    'ffmpeg',
    [
      ...['-y', '-v', 'error', '-framerate', String(FPS)],
      ...['-i', path.join(FRAMES, '%04d.png'), '-filter_complex', filter],
      path.join(MEDIA, 'demo.gif'),
    ],
    { stdio: 'inherit' },
  );
};

/**
 * The clip in Atelier's own book. The desk through the day, and in the evening
 * the globe is turned and the card catalogue opened. No project book opens, so
 * it can't be mistaken for that project. make_video.py fades between the times.
 */
const recordClip = async (browser, out) => {
  const dir = path.join(out, 'frames');
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const marks = {};
  let count = 0;

  const atTime = async (time, act) => {
    const page = await openDesk(browser, { time, screen: 'clip' });
    const recorder = await createRecorder(page, dir, {
      fps: CLIP_FPS,
      type: 'jpg',
      from: count,
    });
    const mark = (name) => (marks[name] = recorder.frames() / CLIP_FPS);
    await recorder.movePointer(600, 900);
    mark(time);
    await act({ ...recorder, page, mark });
    count = recorder.frames();
    await page.close();
  };

  await atTime('morning', ({ hold }) => hold(1.8));
  await atTime('day', ({ hold }) => hold(1.8));
  await atTime(
    'evening',
    async ({ page, mark, hold, glide, press, release, click }) => {
      await hold(0.9);
      const [x, y] = await middleOf(page.getByTestId('globe-hotspot'));
      await glide(x - 30, y, 0.9);
      await hold(0.3);
      mark('globe');
      await press();
      await glide(x + 45, y, 0.5);
      await release();
      await hold(1.8);
      await glide(
        ...(await middleOf(page.getByTestId('skills-catalog-hotspot'), -30)),
        1,
      );
      await hold(0.4);
      mark('skills');
      await click();
      await hold(4);
      await page.keyboard.press('Escape');
      await hold(1.4);
    },
  );
  await atTime('night', ({ hold }) => hold(2.4));

  const times = Array.from({ length: count }, (_, i) => i / CLIP_FPS);
  await writeFile(
    path.join(out, 'frames.json'),
    JSON.stringify({ marks, times }),
  );
  console.log(marks);
};

// --- What to take ------------------------------------------------------------

const SHOTS = {
  morning: still('morning', 'morning'),
  day: still('day', 'day'),
  evening: still('evening', 'evening'),
  night: still('night', 'night'),
  book: still(
    'open-book',
    'evening',
    openObject('hero-book', 'project-panel-atelier'),
  ),
  phone: still('phone', 'evening', undefined, 'phone'),
  names: still(
    'phone-names',
    'evening',
    async (page) => {
      await page.getByTestId('names-toggle').tap();
      await page.waitForTimeout(3000);
    },
    'phone',
  ),
  page: still(
    'phone-page',
    'evening',
    openObject('hero-book', 'project-panel-atelier'),
    'phone',
  ),
  demo: recordDemo,
};

const names = args.clip ? [] : (args.only?.split(',') ?? Object.keys(SHOTS));
for (const name of names) {
  if (!SHOTS[name]) throw new Error(`No such shot: ${name}`);
}

await mkdir(MEDIA, { recursive: true });
const FRAMES = await mkdtemp(path.join(tmpdir(), 'atelier-showcase-'));
const browser = await launch();
try {
  if (args.clip) await recordClip(browser, path.resolve(args.clip));
  for (const name of names) {
    await SHOTS[name](browser);
    console.log(`[showcase] ${name}`);
  }
} finally {
  await browser.close();
  await rm(FRAMES, { recursive: true, force: true });
}
