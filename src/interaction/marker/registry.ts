import type * as THREE from 'three';
import type { Pictures } from '@/content/projects/schemas';
import type { Target } from '@/interaction/choose';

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
  /** Shown with the name when it is pointed out. */
  demo?: Pictures['demo'] | undefined;
  /** What opens when it is chosen. */
  target: Target;
  /** Group that moves with the object. */
  object: THREE.Object3D;
  /** What the ring goes around: the part of the object that can be seen. */
  ring: MarkedBox;
  /** What the label must not cover. The ring's box when left out. */
  clear?: MarkedBox;
}

const registry = new Map<string, MarkedObject>();
const listeners = new Set<() => void>();
let list: readonly (readonly [string, MarkedObject])[] = [];

const changed = (): void => {
  list = [...registry];
  for (const listener of listeners) listener();
};

/** Adds an object under the id it uses for hover and focus. */
export const registerMarked = (
  id: string,
  marked: MarkedObject,
): (() => void) => {
  registry.set(id, marked);
  changed();
  return () => {
    if (registry.get(id) !== marked) return;
    registry.delete(id);
    changed();
  };
};

export const getMarked = (id: string): MarkedObject | undefined =>
  registry.get(id);

/** Every object that can be opened, with its id. */
export const listMarked = (): typeof list => list;

export const onMarkedChange = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
