import { expect, test, type Page } from '@playwright/test';
import { dismissIntro } from './fixtures/dismiss-intro';
import { SCENE_LOAD_MS } from './fixtures/scene-load';
import projects from '../../src/content/projects';

// Atelier is the open book; the others are the stack, in this order.
const BOOK_IDS = projects.slice(1).map((project) => project.id);

// P10-16 wired ProjectBook / HeroBook / ContactCard / SkillsCatalog through
// `useDockDriver`, whose spring settle takes ~15s under SwiftShader on CI.
// `reducedMotion: 'reduce'` snaps the dock in one frame + mounts the 2D
// `PanelFrame` directly via `useDiegeticPresentation` (see
// `src/interaction/camera-dock/presentation.ts`), so every `data-testid`
// this spec waits on (`project-panel-atelier`, `skills-catalog-panel`,
// `globe-panel`, `events-feed-panel`) becomes visible immediately. Without
// this flag, Tab-driven focus + Enter would time out against the still-in-
// flight dock spring. This is the Stage A acceptance-bullet-1 fix (legacy
// specs still pass post-P10-16).
test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

const focusedTestId = (page: Page): Promise<string | null> =>
  page.evaluate(
    () =>
      (document.activeElement as HTMLElement | null)?.getAttribute(
        'data-testid',
      ) ?? null,
  );

const resetFocusToBody = async (page: Page): Promise<void> => {
  await page.evaluate(() => {
    (document.activeElement as HTMLElement | null)?.blur?.();
    document.body.focus();
  });
};

test('Tab traversal starts at the skip-to-fallback link', async ({ page }) => {
  await dismissIntro(page);
  await page.goto('/?time=evening');
  await expect(page.getByTestId('scene-canvas').locator('canvas')).toBeAttached(
    { timeout: 45_000 },
  );

  await resetFocusToBody(page);
  await page.keyboard.press('Tab');

  const first = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    return el
      ? {
          testId: el.getAttribute('data-testid'),
          tabIndex: el.tabIndex,
          tag: el.tagName.toLowerCase(),
        }
      : null;
  });
  expect(first?.testId).toBe('skip-to-fallback');
});

test('The intro Begin button exposes the documented tabIndex', async ({
  page,
}) => {
  await page.goto('/?time=evening');
  await expect(page.getByTestId('intro-overlay')).toBeAttached({
    timeout: SCENE_LOAD_MS,
  });
  const begin = page.getByTestId('intro-begin');
  await expect(begin).toBeVisible();
  // TAB_ORDER.introBeginButton === 2.
  expect(await begin.getAttribute('tabindex')).toBe('2');
});

test('Tab walks skip → intro Begin → webcam toggle while the intro is visible', async ({
  page,
}) => {
  await page.goto('/?time=evening');
  await expect(page.getByTestId('intro-overlay')).toBeAttached({
    timeout: SCENE_LOAD_MS,
  });
  // WebcamToggle is hidden on narrow viewports; this spec uses the default
  // Playwright viewport (1280×720) so it renders.
  await expect(page.getByTestId('webcam-toggle')).toBeVisible();

  // IntroOverlay auto-focuses Begin (tabIndex=2) on mount. Walk the sequence
  // from there: Shift+Tab back to skip-to-fallback (1), then Tab forward
  // through the full chain.
  await expect.poll(() => focusedTestId(page)).toBe('intro-begin');

  await page.keyboard.press('Shift+Tab');
  expect(await focusedTestId(page)).toBe('skip-to-fallback');

  await page.keyboard.press('Tab');
  expect(await focusedTestId(page)).toBe('intro-begin');

  await page.keyboard.press('Tab');
  expect(await focusedTestId(page)).toBe('webcam-toggle');
});

test('After dismissing intro, Tab walks skip → hero book → project books in TAB_ORDER sequence', async ({
  page,
}) => {
  await dismissIntro(page);
  await page.goto('/?time=evening');
  await expect(page.getByTestId('scene-canvas').locator('canvas')).toBeAttached(
    { timeout: 45_000 },
  );
  await expect(page.getByTestId('project-book-stack')).toBeAttached({
    timeout: SCENE_LOAD_MS,
  });

  await resetFocusToBody(page);

  // Skip link is the first positive-tabIndex stop (TAB_ORDER.skipToFallback = 1).
  await page.keyboard.press('Tab');
  expect(await focusedTestId(page)).toBe('skip-to-fallback');

  // With the intro dismissed, intro-begin and webcam-toggle are unmounted.
  // Next positive-tabIndex stop is the HeroBook at TAB_ORDER.liveActivityBook
  // (= 10), which represents Atelier at the desk centre (P10-09).
  await page.keyboard.press('Tab');
  expect(await focusedTestId(page)).toBe('hero-book');

  // Then the remaining project books in the stack, in src/content/projects
  // manifest order minus the hero (Atelier lives exclusively on the HeroBook).
  const expectedBookIds = BOOK_IDS;
  for (const id of expectedBookIds) {
    await page.keyboard.press('Tab');
    const focused = await focusedTestId(page);
    expect(focused).toBe(`project-book-${id}`);
  }

  // Sanity: stack renders exactly the non-hero projects plus the invisible
  // `project-book-stack` sentinel <div>.
  const stackCount = await page.getByTestId(/^project-book-/).count();
  expect(stackCount).toBe(expectedBookIds.length + 1);
});

test('Tab continues hero → project books → contact-card → skills-catalog → globe → pinboard → wall pictures', async ({
  page,
}) => {
  await dismissIntro(page);
  await page.goto('/?time=evening');
  await expect(page.getByTestId('scene-canvas').locator('canvas')).toBeAttached(
    { timeout: 45_000 },
  );
  await expect(page.getByTestId('contact-card')).toBeAttached({
    timeout: SCENE_LOAD_MS,
  });
  await expect(page.getByTestId('skills-catalog-hotspot')).toBeAttached({
    timeout: SCENE_LOAD_MS,
  });
  await expect(page.getByTestId('globe-hotspot')).toBeAttached({
    timeout: SCENE_LOAD_MS,
  });
  // P10-09 retired LiveActivityBook (which owned the legacy
  // `live-activity-hotspot` on its right page). P10-12's wall pinboard is
  // now the sole keyboard opener for the EventsFeedPanel, tabbed at
  // TAB_ORDER.pinboard = 170 between globe and the reserved eventsFeed
  // slot. Swap the expectation accordingly.
  await expect(page.getByTestId('pinboard-hotspot')).toBeAttached({
    timeout: SCENE_LOAD_MS,
  });

  await resetFocusToBody(page);

  // Skip → hero-book (10) → project books (100 and up) → contact-card (110)
  // → skills-catalog (150) → globe (160) → pinboard hotspot (170).
  // The contact-card slot was added by P10-11 between the project-book
  // range (100..107) and skills-catalog (150).
  await page.keyboard.press('Tab');
  expect(await focusedTestId(page)).toBe('skip-to-fallback');
  await page.keyboard.press('Tab');
  expect(await focusedTestId(page)).toBe('hero-book');
  for (const id of BOOK_IDS) {
    await page.keyboard.press('Tab');
    expect(await focusedTestId(page)).toBe(`project-book-${id}`);
  }
  await page.keyboard.press('Tab');
  expect(await focusedTestId(page)).toBe('contact-card');
  await page.keyboard.press('Tab');
  expect(await focusedTestId(page)).toBe('skills-catalog-hotspot');
  await page.keyboard.press('Tab');
  expect(await focusedTestId(page)).toBe('globe-hotspot');
  await page.keyboard.press('Tab');
  expect(await focusedTestId(page)).toBe('pinboard-hotspot');
  for (const id of ['linkedin', 'github']) {
    await page.keyboard.press('Tab');
    expect(await focusedTestId(page)).toBe(`wall-picture-${id}`);
  }
});

test('Focus restoration — hero-book panel Escape returns focus to the hero hotspot', async ({
  page,
}) => {
  await dismissIntro(page);
  await page.goto('/?time=evening');
  await expect(page.getByTestId('scene-canvas').locator('canvas')).toBeAttached(
    { timeout: 45_000 },
  );
  await expect(page.getByTestId('hero-book')).toBeAttached({
    timeout: SCENE_LOAD_MS,
  });

  await resetFocusToBody(page);
  // Tab to the hero book (first positive-tabIndex stop after the skip link).
  await page.keyboard.press('Tab'); // skip
  await page.keyboard.press('Tab'); // hero = atelier
  expect(await focusedTestId(page)).toBe('hero-book');

  await page.keyboard.press('Enter');
  await expect(page.getByTestId('project-panel-atelier')).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(page.getByTestId('project-panel-atelier')).not.toBeVisible();

  // HeroBook restores focus on `phase === 'closed'` via anchorRef.focus().
  await expect.poll(() => focusedTestId(page)).toBe('hero-book');
});

test('Focus restoration — skills panel Escape returns focus to catalog hotspot', async ({
  page,
}) => {
  await dismissIntro(page);
  await page.goto('/?time=evening');
  await expect(page.getByTestId('scene-canvas').locator('canvas')).toBeAttached(
    { timeout: 45_000 },
  );
  await expect(page.getByTestId('skills-catalog-hotspot')).toBeAttached({
    timeout: SCENE_LOAD_MS,
  });

  await page.getByTestId('skills-catalog-hotspot').focus();
  expect(await focusedTestId(page)).toBe('skills-catalog-hotspot');

  await page.keyboard.press('Enter');
  await expect(page.getByTestId('skills-catalog-panel')).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(page.getByTestId('skills-catalog-panel')).not.toBeVisible();

  // Radix Dialog restores focus to the opener on close; opener was the
  // skills-catalog hotspot.
  await expect.poll(() => focusedTestId(page)).toBe('skills-catalog-hotspot');
});

test('Focus restoration — globe panel Escape returns focus to globe hotspot', async ({
  page,
}) => {
  await dismissIntro(page);
  await page.goto('/?time=evening');
  await expect(page.getByTestId('scene-canvas').locator('canvas')).toBeAttached(
    { timeout: 45_000 },
  );
  await expect(page.getByTestId('globe-hotspot')).toBeAttached({
    timeout: SCENE_LOAD_MS,
  });

  await page.getByTestId('globe-hotspot').focus();
  expect(await focusedTestId(page)).toBe('globe-hotspot');

  await page.keyboard.press('Enter');
  await expect(page.getByTestId('globe-panel')).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(page.getByTestId('globe-panel')).not.toBeVisible();

  await expect.poll(() => focusedTestId(page)).toBe('globe-hotspot');
});

test('Focus restoration — events panel Escape returns focus to pinboard hotspot', async ({
  page,
}) => {
  await dismissIntro(page);
  await page.goto('/?time=evening');
  await expect(page.getByTestId('scene-canvas').locator('canvas')).toBeAttached(
    { timeout: 45_000 },
  );
  // P10-09 retired the LiveActivityBook; the pinboard is now the keyboard
  // opener for the EventsFeedPanel. Same Radix-dialog focus-return
  // contract, different opener testid.
  await expect(page.getByTestId('pinboard-hotspot')).toBeAttached({
    timeout: SCENE_LOAD_MS,
  });

  await page.getByTestId('pinboard-hotspot').focus();
  expect(await focusedTestId(page)).toBe('pinboard-hotspot');

  await page.keyboard.press('Enter');
  await expect(page.getByTestId('events-feed-panel')).toBeVisible();

  await page.keyboard.press('Escape');
  await expect(page.getByTestId('events-feed-panel')).not.toBeVisible();

  await expect.poll(() => focusedTestId(page)).toBe('pinboard-hotspot');
});

for (const { object, testId, tabs, name } of [
  { object: 'hero book', testId: 'hero-book', tabs: 2, name: 'Atelier' },
  {
    object: 'project book',
    testId: 'project-book-sentinel',
    tabs: 3 + BOOK_IDS.indexOf('sentinel'),
    name: 'Sentinel',
  },
  {
    object: 'contact card',
    testId: 'contact-card',
    tabs: 3 + BOOK_IDS.length,
    name: 'Contact',
  },
  {
    object: 'card catalogue',
    testId: 'skills-catalog-hotspot',
    tabs: 4 + BOOK_IDS.length,
    name: 'Skills',
  },
  { object: 'globe', testId: 'globe-hotspot', tabs: 5 + BOOK_IDS.length, name: 'Location' },
  {
    object: 'pinboard',
    testId: 'pinboard-hotspot',
    tabs: 6 + BOOK_IDS.length,
    name: 'GitHub activity',
  },
]) {
  test(`A focused ${object} is ringed and named on screen`, async ({
    page,
  }) => {
    await dismissIntro(page);
    await page.goto('/?time=evening');
    await expect(page.getByTestId(testId)).toBeAttached({ timeout: SCENE_LOAD_MS });

    // While the scene loads, an object can be in the page a moment before it
    // takes focus. A walk that starts too early passes the whole desk by.
    await expect(async () => {
      const walked = ['skip-to-fallback'];
      await page.getByTestId('skip-to-fallback').focus();
      for (let i = 1; i < tabs; i += 1) {
        await page.keyboard.press('Tab');
        walked.push(String(await focusedTestId(page)));
      }
      expect(walked.at(-1), walked.join(' > ')).toBe(testId);
    }).toPass({ timeout: 2 * SCENE_LOAD_MS });

    const marker = page.getByTestId('object-marker');
    await expect(marker).toContainText(name);
    // The ring has to have a real size and sit on screen.
    await expect
      .poll(async () => {
        const box = await marker
          .locator('.object-marker-ring')
          .boundingBox();
        return box !== null && box.width > 40 && box.height > 15 && box.x > 0;
      })
      .toBe(true);
  });
}
