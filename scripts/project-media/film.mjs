// Shared by the recordings: a page at twice the size, filmed as screenshots,
// because a screencast ignores the pixel ratio.
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const { chromium } = createRequire(import.meta.url)('playwright');

/** Opens a browser, hands `record` what it needs, and closes it again. */
export async function withStudio(out, record) {
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
  });
  /** 5:4 by default, the shape of the picture on the page. */
  const open = async (options = {}) => {
    const context = await browser.newContext({
      viewport: { width: 1200, height: 960 },
      deviceScaleFactor: 2,
      ...options,
    });
    const page = await context.newPage();
    // The button that Next.js adds in development is not part of an app.
    await page.addInitScript(() => {
      const style = document.createElement('style');
      style.textContent = 'nextjs-portal { display: none }';
      document.addEventListener('DOMContentLoaded', () =>
        document.head.append(style),
      );
    });
    return page;
  };
  /**
   * Films `page` while `act` runs. `mark(name)` notes a moment, and
   * `cut(other)` goes on with another page.
   */
  const film = async (page, act) => {
    let shown = page;
    const frames = join(out, 'frames');
    rmSync(frames, { recursive: true, force: true });
    mkdirSync(frames);
    const times = [];
    const marks = {};
    let isOver = false;
    const filming = (async () => {
      while (!isOver) {
        const name = `${String(times.length).padStart(4, '0')}.jpg`;
        times.push(Date.now() / 1000);
        await shown.screenshot({
          path: join(frames, name),
          type: 'jpeg',
          quality: 95,
        });
      }
    })();
    try {
      await act(
        (name) => {
          marks[name] = Math.round((Date.now() / 1000 - times[0]) * 10) / 10;
        },
        (other) => {
          shown = other;
        },
      );
    } finally {
      isOver = true;
      await filming;
    }
    writeFileSync(join(out, 'frames.json'), JSON.stringify({ marks, times }));
    console.log(`${times.length} frames`, marks);
  };
  const still = (target, name) =>
    target.screenshot({ path: join(out, `${name}.png`) });
  try {
    await record({ open, film, still });
  } finally {
    await browser.close();
  }
}
