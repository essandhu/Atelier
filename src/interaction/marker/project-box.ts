import * as THREE from 'three';
import { convexHull, type Point } from '@/interaction/marker/outline';
import type { MarkedBox } from '@/interaction/marker/registry';

const corner = new THREE.Vector3();

/** Screen outline of a box that moves with `object`. */
export const projectBox = (
  object: THREE.Object3D,
  box: MarkedBox,
  camera: THREE.Camera,
  width: number,
  height: number,
): Point[] => {
  const points: Point[] = [];
  object.updateWorldMatrix(true, false);
  for (let i = 0; i < 8; i += 1) {
    corner
      .set(
        box.centre[0] + (i & 1 ? 0.5 : -0.5) * box.size[0],
        box.centre[1] + (i & 2 ? 0.5 : -0.5) * box.size[1],
        box.centre[2] + (i & 4 ? 0.5 : -0.5) * box.size[2],
      )
      .applyMatrix4(object.matrixWorld)
      .project(camera);
    points.push([
      ((corner.x + 1) / 2) * width,
      ((1 - corner.y) / 2) * height,
    ]);
  }
  return convexHull(points);
};
