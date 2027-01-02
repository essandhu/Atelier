// Records the pictures for Artisan's book, from the real app with the practice
// agent of its own repository, which spends nothing. See README.md.
// Usage: node artisan.mjs <address of a run that waits for approval> <out>
import { withStudio } from './film.mjs';

const [run, out] = process.argv.slice(2);

await withStudio(out, async ({ open, film, still }) => {
  const page = await open();
  await page.goto(run);
  const approve = page.getByRole('button', { name: 'Approve and start' });
  await approve.waitFor();
  await page.waitForTimeout(1500);
  await still(page, 'brief');
  await film(page, async (mark) => {
    await page.waitForTimeout(2500);
    mark('approve');
    await approve.click();
    await page.getByText('Checking the work').first().waitFor();
    mark('checks');
    await page
      .getByText(/is open$/)
      .first()
      .waitFor();
    mark('open');
    await page.waitForTimeout(4500);
    mark('end');
  });
  await still(page, 'done');
  await page
    .getByText(/^Changes 1/)
    .first()
    .click();
  await page.waitForTimeout(1000);
  await still(page, 'changes');
  await page
    .getByText(/^Checks$/)
    .last()
    .click();
  await page.waitForTimeout(1000);
  await still(page, 'checks');
});
