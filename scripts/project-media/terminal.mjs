// Shows a command line on a page, so that it can be filmed like an app.
// Everything it shows is real output. Only the typing is acted.
import { spawn } from 'node:child_process';

const COLORS = {
  31: '#ff7b72',
  32: '#5fd38d',
  33: '#f2c14e',
  34: '#79b8ff',
  35: '#d2a8ff',
  36: '#63d2e6',
  90: '#8b949e',
};
const PAGE = `<!doctype html><meta charset="utf-8"><style>
  html { background: #0e1116; }
  body { margin: 0; height: 100vh; overflow: hidden; display: flex; flex-direction: column; }
  pre { margin: 0; padding: 36px 40px; font: var(--size) / 1.55 'DejaVu Sans Mono', monospace;
        color: #e6edf3; white-space: pre-wrap; overflow-wrap: anywhere; }
</style><pre></pre>`;

const escape = (text) =>
  text.replace(
    /[&<>]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c],
  );

/** Turns terminal colors into HTML. Other control codes are left out. */
export const toHtml = (output) => {
  let style = '';
  return (
    output
      .replace(/\r\n/g, '\n')
       
      .split(/(\x1b\[[0-9;?]*[A-Za-z])/)
      .map((part) => {
         
        const code = /^\x1b\[([0-9;]*)m$/.exec(part);
        if (!code)
          return part.startsWith('\x1b')
            ? ''
            : `<span style="${style}">${escape(part)}</span>`;
        for (const n of (code[1] || '0').split(';').map(Number)) {
          if (n === 0) style = '';
          else if (n === 1) style += 'font-weight:700;';
          else if (n === 2) style += 'color:#8b949e;';
          else if (n === 22)
            style = style.replace(/font-weight:700;|color:#8b949e;/g, '');
          else if (n === 39) style = style.replace(/color:[^;]*;/g, '');
          else if (COLORS[n]) style += `color:${COLORS[n]};`;
        }
        return '';
      })
      .join('')
  );
};

export async function openTerminal(page, { size = 19 } = {}) {
  await page.setContent(PAGE.replace('var(--size)', `${size}px`));
  const print = (html) =>
    page.evaluate((added) => {
      const pre = document.querySelector('pre');
      pre.insertAdjacentHTML('beforeend', added);
      const over = pre.scrollHeight - window.innerHeight;
      pre.style.marginTop = over > 0 ? `${-over}px` : '0';
    }, html);
  return {
    print,
    clear: () =>
      page.evaluate(() => void (document.querySelector('pre').innerHTML = '')),
    type: async (command, note = '') => {
      await print('<span style="color:#d2a8ff">❯ </span>');
      for (const letter of command) {
        await print(escape(letter));
        await page.waitForTimeout(28);
      }
      await print(
        `<span style="color:#8b949e">${escape(note && `  # ${note}`)}</span>\n`,
      );
      await page.waitForTimeout(350);
    },
    /** Runs a program and shows what it prints, as it prints it. */
    run: (program, args, options = {}) =>
      new Promise((resolve, reject) => {
        const child = spawn(program, args, {
          ...options,
          env: { ...process.env, FORCE_COLOR: '1', ...options.env },
        });
        let last = Promise.resolve();
        const show = (data) => {
          last = last.then(() => print(toHtml(data.toString())));
        };
        child.stdout.on('data', show);
        child.stderr.on('data', show);
        child.on('error', reject);
        child.on('close', (code) => last.then(() => resolve(code)));
      }),
  };
}
