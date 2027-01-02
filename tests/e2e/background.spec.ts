import { expect, test } from '@playwright/test';
import { dismissIntro } from './fixtures/dismiss-intro';
import { TAB_ORDER } from '../../src/interaction/tab-order';
import { SCENE_LOAD_MS } from './fixtures/scene-load';

const STATES = ['morning', 'day', 'evening', 'night'] as const;

test.describe('background (Phase 7)', () => {
  test.beforeEach(async ({ page }) => {
    await dismissIntro(page);
  });

  test('bookshelf and wall pictures render after scene load', async ({
    page,
  }) => {
    await page.goto('/?time=evening');
    await expect(
      page.getByTestId('scene-canvas').locator('canvas'),
    ).toBeAttached({ timeout: SCENE_LOAD_MS });

    await expect(page.getByTestId('bookshelf-anchor')).toBeAttached();
    await expect(page.getByTestId('wall-picture-github')).toBeAttached({
      timeout: SCENE_LOAD_MS,
    });
  });

  test('each picture is a link to the profile it comes from', async ({
    page,
    context,
  }) => {
    await page.goto('/?time=evening');
    for (const [id, name, href] of [
      ['linkedin', 'LinkedIn', 'https://linkedin.com/in/erick-sandhu'],
      ['github', 'GitHub', 'https://github.com/essandhu'],
    ] as const) {
      const link = page.getByTestId(`wall-picture-${id}`);
      await expect(link).toBeAttached({ timeout: SCENE_LOAD_MS });
      await expect(link).toHaveAttribute('href', href);
      await expect(link).toHaveAccessibleName(
        `Erick Sandhu on ${name}, opens in a new tab`,
      );
    }

    // Both sites are answered here, so the test does not depend on them.
    await context.route(/linkedin\.com|github\.com/, (route) =>
      route.fulfill({ contentType: 'text/html', body: 'A profile' }),
    );
    await page.getByTestId('wall-picture-github').focus();
    const opened = context.waitForEvent('page');
    await page.keyboard.press('Enter');
    expect((await opened).url()).toBe('https://github.com/essandhu');
  });

  test('background anchors are not in the focus path', async ({ page }) => {
    await page.goto('/?time=evening');
    await expect(
      page.getByTestId('scene-canvas').locator('canvas'),
    ).toBeAttached({ timeout: SCENE_LOAD_MS });
    // Before the objects are there, Tab has nothing to walk through.
    await expect(page.getByTestId('hero-book')).toBeAttached({
      timeout: SCENE_LOAD_MS,
    });

    await page.evaluate(() => {
      (document.activeElement as HTMLElement | null)?.blur?.();
      document.body.focus();
    });

    const steps = Object.values(TAB_ORDER).length + 2;
    for (let i = 0; i < steps; i++) {
      await page.keyboard.press('Tab');
      const focusedTestId = await page.evaluate(
        () =>
          (document.activeElement as HTMLElement | null)?.getAttribute(
            'data-testid',
          ) ?? null,
      );
      expect(focusedTestId).not.toBe('bookshelf-anchor');
    }
  });

  test('per-state smoke — background renders for every ?time= override', async ({
    page,
  }) => {
    for (const state of STATES) {
      await page.goto(`/?time=${state}`);
      await expect(
        page.getByTestId('scene-canvas').locator('canvas'),
      ).toBeAttached({ timeout: SCENE_LOAD_MS });

      const resolved = page.locator(
        `[data-testid="resolved-state"][data-state="${state}"]`,
      );
      await expect(resolved).toBeAttached({ timeout: SCENE_LOAD_MS });

      await expect(page.getByTestId('bookshelf-anchor')).toBeAttached();
      await expect(page.getByTestId('wall-picture-github')).toBeAttached({
      timeout: SCENE_LOAD_MS,
    });
    }
  });
});

