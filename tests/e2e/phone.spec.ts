import { expect, test, type Page } from '@playwright/test';
import { dismissIntro } from './fixtures/dismiss-intro';
import { SCENE_LOAD_MS } from './fixtures/scene-load';

// A phone held upright, without the browser's bars.
test.use({
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});

/** Where an object is on the screen, from the thread that ends on it. */
const whereIs = async (
  page: Page,
  object: string,
): Promise<{ x: number; y: number }> =>
  page.evaluate((id) => {
    const names = [...document.querySelectorAll<HTMLElement>('.object-name')];
    const lines = document.querySelectorAll('.object-names line');
    const line = lines[names.findIndex((name) => name.dataset.object === id)];
    return {
      x: Number(line?.getAttribute('x1')),
      y: Number(line?.getAttribute('y1')),
    };
  }, object);

// The globe stands elsewhere on a phone; the card stays where it is.
for (const [object, title] of [
  ['globe', 'Texas, United States'],
  ['contact', 'Erick Sandhu'],
] as const) {
  test(`a tap on the ${object} opens it, and its close button closes it`, async ({
    page,
  }) => {
    await dismissIntro(page);
    await page.goto('/?time=evening');
    await expect(page.getByTestId('globe-hotspot')).toBeAttached({
      timeout: SCENE_LOAD_MS,
    });
    const toggle = page.getByTestId('names-toggle');
    await toggle.tap();
    await expect
      .poll(async () => (await whereIs(page, object)).y)
      .toBeGreaterThan(0);
    const at = await whereIs(page, object);
    await toggle.tap();
    await page.touchscreen.tap(at.x, at.y);
    const dialog = page.getByRole('dialog', { name: title });
    await expect(dialog).toBeVisible();
    const close = dialog.getByRole('button', { name: 'Close panel' });
    expect((await close.boundingBox())!.width).toBeGreaterThanOrEqual(44);
    await close.tap();
    await expect(dialog).toBeHidden();
  });
}
