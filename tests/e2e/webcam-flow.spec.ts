/**
 * Webcam opt-in flow — the only e2e verifier of the "fully tears down media
 * streams" acceptance criterion from Phase 8. Exercises four scenarios:
 *
 *   1. Granted  — toggle flips on, parallax offset goes non-zero
 *   2. Denied   — toggle stays off, denied copy renders
 *   3. Teardown — toggle off → stream.readyState === 'ended'
 *   4. ReducedMotion — getUserMedia must never fire
 *
 * DeviceOrientation flow is **deferred to a Playwright-on-mobile future spec**
 * (Phase 10) because Playwright's `DeviceOrientationEvent` synthesis on
 * desktop browsers is not first-class.
 */
import { expect, test } from '@playwright/test';
import { dismissIntro } from './fixtures/dismiss-intro';
import {
  getGumCallCount,
  installFaceWebcam,
  installWebcamMock,
  moveFace,
} from './fixtures/webcam-mock';
import { SCENE_LOAD_MS } from './fixtures/scene-load';

// Intentionally leave the IntroOverlay mounted — the WebcamToggle lives
// inside it and the spec exercises the in-overlay enable / disable flow.

test('granted path: toggle enables webcam parallax, stream persists', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await installWebcamMock(page, 'granted');
  await page.goto('/');
  await expect(page.getByTestId('scene-canvas')).toBeAttached({
    timeout: SCENE_LOAD_MS,
  });
  const toggle = page.getByTestId('webcam-toggle');
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');

  await toggle.click();

  await expect(toggle).toHaveAttribute('aria-pressed', 'true', {
    timeout: 15_000,
  });
  await expect(toggle).toContainText(/Disable/i);

  // Confirm the stream is live through the dev-only debug hook.
  const isLive = await page.evaluate(() => {
    const w = window as unknown as {
      __atelier?: { activeStream: () => MediaStream | null };
    };
    const stream = w.__atelier?.activeStream() ?? null;
    if (!stream) return false;
    return stream.getTracks().every((t) => t.readyState === 'live');
  });
  expect(isLive).toBe(true);
});

test('denied path: toggle stays off, inline denied copy renders', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await installWebcamMock(page, 'denied');
  await page.goto('/');
  await expect(page.getByTestId('scene-canvas')).toBeAttached({
    timeout: SCENE_LOAD_MS,
  });
  const toggle = page.getByTestId('webcam-toggle');
  await toggle.click();
  await expect(page.getByTestId('webcam-toggle-error')).toBeVisible({
    timeout: 15_000,
  });
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
});

test('teardown path: second click stops every track', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await installWebcamMock(page, 'granted');
  await page.goto('/');
  await expect(page.getByTestId('scene-canvas')).toBeAttached({
    timeout: SCENE_LOAD_MS,
  });
  const toggle = page.getByTestId('webcam-toggle');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true', {
    timeout: 15_000,
  });

  // Grab a reference to the stream's tracks before teardown.
  const snapshot = await page.evaluate(() => {
    const w = window as unknown as {
      __atelier?: { activeStream: () => MediaStream | null };
    };
    const stream = w.__atelier?.activeStream() ?? null;
    if (!stream) return null;
    const tracks = stream.getTracks();
    (
      window as unknown as { __capturedTracks?: MediaStreamTrack[] }
    ).__capturedTracks = tracks;
    return tracks.length;
  });
  expect(snapshot).toBeGreaterThan(0);

  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false', {
    timeout: 15_000,
  });

  // Confirm each captured track is now ended.
  const endedAll = await page.evaluate(() => {
    const tracks =
      (window as unknown as { __capturedTracks?: MediaStreamTrack[] })
        .__capturedTracks ?? [];
    return tracks.length > 0 && tracks.every((t) => t.readyState === 'ended');
  });
  expect(endedAll).toBe(true);

  // And the active-stream slot is cleared.
  const clear = await page.evaluate(() => {
    const w = window as unknown as {
      __atelier?: { activeStream: () => MediaStream | null };
    };
    return w.__atelier?.activeStream() ?? null;
  });
  expect(clear).toBeNull();
});

test('reduced-motion short-circuit: getUserMedia is never called', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await installWebcamMock(page, 'granted');
  await page.goto('/');
  await expect(page.getByTestId('scene-canvas')).toBeAttached({
    timeout: SCENE_LOAD_MS,
  });
  const toggle = page.getByTestId('webcam-toggle');
  await toggle.click();
  await expect(page.getByTestId('webcam-toggle-error')).toBeVisible({
    timeout: 15_000,
  });
  const calls = await getGumCallCount(page);
  expect(calls).toBe(0);
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
});

test('head control opens, scrolls and closes a page without mouse or keys', async ({
  page,
}) => {
  // Four gestures in a row, each with its own limit below. Together they can
  // take longer than the usual two minutes where the scene is drawn without a
  // graphics card.
  test.setTimeout(240_000);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await dismissIntro(page);
  await installFaceWebcam(page);
  await page.goto('/?time=evening');
  await page.getByTestId('webcam-toggle').click();
  const sign = page.getByTestId('head-sign');
  // The tracker comes from this site, so this also fails if its files are
  // missing or the security policy blocks them.
  await expect(sign).toHaveAttribute('data-status', 'tracking', {
    timeout: 60_000,
  });

  const phase = () =>
    page.evaluate(() =>
      (
        window as unknown as { __atelier: { scenePhase: () => string } }
      ).__atelier.scenePhase(),
    );
  const offsetX = () =>
    page.evaluate(
      () =>
        (
          window as unknown as {
            __atelier: { parallaxOffset: () => { x: number } };
          }
        ).__atelier.parallaxOffset().x,
    );

  await moveFace(page, { x: -24 });
  await expect.poll(offsetX).toBeGreaterThan(0.05);
  await expect.poll(phase, { timeout: 30_000 }).toBe('open');

  await moveFace(page, { x: 0 });
  await expect.poll(offsetX).toBeLessThan(0.02);
  const scrolled = () =>
    page.locator('[data-head-scroll]').evaluate((el) => el.scrollTop);
  await page.waitForTimeout(1000);
  await moveFace(page, { y: 24 });
  await expect.poll(scrolled, { timeout: 30_000 }).toBeGreaterThan(50);

  await moveFace(page, { x: -44, y: 0 });
  // Also says what the head control saw, should this ever fail.
  await expect
    .poll(
      async () => ({
        phase: await phase(),
        offsetX: await offsetX(),
        status: await sign.getAttribute('data-status'),
      }),
      { timeout: 30_000 },
    )
    .toMatchObject({ phase: 'closed' });
});

test('the sign says when the face is gone, and switches the camera off', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await dismissIntro(page);
  await installFaceWebcam(page);
  await page.goto('/?time=evening');
  await page.getByTestId('webcam-toggle').click();
  const sign = page.getByTestId('head-sign');
  await expect(sign).toHaveAttribute('data-status', 'tracking', {
    timeout: 60_000,
  });
  await moveFace(page, { isHere: false });
  await expect(sign).toHaveAttribute('data-status', 'looking');
  // By keyboard: the badge of the development server covers this corner.
  await sign.getByRole('button', { name: 'Turn off' }).press('Enter');
  await expect(sign).toHaveCount(0);
  await expect(page.getByTestId('webcam-toggle')).toHaveAttribute(
    'aria-pressed',
    'false',
  );
});
