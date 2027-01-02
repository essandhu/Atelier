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

/** Parts of the open book, which compile a graphics program each. */
const BOOK_PARTS = ['paperLeft', 'leafBack', 'endpaper'];

test('opening and closing the card does not build the books again', async ({
  page,
}) => {
  // Each program holds a phone up for a tenth of a second or more. The books
  // once built theirs at every step, and the movement could not be seen.
  await page.addInitScript(() => {
    const built: string[] = [];
    (window as unknown as { programsBuilt: string[] }).programsBuilt = built;
    const names = new WeakMap<WebGLShader, string>();
    const gl = WebGL2RenderingContext.prototype;
    const { shaderSource, attachShader } = gl;
    gl.shaderSource = function (shader, source) {
      names.set(shader, /#define SHADER_NAME (.*)/.exec(source)?.[1] ?? '');
      shaderSource.call(this, shader, source);
    };
    gl.attachShader = function (program, shader) {
      if (this.getShaderParameter(shader, this.SHADER_TYPE) === this.VERTEX_SHADER) {
        built.push(names.get(shader) ?? '');
      }
      attachShader.call(this, program, shader);
    };
  });
  const bookParts = (): Promise<string[]> =>
    page.evaluate(
      (parts) =>
        (window as unknown as { programsBuilt: string[] }).programsBuilt.filter(
          (name) => parts.includes(name),
        ),
      BOOK_PARTS,
    );

  await dismissIntro(page);
  await page.goto('/?time=evening');
  const card = page.getByTestId('contact-card');
  await expect(card).toBeAttached({ timeout: SCENE_LOAD_MS });
  // The books can load long after the card.
  await expect
    .poll(bookParts, { timeout: SCENE_LOAD_MS })
    .toEqual(expect.arrayContaining(BOOK_PARTS));
  const before = await bookParts();

  await card.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Erick Sandhu' });
  await expect(dialog).toBeVisible({ timeout: 45_000 });
  await dialog.getByRole('button', { name: 'Close panel' }).tap();
  await expect(dialog).toBeHidden();
  await expect
    .poll(() =>
      page.evaluate(() =>
        (
          window as unknown as { __atelier?: { scenePhase?: () => string } }
        ).__atelier?.scenePhase?.(),
      ),
    )
    .toBe('closed');
  expect(await bookParts()).toEqual(before);
});
