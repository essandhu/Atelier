import * as THREE from 'three';
import type { Project } from '@/content/projects/schemas';

/**
 * Draws what a bookbinder adds to a finished binding: the title, gilding,
 * pressed lines, paper labels and worn edges. One small canvas per book holds
 * three separate masks, which `binding-material.ts` turns into a surface:
 *
 *   red    height: 128 is level, brighter is raised, darker is pressed in
 *   green  foil, or ink where it crosses a label
 *   blue   wear from 0 to 0.45, and a paper label at full strength
 *
 * The layout matches the second set of coordinates in projectBook.glb: cover
 * in the top 80 %, spine in the bottom 15 %.
 */
export const STAMP_SIZE = 1024;
export const COVER_HEIGHT = Math.round(STAMP_SIZE * 0.8);
export const SPINE_TOP = Math.round(STAMP_SIZE * 0.85);
export const SPINE_HEIGHT = STAMP_SIZE - SPINE_TOP;

export const TITLE_FAMILY = "'EB Garamond Variable', Georgia, serif";
const titleFont = (px: number): string => `600 ${px}px ${TITLE_FAMILY}`;

const TITLE_MAX_PX = 74;
const TITLE_MIN_PX = 30;
const TITLE_MAX_WIDTH = STAMP_SIZE * 0.5;

/** Largest size at which a title fits its space on the spine. */
export const titleSize = (
  measure: (px: number) => number,
  maxWidth = TITLE_MAX_WIDTH,
): number => {
  const width = measure(TITLE_MAX_PX);
  if (width <= maxWidth) return TITLE_MAX_PX;
  return Math.max(
    TITLE_MIN_PX,
    Math.floor((TITLE_MAX_PX * maxWidth) / width),
  );
};

type Ctx = CanvasRenderingContext2D;
type Binding = Project['spine']['material'];

const FOIL = 'rgb(0, 255, 0)';
const LABEL = 'rgb(0, 0, 255)';
const raised = (amount: number): string =>
  `rgb(${Math.round(127 * amount)}, 0, 0)`;

/** Runs `draw` so that it only adds to the channels its colours use. */
const add = (ctx: Ctx, draw: () => void): void => {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  draw();
  ctx.restore();
};

/** Presses a shape into the surface. */
const press = (ctx: Ctx, amount: number, draw: () => void): void => {
  ctx.save();
  ctx.globalCompositeOperation = 'difference';
  const style = raised(amount);
  ctx.fillStyle = style;
  ctx.strokeStyle = style;
  draw();
  ctx.restore();
};

const gild = (ctx: Ctx, draw: () => void): void => {
  press(ctx, 0.35, draw);
  add(ctx, () => {
    ctx.fillStyle = FOIL;
    ctx.strokeStyle = FOIL;
    draw();
  });
};

const frame = (ctx: Ctx, inset: number, width: number): void => {
  ctx.lineWidth = width;
  ctx.strokeRect(
    inset,
    inset,
    STAMP_SIZE - 2 * inset,
    COVER_HEIGHT - 2 * inset,
  );
};

const petal = (ctx: Ctx, length: number, width: number): void => {
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(width, -length * 0.55, 0, -length);
  ctx.quadraticCurveTo(-width, -length * 0.55, 0, 0);
};

/** Eight-petalled ornament. It reads the same from either side of the desk. */
export const rosette = (ctx: Ctx, x: number, y: number, r: number): void => {
  ctx.save();
  ctx.translate(x, y);
  for (const radius of [1, 0.93]) {
    ctx.lineWidth = r * (radius === 1 ? 0.03 : 0.012);
    ctx.beginPath();
    ctx.arc(0, 0, r * radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let i = 0; i < 8; i += 1) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 4);
    petal(ctx, r * 0.84, r * 0.2);
    ctx.lineWidth = r * 0.022;
    ctx.stroke();
    petal(ctx, r * 0.58, r * 0.1);
    ctx.fill();
    ctx.rotate(Math.PI / 8);
    ctx.beginPath();
    ctx.arc(0, -r * 0.78, r * 0.035, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.07, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

const corners = (
  ctx: Ctx,
  inset: number,
  draw: (ctx: Ctx) => void,
): void => {
  for (const [x, y, sx, sy] of [
    [inset, inset, 1, 1],
    [STAMP_SIZE - inset, inset, -1, 1],
    [inset, COVER_HEIGHT - inset, 1, -1],
    [STAMP_SIZE - inset, COVER_HEIGHT - inset, -1, -1],
  ] as const) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sx, sy);
    draw(ctx);
    ctx.restore();
  }
};

const fleuron = (ctx: Ctx): void => {
  for (const [angle, length, width] of [
    [Math.PI * 0.75, 92, 26],
    [Math.PI * 0.62, 66, 18],
    [Math.PI * 0.88, 66, 18],
  ] as const) {
    ctx.save();
    ctx.rotate(angle);
    petal(ctx, length, width);
    ctx.fill();
    ctx.restore();
  }
};

const drawCover = (ctx: Ctx, binding: Binding): void => {
  const cx = STAMP_SIZE / 2;
  const cy = COVER_HEIGHT / 2;
  if (binding === 'paper') {
    gild(ctx, () => frame(ctx, 46, 3));
    gild(ctx, () => rosette(ctx, cx, cy, 74));
    return;
  }
  if (binding === 'cloth') {
    press(ctx, 0.5, () => frame(ctx, 52, 9));
    press(ctx, 0.35, () => frame(ctx, 72, 3));
    gild(ctx, () => rosette(ctx, cx, cy, 104));
    return;
  }
  gild(ctx, () => frame(ctx, 44, 7));
  gild(ctx, () => frame(ctx, 62, 2.5));
  press(ctx, 0.4, () => frame(ctx, 150, 5));
  gild(ctx, () => corners(ctx, 74, fleuron));
  gild(ctx, () => rosette(ctx, cx, cy, 128));
};

const spineRule = (ctx: Ctx, x: number, width: number): void =>
  ctx.fillRect(x - width / 2, SPINE_TOP, width, SPINE_HEIGHT);

export const diamond = (ctx: Ctx, x: number, y: number, r: number): void => {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.62, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r * 0.62, y);
  ctx.closePath();
  ctx.fill();
};

const spineTitle = (ctx: Ctx, title: string): void => {
  const text = title.toUpperCase();
  ctx.letterSpacing = '5px';
  const size = titleSize((px) => {
    ctx.font = titleFont(px);
    return ctx.measureText(text).width;
  });
  ctx.font = titleFont(size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  // Capitals have no descenders, so centre on the height of the letters.
  const caps = ctx.measureText('H').actualBoundingBoxAscent;
  ctx.fillText(
    text,
    STAMP_SIZE / 2 + 2.5,
    SPINE_TOP + SPINE_HEIGHT / 2 + caps / 2,
  );
};

const drawSpine = (ctx: Ctx, binding: Binding, title: string): void => {
  const middle = SPINE_TOP + SPINE_HEIGHT / 2;
  const mirrored = (draw: (x: number) => void, x: number): void => {
    draw(x);
    draw(STAMP_SIZE - x);
  };

  if (binding === 'paper') {
    const w = STAMP_SIZE * 0.56;
    const h = SPINE_HEIGHT * 0.66;
    const x = (STAMP_SIZE - w) / 2;
    const y = middle - h / 2;
    add(ctx, () => {
      ctx.fillStyle = LABEL;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = FOIL;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 8, y + 7, w - 16, h - 14);
      ctx.fillStyle = FOIL;
      spineTitle(ctx, title);
    });
    return;
  }

  if (binding === 'cloth') {
    for (const [x, width] of [
      [58, 9],
      [76, 3],
      [188, 3],
    ] as const) {
      gild(ctx, () => mirrored((at) => spineRule(ctx, at, width), x));
    }
    gild(ctx, () => mirrored((at) => diamond(ctx, at, middle, 24), 132));
    gild(ctx, () => spineTitle(ctx, title));
    return;
  }

  // Leather is sewn on raised cords, which divide the spine into panels.
  const cords = [92, 214];
  for (const cord of cords) {
    add(ctx, () =>
      mirrored((at) => {
        const ridge = ctx.createLinearGradient(at - 15, 0, at + 15, 0);
        ridge.addColorStop(0, raised(0));
        ridge.addColorStop(0.5, raised(1));
        ridge.addColorStop(1, raised(0));
        ctx.fillStyle = ridge;
        spineRule(ctx, at, 30);
      }, cord),
    );
    gild(ctx, () =>
      mirrored((at) => {
        spineRule(ctx, at - 22, 3);
        spineRule(ctx, at + 22, 3);
      }, cord),
    );
  }
  gild(ctx, () => mirrored((at) => spineRule(ctx, at, 7), 30));
  gild(ctx, () => mirrored((at) => diamond(ctx, at, middle, 30), 153));
  gild(ctx, () => spineTitle(ctx, title));
};

/** Small repeatable random numbers, so a book looks the same on every visit. */
const seeded = (text: string): (() => number) => {
  let state = 2166136261;
  for (const char of text) {
    state = Math.imul(state ^ char.charCodeAt(0), 16777619);
  }
  return () => {
    state = Math.imul(state ^ (state >>> 15), 2246822519);
    state = Math.imul(state ^ (state >>> 13), 3266489917);
    state ^= state >>> 16;
    return (state >>> 0) / 4294967296;
  };
};

const WEAR_LIMIT = 115;

/** Rubbed edges and corners, where a hand or a shelf touches the book. */
const drawWear = (ctx: Ctx, title: string): void => {
  const random = seeded(title);
  add(ctx, () => {
    const rub = (x: number, y: number, r: number, strength: number): void => {
      const spot = ctx.createRadialGradient(x, y, 0, x, y, r);
      spot.addColorStop(0, `rgba(0, 0, 255, ${strength})`);
      spot.addColorStop(1, 'rgba(0, 0, 255, 0)');
      ctx.fillStyle = spot;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    };
    ctx.beginPath();
    ctx.rect(0, 0, STAMP_SIZE, COVER_HEIGHT);
    ctx.clip();
    for (const x of [0, STAMP_SIZE]) {
      for (const y of [0, COVER_HEIGHT]) rub(x, y, 34, 0.3);
    }
    for (let i = 0; i < 220; i += 1) {
      const along = random();
      const depth = random() ** 3 * 16;
      const r = 3 + random() * 11;
      const strength = 0.04 + random() * 0.1;
      const side = Math.floor(random() * 4);
      if (side === 0) rub(along * STAMP_SIZE, depth, r, strength);
      else if (side === 1)
        rub(along * STAMP_SIZE, COVER_HEIGHT - depth, r, strength);
      else if (side === 2) rub(depth, along * COVER_HEIGHT, r, strength);
      else rub(STAMP_SIZE - depth, along * COVER_HEIGHT, r, strength);
    }
  });
  add(ctx, () => {
    for (const x of [0, STAMP_SIZE]) {
      const end = ctx.createLinearGradient(x, 0, x === 0 ? 16 : x - 16, 0);
      end.addColorStop(0, `rgb(0, 0, ${WEAR_LIMIT * 0.7})`);
      end.addColorStop(1, 'rgb(0, 0, 0)');
      ctx.fillStyle = end;
      ctx.fillRect(x === 0 ? 0 : x - 16, SPINE_TOP, 16, SPINE_HEIGHT);
    }
  });
};

const paint = (ctx: Ctx, title: string, binding: Binding): void => {
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = 'rgb(128, 0, 0)';
  ctx.fillRect(0, 0, STAMP_SIZE, STAMP_SIZE);
  drawWear(ctx, title);
  drawCover(ctx, binding);
  drawSpine(ctx, binding, title);
};

export const createStamp = (
  title: string,
  binding: Binding,
): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas');
  canvas.width = STAMP_SIZE;
  canvas.height = STAMP_SIZE;
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.channel = 1;
  texture.anisotropy = 16;
  const ctx = canvas.getContext('2d');
  if (!ctx) return texture;
  paint(ctx, title, binding);
  // The title font loads separately, and a canvas does not redraw itself.
  void document.fonts
    ?.load(titleFont(TITLE_MAX_PX), title.toUpperCase())
    .then(() => {
      paint(ctx, title, binding);
      texture.needsUpdate = true;
    })
    .catch(() => undefined);
  return texture;
};
