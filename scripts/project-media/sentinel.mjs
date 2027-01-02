// Records the pictures for Sentinel's book: the real command line catching a
// broken layout in the repository's demo site, then its dashboard.
// See README.md. Usage: node sentinel.mjs <Sentinel repository> <out>
import { execFileSync, spawn } from 'node:child_process';
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { withStudio } from './film.mjs';
import { openTerminal } from './terminal.mjs';

const [repo, out] = process.argv.slice(2).map((path) => resolve(path));
const CLI = join(repo, 'packages/cli/bin/sentinel.js');
const SITE = 'http://localhost:4445';
const DASHBOARD = 'http://localhost:5173';
const started = [];
const start = (command, args, cwd) =>
  started.push(spawn(command, args, { cwd, stdio: 'ignore', detached: true }));
const ready = async (url) => {
  for (let n = 0; n < 60; n++) {
    if (
      await fetch(url).then(
        ({ ok }) => ok,
        () => false,
      )
    )
      return;
    await new Promise((go) => setTimeout(go, 500));
  }
  throw new Error(`${url} did not start`);
};

const site = join(mkdtempSync(join(tmpdir(), 'sentinel-')), 'site');
cpSync(join(repo, 'tests/demo-site'), site, { recursive: true });
rmSync(join(site, '.sentinel'), { recursive: true, force: true });
writeFileSync(
  join(site, 'sentinel.config.yml'),
  `project: demo-site
baseUrl: ${SITE}
browsers: [chromium]
capture:
  viewports: [1280x720]
  routes:
    - { path: /, name: home }
    - { path: /pricing.html, name: pricing }
    - { path: /about.html, name: about }
thresholds: { pixelDiffPercent: 0.1, ssimMin: 0.99 }
`,
);

try {
  start('python3', ['-m', 'http.server', '4445'], site);
  await ready(SITE);
  execFileSync(process.execPath, [CLI, 'capture'], { cwd: site });
  const sheet = join(site, 'styles.css');
  const broken = readFileSync(sheet, 'utf8').replace(
    'padding: 6rem 2rem 4rem;',
    'padding: 1rem 2rem;',
  );

  start(
    process.execPath,
    [CLI, 'dashboard', '--no-browser', '--port', '5678'],
    site,
  );
  start(
    'npx',
    ['vite', '--port', '5173', '--strictPort'],
    join(repo, 'apps/dashboard'),
  );
  await ready('http://localhost:5678/');
  await ready(DASHBOARD);

  await withStudio(out, async ({ open, film, still }) => {
    const shell = await open();
    const terminal = await openTerminal(shell, { size: 27 });
    const page = await open();
    await page.goto(DASHBOARD);
    await page.waitForTimeout(2000);
    await film(shell, async (mark, cut) => {
      await shell.waitForTimeout(500);
      await terminal.type(
        "sed -i 's/6rem 2rem 4rem/1rem 2rem/' styles.css",
        'break the layout',
      );
      writeFileSync(sheet, broken);
      await terminal.type('sentinel capture');
      mark('run');
      await terminal.run(process.execPath, [CLI, 'capture'], { cwd: site });
      mark('caught');
      const runs = await (
        await fetch(
          'http://localhost:5678/trpc/runs.list?batch=1&input=%7B%220%22%3A%7B%7D%7D',
        )
      ).json();
      await page.goto(`${DASHBOARD}/runs/${runs[0].result.data[0].id}`);
      await page
        .getByText(/^false$/i)
        .first()
        .waitFor();
      await shell.waitForTimeout(2500);
      cut(page);
      mark('dashboard');
      await page.waitForTimeout(900);
      await page
        .getByText(/^false$/i)
        .first()
        .click();
      await page.waitForTimeout(3600);
      mark('heatmap');
      await page.getByText('Heatmap', { exact: true }).click();
      await page.waitForTimeout(3600);
      mark('end');
    });
    await still(shell, 'terminal');
    await still(page, 'heatmap');
    await page.getByText('Side by Side', { exact: true }).click();
    await page.waitForTimeout(1000);
    await still(page, 'review');
  });
} finally {
  for (const { pid } of started) process.kill(-pid);
}
process.exit(0);
