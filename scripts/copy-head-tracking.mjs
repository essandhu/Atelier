#!/usr/bin/env node
// Puts the head tracking runtime on our own site (see public/head-tracking).
import { cp, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const from = path.join(
  path.dirname(require.resolve('@mediapipe/tasks-vision')),
  'wasm',
);
const to = path.resolve(process.cwd(), 'public/head-tracking/wasm');

await mkdir(to, { recursive: true });
// The "module" files are for module workers, which the site does not use.
await cp(from, to, {
  recursive: true,
  filter: (file) => !path.basename(file).includes('_module_'),
});
