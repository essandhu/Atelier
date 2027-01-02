import { expect, test, type Page } from '@playwright/test';
import { dismissIntro } from './fixtures/dismiss-intro';
import { installFaceWebcam, moveFace } from './fixtures/webcam-mock';
import { SCENE_LOAD_MS } from './fixtures/scene-load';

const open = async (page: Page): Promise<void> => {
  const book = page.getByTestId('project-book-twitch-chat-lab');
  await expect(book).toBeAttached({ timeout: SCENE_LOAD_MS });
  await book.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('project-panel-twitch-chat-lab')).toBeVisible({
    timeout: 90_000,
  });
};
const currentPage = (page: Page) =>
  page.getByRole('navigation', { name: 'Pages' }).locator('[aria-current]');

test.describe('on a phone', () => {
  test.use({
    viewport: { width: 390, height: 664 },
    hasTouch: true,
    isMobile: true,
  });

  test('plays the demo, and turns pages by swipe and by button', async ({
    page,
  }) => {
    await dismissIntro(page);
    await page.goto('/?time=evening');
    await open(page);
    const video = page.getByTestId('demo-video');
    await expect
      .poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime))
      .toBeGreaterThan(0);

    // A real finger, so that the browser's own snapping is part of the test.
    const finger = await page.context().newCDPSession(page);
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x?: number) =>
      finger.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: x === undefined ? [] : [{ x, y: 500 }],
      });
    await touch('touchStart', 320);
    for (let x = 300; x >= 60; x -= 20) {
      await touch('touchMove', x);
      await page.waitForTimeout(16);
    }
    await touch('touchEnd');
    await expect(currentPage(page)).toHaveText('How it works');
    await expect
      .poll(() => video.evaluate((v: HTMLVideoElement) => v.paused))
      .toBe(true);

    await page.getByRole('button', { name: 'Next page' }).tap();
    await expect(currentPage(page)).toHaveText('Details');
    await page.getByRole('button', { name: 'See it' }).tap();
    await expect(currentPage(page)).toHaveText('See it');

    // Nothing may stick out sideways.
    for (const el of await page.locator('.picture-book-scroll').all()) {
      const extra = await el.evaluate((e) => e.scrollWidth - e.clientWidth);
      expect(extra).toBeLessThanOrEqual(0);
    }
  });
});

test('text at twice the size still scrolls into view', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await dismissIntro(page);
  await page.goto('/?time=evening');
  await open(page);
  await page.addStyleTag({ content: 'html { font-size: 200% !important }' });
  await expect(page.getByTestId('demo-video')).toHaveJSProperty('paused', true);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  const details = page.getByRole('group', { name: 'Details' });
  await page.keyboard.press('End');
  await expect
    .poll(() => details.evaluate((e) => e.scrollTop))
    .toBeGreaterThan(50);
  await expect(
    details.getByRole('link', { name: 'Source on GitHub' }),
  ).toBeInViewport();
});

test('a click leaves the book open, and the head turns its page', async ({
  page,
}) => {
  test.setTimeout(360_000);
  await page.setViewportSize({ width: 900, height: 600 });
  await dismissIntro(page);
  await installFaceWebcam(page);
  await page.goto('/?time=evening');
  await page.getByTestId('webcam-toggle').click();
  const sign = page.getByTestId('head-sign');
  await expect(sign).toHaveAttribute('data-status', 'tracking', {
    timeout: 60_000,
  });
  await open(page);
  await expect(sign).toHaveAttribute('data-place', 'book');
  // A click on a page, where the scene has no object behind it.
  await page.getByRole('img', { name: /during a raid/ }).click();
  await page.waitForTimeout(2000);
  await moveFace(page, { x: -44 });
  await expect(currentPage(page)).toHaveText('How it works', {
    timeout: 90_000,
  });
  await expect(page.getByTestId('project-panel-twitch-chat-lab')).toBeVisible();
});
