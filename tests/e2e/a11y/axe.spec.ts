import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { dismissIntro } from '../fixtures/dismiss-intro';
import { SCENE_LOAD_MS } from '../fixtures/scene-load';

/**
 * axe-core baseline (P9-05).
 *
 * Blocking threshold is `impact: serious | critical`. Minor and moderate
 * findings are not blocking but are logged so they stay visible. The
 * matrix covers:
 *   - `/` in all four time-of-day states (palette contrast is the
 *     most state-sensitive axe rule family)
 *   - `/fallback` (no-JS page)
 *   - Each open panel (project, skills, globe)
 *
 * See `tests/e2e/a11y/README.md` for the full matrix + how to reproduce
 * locally.
 */

const BLOCKING_IMPACTS: Array<'serious' | 'critical'> = ['serious', 'critical'];

const runAxe = async (page: Page, label: string): Promise<void> => {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'best-practice'])
    // `tabindex` conflicts with the deliberate TAB_ORDER architecture
    // (docs/keyboard-nav.md + src/interaction/tab-order.ts). Positive
    // tabindex values are how we model "sparse focus on a diegetic scene"
    // — disabling the rule is the only way to keep the rest of the axe
    // suite green against our intentional design.
    .disableRules(['tabindex'])
    .analyze();

  const blocking = results.violations.filter((v) =>
    BLOCKING_IMPACTS.includes(v.impact as 'serious' | 'critical'),
  );
  const advisory = results.violations.filter(
    (v) => !BLOCKING_IMPACTS.includes(v.impact as 'serious' | 'critical'),
  );

  if (advisory.length > 0) {
    // Non-blocking log — keeps minor/moderate findings visible in CI output
    // without failing the gate. Disposition lives in docs/a11y-audit.md.
    console.log(
      `[axe ${label}] ${advisory.length} non-blocking finding(s):`,
      advisory.map((v) => ({ id: v.id, impact: v.impact })),
    );
  }

  expect
    .soft(blocking, `[axe ${label}] serious/critical violations`)
    .toEqual([]);
  if (blocking.length > 0) {
    // Attach the full payload so the CI log has enough context to act on.
    console.error(
      `[axe ${label}] ${blocking.length} blocking violation(s):`,
      JSON.stringify(blocking, null, 2),
    );
  }
  expect(blocking.length).toBe(0);
};

const waitForScene = async (page: Page): Promise<void> => {
  await expect(page.getByTestId('scene-canvas').locator('canvas')).toBeAttached(
    { timeout: SCENE_LOAD_MS },
  );
};

test.describe('Accessibility — root route', () => {
  const states = ['evening', 'morning', 'day', 'night'] as const;

  for (const state of states) {
    test(`/?time=${state} — zero serious/critical`, async ({ page }) => {
      await dismissIntro(page);
      await page.goto(`/?time=${state}`);
      await waitForScene(page);
      await runAxe(page, `/?time=${state}`);
    });
  }
});

test.describe('Accessibility — page on a 3D object', () => {
  /** Opens a book in the scene and waits until its text is at full size. */
  const openInScene = async (page: Page, hotspot: string) => {
    await page.getByTestId(hotspot).focus();
    await page.keyboard.press('Enter');
    const surface = page.getByTestId('object-panel-frame');
    await expect(surface).toBeVisible({ timeout: 90_000 });

    // Size as drawn: the 3D transform must not shrink text.
    // Takes a few drawn frames, which are seconds apart without a GPU.
    await expect
      .poll(
        () =>
          surface.evaluate(
            (el) =>
              el.getBoundingClientRect().width /
              (el as HTMLElement).offsetWidth,
          ),
        { timeout: 60_000 },
      )
      .toBeGreaterThan(0.98);
    return surface;
  };

  test('open book page is readable, scrolls by keyboard and wheel, and passes axe', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await dismissIntro(page);
    await page.goto('/?time=night');
    await waitForScene(page);
    const surface = await openInScene(page, 'project-book-notch');

    const scrollTop = (): Promise<number> =>
      surface.evaluate((el) => el.scrollTop);
    await expect(page.getByTestId('scroll-cue')).toBeVisible();
    await surface.hover();
    await page.mouse.wheel(0, 100);
    await expect.poll(scrollTop).toBeGreaterThan(50);
    await page.keyboard.press('End');
    await expect(page.getByTestId('scroll-cue')).toBeHidden();
    expect(await scrollTop()).toBeGreaterThan(200);

    await runAxe(page, 'page on an open book');
  });

  test('both pages of the open hero book are readable and pass axe', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await dismissIntro(page);
    await page.goto('/?time=night');
    await waitForScene(page);
    const surface = await openInScene(page, 'hero-book');
    await expect(surface.getByTestId('demo-video')).toBeInViewport();
    await expect(
      surface.getByRole('link', { name: 'Source on GitHub' }),
    ).toBeInViewport();
    await runAxe(page, 'picture book on the open hero book');
  });
});

test.describe('Accessibility — panels', () => {
  // P10-16 wires these panels through `useDockDriver`; under SwiftShader
  // the dock spring takes ~15 s to settle, so the Enter→panel-visible wait
  // needs the reduced-motion shortcut to hit the 2D `PanelFrame` path
  // immediately (see `useDiegeticPresentation`). Axe runs the same
  // a11y tree in either path.
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
  });

  test('project panel open — zero serious/critical', async ({ page }) => {
    await dismissIntro(page);
    await page.goto('/?time=evening');
    await waitForScene(page);
    // The project without pictures, whose page is one text.
    const book = page.getByTestId('project-book-notch');
    await expect(book).toBeAttached({ timeout: SCENE_LOAD_MS });
    await book.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('project-panel-notch')).toBeVisible();
    await runAxe(page, 'project panel open');
  });

  test('every page of a picture book — zero serious/critical', async ({
    page,
  }) => {
    await dismissIntro(page);
    await page.goto('/?time=evening');
    await waitForScene(page);
    const book = page.getByTestId('project-book-twitch-chat-lab');
    await expect(book).toBeAttached({ timeout: SCENE_LOAD_MS });
    await book.focus();
    await page.keyboard.press('Enter');
    await expect(
      page.getByTestId('project-panel-twitch-chat-lab'),
    ).toBeVisible();
    for (const name of ['See it', 'How it works', 'Details']) {
      await expect(page.getByRole('group', { name })).toBeVisible();
      await runAxe(page, `picture book: ${name}`);
      await page.keyboard.press('ArrowRight');
    }
  });

  test('skills-catalog panel open — zero serious/critical', async ({
    page,
  }) => {
    await dismissIntro(page);
    await page.goto('/?time=evening');
    await waitForScene(page);
    await expect(page.getByTestId('skills-catalog-hotspot')).toBeAttached({
      timeout: SCENE_LOAD_MS,
    });
    await page.getByTestId('skills-catalog-hotspot').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('skills-catalog-panel')).toBeVisible();
    await runAxe(page, 'skills-catalog panel open');
  });

  test('globe panel open — zero serious/critical', async ({ page }) => {
    await dismissIntro(page);
    await page.goto('/?time=evening');
    await waitForScene(page);
    await expect(page.getByTestId('globe-hotspot')).toBeAttached({
      timeout: SCENE_LOAD_MS,
    });
    await page.getByTestId('globe-hotspot').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('globe-panel')).toBeVisible();
    await runAxe(page, 'globe panel open');
  });
});

test.describe('Accessibility — fallback route', () => {
  test('/fallback — zero serious/critical', async ({ page }) => {
    await page.goto('/fallback');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await runAxe(page, '/fallback');
  });
});
