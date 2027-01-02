// Records the pictures for SynapseOMS's book, from the real system with its
// simulated exchange. See README.md. Usage: node synapse-oms.mjs <out>
import { withStudio } from './film.mjs';

const [out] = process.argv.slice(2);
const APP = process.env.APP_URL ?? 'http://localhost:3000';
const PASSPHRASE = 'DemoPassphrase123!';
const SEED = [
  ['AAPL', '25'],
  ['MSFT', '15'],
  ['GOOG', '10'],
  ['BTC-USD', '0.15'],
  ['ETH-USD', '2'],
];

const newest = async () =>
  (await (await fetch(`${APP}/api/v1/orders?limit=1`)).json())?.[0];
/** Waits until the order that was just placed has filled. */
const filled = async (before) => {
  for (let n = 0; n < 40; n++) {
    const order = await newest();
    if (order && order.id !== before?.id && order.status === 'filled') return;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`Not filled: ${JSON.stringify(await newest())}`);
};
const choose = async (page, symbol) => {
  await page.locator('#instrument-select').selectOption(symbol);
  const venue = page.locator('#venue-select');
  // An update of the venues can set it back, so it is chosen until it stays.
  for (let n = 0; n < 5; n++) {
    await venue.selectOption('sim-exchange');
    await page.waitForTimeout(500);
    if ((await venue.inputValue()) === 'sim-exchange') return;
  }
};
const quantity = (page) => page.locator('input[placeholder="0"]').first();

await withStudio(out, async ({ open, film, still }) => {
  const page = await open();
  await page.goto(APP);
  const start = page.getByText('Get Started');
  const submit = page.getByText('Submit Order');
  await start.or(submit).waitFor();
  if (await start.isVisible()) {
    await start.click();
    const passwords = page.locator('input[type="password"]');
    await passwords.nth(0).fill(PASSPHRASE);
    await passwords.nth(1).fill(PASSPHRASE);
    await page.getByText('Set Passphrase').click();
    await page.getByText('Start with Simulator').click();
    await page.getByText('Skip to Finish').click();
    await page.getByText('Open Trading Terminal').click();
    await submit.waitFor();
  }
  await page.getByText('All', { exact: true }).click();
  if (!(await newest())) {
    for (const [symbol, amount] of SEED) {
      await choose(page, symbol);
      await page.getByRole('button', { name: 'Buy' }).click();
      await quantity(page).fill(amount);
      const before = await newest();
      await submit.click();
      await filled(before);
      await page.waitForTimeout(800);
    }
  }
  await page.getByText('Filled', { exact: true }).first().click();
  await page.waitForTimeout(2500);

  await film(page, async (mark) => {
    await page.waitForTimeout(3000);
    mark('ticket');
    await page.waitForTimeout(1500);
    await choose(page, 'SOL-USD');
    await page.getByRole('button', { name: 'Buy' }).click();
    await quantity(page).clear();
    await quantity(page).pressSequentially('20', { delay: 300 });
    await page.waitForTimeout(900);
    const before = await newest();
    mark('submit');
    await submit.click();
    await filled(before);
    mark('filled');
    await page.waitForTimeout(3500);
    mark('portfolio');
    await page.getByRole('link', { name: 'Portfolio' }).click();
    await page.waitForTimeout(6000);
    mark('end');
  });
  await still(page, 'portfolio');

  // More than the risk engine allows in one holding.
  await page.getByRole('link', { name: 'Blotter' }).click();
  await choose(page, 'BTC-USD');
  await page.getByRole('button', { name: 'Buy' }).click();
  await quantity(page).fill('1.2');
  await submit.click();
  await page.waitForTimeout(1500);
  // The list shows a refusal after it has loaded again.
  await page.reload();
  await submit.waitFor();
  await page.getByText('All', { exact: true }).click();
  await page.getByText('Hide Ticket').click();
  await page.waitForTimeout(2500);
  await still(page, 'refused');
});
