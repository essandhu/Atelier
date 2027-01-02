#!/usr/bin/env node
// Writes an uncompressed copy of a model, for Blender as a Python module, which
// ships without the Draco library. Usage: decompress-geometry.mjs <in> <out>
import { NodeIO } from '@gltf-transform/core';
import {
  ALL_EXTENSIONS,
  KHRDracoMeshCompression,
} from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';

const [, , from, to] = process.argv;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() });
const doc = await io.read(from);
for (const extension of doc.getRoot().listExtensionsUsed()) {
  if (extension.extensionName === KHRDracoMeshCompression.EXTENSION_NAME) {
    extension.dispose();
  }
}
await io.write(to, doc);
