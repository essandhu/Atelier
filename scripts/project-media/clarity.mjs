// Records the pictures for Clarity's book. The app is real, and plays back
// runs that its repository recorded with a local model (qwen3:4b), faster
// than they ran. See README.md. Usage: node clarity.mjs <repository> <out>
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { withStudio } from './film.mjs';

const [repo, out] = process.argv.slice(2);
const APP = process.env.APP_URL ?? 'http://localhost:3000';
const fixtures = join(repo, 'apps/web/fixtures');
const read = (path) => readFileSync(join(fixtures, path), 'utf8');
const events = (name) =>
  read(`event-streams/${name}.jsonl`)
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line))
    .filter(({ event }) => event.type !== 'heartbeat');

// Answers the app's question whether the local model is there.
const model = createServer((_, response) =>
  response.end('{"version":"0.31.0"}'),
).listen(11434);

/** Makes the page read a recorded run where it would call the server. */
const playBack = (page, runs) =>
  page.addInitScript((recorded) => {
    const real = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const path = new URL(String(input?.url ?? input), location.href).pathname;
      const run = recorded[path];
      if (!run || init?.method !== 'POST') return real(input, init);
      const encoder = new TextEncoder();
      const body = new ReadableStream({
        async start(controller) {
          for (const { seq, event } of run) {
            const wait =
              event.type === 'synthesis.delta'
                ? 38
                : event.type.endsWith('.started')
                  ? 450
                  : 320;
            await new Promise((resolve) => setTimeout(resolve, wait));
            controller.enqueue(
              encoder.encode(`id: ${seq}\ndata: ${JSON.stringify(event)}\n\n`),
            );
          }
          controller.close();
        },
      });
      return Promise.resolve(
        new Response(body, {
          headers: { 'content-type': 'text/event-stream' },
        }),
      );
    };
  }, runs);

await withStudio(out, async ({ open, film, still }) => {
  const page = await open({ colorScheme: 'dark' });
  await playBack(page, {
    '/api/analyze': events('text-run-synthesis'),
    '/api/tailor': events('tailor-run'),
  });
  await page.goto(APP);
  const box = page.getByLabel('Job listing text');
  await box.waitFor();
  await page.waitForTimeout(4000);
  await film(page, async (mark) => {
    await page.waitForTimeout(900);
    await box.fill(read('listings/sparse-startup.txt'));
    await page.waitForTimeout(1900);
    mark('analyze');
    await page.getByRole('button', { name: /Analyze listing/i }).click();
    await page.getByText('What they do', { exact: true }).waitFor();
    mark('briefing');
    // Keeps the newest line in view while it is written.
    await page.evaluate(() => {
      window.follow = setInterval(() => {
        const left =
          document.documentElement.scrollHeight - innerHeight - scrollY;
        if (left > 1) window.scrollBy(0, Math.ceil(left * 0.12));
      }, 33);
    });
    await page.getByText('Tailor resume for this role').waitFor();
    mark('hooks');
    await page.waitForTimeout(4000);
    await page.evaluate(() => clearInterval(window.follow));
    mark('end');
  });
  await page
    .getByText('Stack', { exact: true })
    .first()
    .evaluate((element) => element.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(700);
  await still(page, 'sources');
  await page.getByText('Tailor resume for this role').click();
  await page
    .getByRole('button', { name: 'Tailor resume', exact: true })
    .click();
  await page.getByText('What changed').waitFor();
  await page.waitForTimeout(1500);
  await still(page, 'resume');
});
model.close();
