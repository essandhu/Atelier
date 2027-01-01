import type * as THREE from 'three';

/** A box in an object's own axes, in metres. */
export interface MarkedBox {
  size: readonly [number, number, number];
  centre: readonly [number, number, number];
}

/** An object a visitor can open, as the marker needs to know it. */
export interface MarkedObject {
  /** What the label says, such as a project's title. */
  name: string;
  /** What kind of thing it is, in a word or two. */
  kind: string;
  /** Group that moves with the object. */
  object: THREE.Object3D;
  /** What the ring goes around: the part of the object that can be seen. */
  ring: MarkedBox;
  /** What the label must not cover. The ring's box when left out. */
  clear?: MarkedBox;
}

const registry = new Map<string, MarkedObject>();

/** Adds an object under the id it uses for hover and focus. */
export const registerMarked = (
  id: string,
  marked: MarkedObject,
): (() => void) => {
  registry.set(id, marked);
  return () => {
    if (registry.get(id) === marked) registry.delete(id);
  };
};

export const getMarked = (id: string): MarkedObject | undefined =>
  registry.get(id);
