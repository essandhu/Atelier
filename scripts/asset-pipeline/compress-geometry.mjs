#!/usr/bin/env node
// Compress every .glb under public/scene/models/ in place: Draco for geometry,
// WebP for embedded textures. Files that are already Draco-compressed are
// skipped, so re-running never recompresses lossy data. Pass --force to
// override. Exits non-zero if a file does not come out compressed.
import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(
  process.cwd(),
  process.env.MODEL_DIR ?? 'public/scene/models',
);
const FORCE = process.argv.includes('--force');
const DRACO = 'KHR_draco_mesh_compression';
const WEBP_QUALITY = 70;

const log = (payload) =>
  console.log(JSON.stringify({ script: 'compress-geometry', ...payload }));

const walk = async (dir) => {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else if (entry.isFile() && full.endsWith('.glb')) files.push(full);
  }
  return files;
};

const main = async () => {
  const glbs = await walk(ROOT);
  if (glbs.length === 0) {
    log({ status: 'noop', reason: 'no .glb files under public/scene/models' });
    return;
  }

  const { NodeIO } = await import('@gltf-transform/core');
  const { ALL_EXTENSIONS } = await import('@gltf-transform/extensions');
  const { draco, textureCompress } = await import('@gltf-transform/functions');
  const { default: draco3d } = await import('draco3dgltf');
  const { default: sharp } = await import('sharp');

  // Without the extension AND the encoder registered, NodeIO drops the Draco
  // request and writes an uncompressed file with no error.
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
    'draco3d.encoder': await draco3d.createEncoderModule(),
    'draco3d.decoder': await draco3d.createDecoderModule(),
  });

  const usesDraco = async (file) =>
    (await io.readAsJSON(file)).json.extensionsUsed?.includes(DRACO) ?? false;

  for (const file of glbs) {
    const inputBytes = (await stat(file)).size;
    if (!FORCE && (await usesDraco(file))) {
      log({ file, status: 'skipped', reason: 'already compressed' });
      continue;
    }
    const doc = await io.read(file);
    await doc.transform(
      textureCompress({
        encoder: sharp,
        targetFormat: 'webp',
        quality: WEBP_QUALITY,
      }),
      draco(),
    );
    await io.write(file, doc);
    if (!(await usesDraco(file))) {
      throw new Error(`${file} was written without ${DRACO}`);
    }
    const outputBytes = (await stat(file)).size;
    if (outputBytes >= inputBytes) {
      throw new Error(`${file} grew from ${inputBytes} to ${outputBytes} bytes`);
    }
    log({ file, status: 'ok', inputBytes, outputBytes });
  }
};

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
