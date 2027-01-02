import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import {
  INTERACTIVE_ASSET_CONTRACTS,
  INTERACTIVE_ASSET_KINDS,
} from '@/asset/interactive-asset-contract';
import { SHIPPED_MODELS } from '@/asset/shipped-models';
import { findAssetNode } from '@/asset/useSceneModel';

const root = process.cwd();
const modelsDir = join(root, 'public/scene/models');

const glbJson = (file: string): { extensionsUsed?: string[] } => {
  const bytes = readFileSync(file);
  return JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
};

describe('shipped models', () => {
  it('lists exactly the GLBs that are committed', () => {
    const onDisk = readdirSync(modelsDir).filter((f) => f.endsWith('.glb'));
    const listed = INTERACTIVE_ASSET_KINDS.filter((k) =>
      SHIPPED_MODELS.has(k),
    ).map((k) => INTERACTIVE_ASSET_CONTRACTS[k].file);
    expect(listed.sort()).toEqual(onDisk.sort());
  });

  it.each([...SHIPPED_MODELS])('%s is Draco-compressed', (kind) => {
    const json = glbJson(
      join(modelsDir, INTERACTIVE_ASSET_CONTRACTS[kind].file),
    );
    expect(json.extensionsUsed).toContain('KHR_draco_mesh_compression');
  });
});

describe('self-hosted decoders', () => {
  const libs = join(root, 'node_modules/three/examples/jsm/libs');
  it.each([
    ['draco/draco_decoder.js', 'draco/gltf/draco_decoder.js'],
    ['draco/draco_decoder.wasm', 'draco/gltf/draco_decoder.wasm'],
    ['draco/draco_wasm_wrapper.js', 'draco/gltf/draco_wasm_wrapper.js'],
    ['basis/basis_transcoder.js', 'basis/basis_transcoder.js'],
    ['basis/basis_transcoder.wasm', 'basis/basis_transcoder.wasm'],
  ])('public/%s matches the installed three version', (served, source) => {
    const path = join(root, 'public', served);
    expect(existsSync(path)).toBe(true);
    expect(readFileSync(path).equals(readFileSync(join(libs, source)))).toBe(
      true,
    );
  });
});

describe('findAssetNode', () => {
  it('finds a contract name that GLTFLoader sanitized', () => {
    const scene = new THREE.Group();
    const page = new THREE.Object3D();
    page.name = 'projectBookpage';
    page.userData['name'] = 'projectBook:page';
    scene.add(page);
    expect(findAssetNode(scene, 'projectBook:page')).toBe(page);
    expect(findAssetNode(scene, 'projectBook:cover')).toBeNull();
  });
});
