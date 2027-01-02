// Records the pictures for Ledger Service's book, from its real stack: the
// API, its database, Keycloak and the read-only console. See README.md.
// Usage: node ledger-service.mjs <Ledger Service repository> <out>
import { execFileSync } from 'node:child_process';
import { withStudio } from './film.mjs';
import { openTerminal } from './terminal.mjs';

const [repo, out] = process.argv.slice(2);
const API = 'http://localhost:8080/api/v1';
const CONSOLE = 'http://localhost:8090';
const TOKEN =
  'http://localhost:8081/realms/ledger/protocol/openid-connect/token';

const { access_token: token } = await (
  await fetch(TOKEN, {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: 'ledger-cli',
      client_secret: 'ledger-cli-dev-secret',
    }),
  })
).json();
let keys = 0;
const run = Date.now();
const post = async (path, body) => {
  const response = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      'idempotency-key': `book-${run}-${++keys}`,
    },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`${path}: ${await response.text()}`);
  return response.json();
};
const PSQL = ['-h', '127.0.0.1', '-d', 'ledger'];
const as = (password) => ({ ...process.env, PGPASSWORD: password });

const account = async (name, type, allowNegative = false) =>
  (await post('/accounts', { name, currency: 'EUR', type, allowNegative })).id;
const operating = await account('Operating cash', 'LIABILITY', true);
const harbor = await account('Harbor Books', 'LIABILITY');
const field = await account('Field Supply', 'LIABILITY');
const move = (from, to, amount, description) =>
  post('/transfers', {
    sourceAccountId: from,
    targetAccountId: to,
    amount: { amount, currency: 'EUR' },
    description,
  });
await move(operating, harbor, 184000, 'Opening balance');
await move(operating, field, 96500, 'Opening balance');
await move(harbor, field, 41200, 'Shelving, invoice 1042');
await move(field, harbor, 5900, 'Returned brackets');
await post('/reconciliation-runs');

await withStudio(out, async ({ open, film, still }) => {
  const page = await open();
  // The console asks before it starts a reconciliation.
  page.on('dialog', (dialog) => dialog.accept());
  await page.goto(`${CONSOLE}/accounts`);
  await page.fill('#username', 'ops');
  await page.fill('#password', 'ops');
  await page.click('#kc-login');
  await page.getByText('Harbor Books').first().waitFor();
  await page.goto(`${CONSOLE}/accounts/${harbor}`);
  await page.waitForTimeout(1500);
  const shell = await open();
  const terminal = await openTerminal(shell, { size: 21 });

  await film(page, async (mark, cut) => {
    await page.waitForTimeout(3200);
    mark('entry');
    await page.locator('table a').nth(1).click();
    await page.getByText('Legs', { exact: true }).waitFor();
    await page.waitForTimeout(3600);
    cut(shell);
    mark('terminal');
    await shell.waitForTimeout(500);
    const change = 'UPDATE posting SET amount = 1';
    await terminal.type(`psql -U ledger_app -c "${change}"`);
    await terminal.run('psql', [...PSQL, '-U', 'ledger_app', '-c', change], {
      env: as('ledger_app'),
    });
    await shell.waitForTimeout(2000);
    const spoil = `UPDATE account_balance SET balance = balance + 700 WHERE account_id = '${harbor}'`;
    await terminal.print('\n');
    await terminal.type(
      `psql -U postgres -c "${spoil.replace(/'.*'/, "'$HARBOR'")}"`,
    );
    await terminal.run('psql', [...PSQL, '-U', 'postgres', '-c', spoil], {
      env: as('postgres'),
    });
    await page.getByRole('link', { name: 'Reconciliation' }).click();
    await shell.waitForTimeout(1600);
    cut(page);
    mark('reconcile');
    await page.waitForTimeout(1500);
    await page.getByRole('button', { name: 'Run reconciliation now' }).click();
    const findings = page.getByText('Findings', { exact: true });
    const verdict = page.locator('tbody tr').first().getByText('DRIFT');
    await findings.or(verdict).first().waitFor();
    mark('drift');
    if (!(await findings.isVisible())) {
      await page.waitForTimeout(1200);
      await page.locator('tbody a').first().click();
      await findings.waitFor();
    }
    await page.waitForTimeout(4500);
    mark('end');
  });
  await still(page, 'drift');

  // Puts the balance back, and lets the project's own tour show what the
  // ledger refuses. `script` gives it a terminal, so that it uses colors.
  execFileSync(
    'psql',
    [
      ...PSQL,
      '-U',
      'postgres',
      '-qc',
      `UPDATE account_balance SET balance = balance - 700 WHERE account_id = '${harbor}'`,
    ],
    { env: as('postgres') },
  );
  const wide = await open({ viewport: { width: 1200, height: 1100 } });
  const tour = await openTerminal(wide, { size: 17 });
  await tour.run('script', ['-qec', 'docs/media/tour.sh', '/dev/null'], {
    cwd: repo,
    env: { PGHOST: '127.0.0.1' },
  });
  await wide.waitForTimeout(500);
  await still(wide, 'tour');
});
