import * as THREE from 'three';
import { TITLE_FAMILY } from '@/scene/project-books/stamp';

export const INK = '#2b1d14';
export const RED_INK = '#7d2f1c';

export type PrintContext = CanvasRenderingContext2D;

export const serif = (px: number, style = '600'): string =>
  `${style} ${px}px ${TITLE_FAMILY}`;

/**
 * A picture drawn in code for a model's coordinates. It is drawn once with
 * whatever font is ready and once more when the title font has arrived.
 */
export const printTexture = (
  width: number,
  height: number,
  draw: (ctx: PrintContext) => void,
): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  const ctx = canvas.getContext('2d');
  if (!ctx) return texture;
  const print = (): void => {
    ctx.clearRect(0, 0, width, height);
    draw(ctx);
    texture.needsUpdate = true;
  };
  print();
  void Promise.all(
    ['600', '400', 'italic 400'].map((style) =>
      document.fonts?.load(serif(40, style)),
    ),
  )
    .then(print)
    .catch(() => undefined);
  return texture;
};

/** Small repeatable random numbers, so paper is the same on every visit. */
export const seeded = (seed: number): (() => number) => {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
};

/** Card stock: a flat colour with short fibres in it. */
export const cardStock = (
  ctx: PrintContext,
  colour: string,
  seed: number,
): void => {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = colour;
  ctx.fillRect(0, 0, width, height);
  const random = seeded(seed);
  ctx.lineWidth = 1;
  for (let i = 0; i < 1400; i += 1) {
    const x = random() * width;
    const y = random() * height;
    const angle = random() * Math.PI;
    const length = 4 + random() * 12;
    ctx.strokeStyle =
      random() < 0.5 ? 'rgba(120, 92, 54, 0.07)' : 'rgba(255, 250, 235, 0.14)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    ctx.stroke();
  }
};

/** Sets the largest size, up to `max`, at which `text` fits `width`. */
export const fitFont = (
  ctx: PrintContext,
  text: string,
  width: number,
  max: number,
  style = '600',
): number => {
  ctx.font = serif(max, style);
  const px = Math.min(max, (max * width) / ctx.measureText(text).width);
  ctx.font = serif(px, style);
  return px;
};
