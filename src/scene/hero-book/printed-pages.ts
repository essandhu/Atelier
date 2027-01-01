import * as THREE from 'three';
import type { Project } from '@/content/projects/schemas';
import { breakLines } from '@/scene/hero-book/typeset';
import { rosette, TITLE_FAMILY } from '@/scene/project-books/stamp';

/**
 * Prints the open book: its title page, the opening of its text, and the back
 * of the leaf that turns. The words are the project's own. They are set dressing
 * seen from the desk; a visitor reads the same text on the page that opens.
 */
const WIDTH = 1024;
const HEIGHT = 1338; // the page is 0.215 m wide and 0.281 m high
const PAPER = '#e9dfca';
const INK = '#2b1d14';
const RED = '#7d2f1c';
// The page curves into the gutter, so text keeps further from that side.
const GUTTER = 190;
const OUTER = 110;
const COLUMN = WIDTH - GUTTER - OUTER;
const HEAD = 150;
const FOOT = HEIGHT - 150;

type Ctx = CanvasRenderingContext2D;
type Side = 'left' | 'right';

const font = (px: number, style = ''): string =>
  `${style} ${px}px ${TITLE_FAMILY}`.trim();

/** Small repeatable random numbers, so the paper is the same on every visit. */
const seeded = (seed: number): (() => number) => {
  let state = seed;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
};

const paper = (ctx: Ctx, seed: number): void => {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  const random = seeded(seed);
  for (let i = 0; i < 2600; i += 1) {
    const x = random() * WIDTH;
    const y = random() * HEIGHT;
    const a = random() * Math.PI;
    const length = 4 + random() * 14;
    ctx.strokeStyle =
      random() < 0.5 ? 'rgba(120, 92, 54, 0.06)' : 'rgba(255, 250, 235, 0.12)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * length, y + Math.sin(a) * length);
    ctx.stroke();
  }
  // Age starts at the edges.
  for (const [x0, y0, x1, y1] of [
    [0, 0, 70, 0],
    [WIDTH, 0, WIDTH - 70, 0],
    [0, 0, 0, 60],
    [0, HEIGHT, 0, HEIGHT - 60],
  ] as const) {
    const edge = ctx.createLinearGradient(x0, y0, x1, y1);
    edge.addColorStop(0, 'rgba(140, 100, 50, 0.16)');
    edge.addColorStop(1, 'rgba(140, 100, 50, 0)');
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
  }
};

const columnStart = (side: Side): number => (side === 'left' ? OUTER : GUTTER);
const columnCentre = (side: Side): number => columnStart(side) + COLUMN / 2;

const centred = (
  ctx: Ctx,
  text: string,
  y: number,
  side: Side,
  spacing = 0,
): void => {
  ctx.textAlign = 'center';
  ctx.letterSpacing = `${spacing}px`;
  ctx.fillText(text, columnCentre(side) + spacing / 2, y);
  ctx.letterSpacing = '0px';
};

const rule = (ctx: Ctx, y: number, side: Side, width: number): void => {
  const x = columnCentre(side);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - width / 2, y);
  ctx.lineTo(x + width / 2, y);
  ctx.stroke();
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-6, -6, 12, 12);
  ctx.restore();
};

/** Sets a justified paragraph and returns where the next one starts. */
const paragraph = (
  ctx: Ctx,
  text: string,
  y: number,
  side: Side,
  px: number,
  hasInitial = false,
): number => {
  const leading = px * 1.34;
  const x = columnStart(side);
  ctx.textAlign = 'left';
  let body = text;
  let inset = 0;
  if (hasInitial) {
    const size = leading * 3.15;
    ctx.font = font(size, '500');
    ctx.fillStyle = RED;
    ctx.fillText(text.charAt(0), x - 4, y + leading * 1.93);
    inset = ctx.measureText(text.charAt(0)).width + px * 0.3;
    body = text.slice(1);
    ctx.fillStyle = INK;
  }
  ctx.font = font(px);
  const indent = (line: number): number => (line < 3 ? inset : 0);
  const measure = (part: string): number => ctx.measureText(part).width;
  const lines = breakLines(body, measure, (line) => COLUMN - indent(line));
  let at = y;
  for (const [index, line] of lines.entries()) {
    if (at > FOOT - leading) break;
    const start = x + indent(index);
    const room = COLUMN - indent(index);
    const inked = line.words.reduce((sum, word) => sum + measure(word), 0);
    const gap = line.isLast
      ? measure(' ')
      : (room - inked) / Math.max(1, line.words.length - 1);
    let pen = start;
    for (const word of line.words) {
      ctx.fillText(word, pen, at);
      pen += measure(word) + gap;
    }
    at += leading;
  }
  return at;
};

const pageNumber = (ctx: Ctx, text: string, side: Side): void => {
  ctx.font = font(30);
  centred(ctx, text, HEIGHT - 82, side);
};

const wrappedCentred = (
  ctx: Ctx,
  text: string,
  y: number,
  side: Side,
  leading: number,
  width: number,
): number => {
  const lines = breakLines(
    text,
    (part) => ctx.measureText(part).width,
    () => width,
  );
  for (const [index, line] of lines.entries()) {
    centred(ctx, line.words.join(' '), y + index * leading, side);
  }
  return y + lines.length * leading;
};

const titlePage = (ctx: Ctx, project: Project): void => {
  const side = 'left';
  ctx.lineWidth = 3;
  ctx.strokeRect(OUTER - 24, 96, COLUMN + 48, HEIGHT - 192);
  ctx.lineWidth = 1.2;
  ctx.strokeRect(OUTER - 12, 108, COLUMN + 24, HEIGHT - 216);
  ctx.fillStyle = RED;
  const title = project.title.toUpperCase();
  ctx.font = font(100, '500');
  const fit = Math.min(1, (COLUMN * 0.8) / (ctx.measureText(title).width + 90));
  ctx.font = font(100 * fit, '500');
  centred(ctx, title, 320, side, 14 * fit);
  ctx.fillStyle = INK;
  rule(ctx, 384, side, 260);
  ctx.font = font(37, 'italic');
  wrappedCentred(ctx, project.summary, 456, side, 50, COLUMN * 0.84);
  ctx.strokeStyle = RED;
  ctx.fillStyle = RED;
  rosette(ctx, columnCentre(side), 952, 112);
  ctx.fillStyle = INK;
  ctx.strokeStyle = INK;
  ctx.font = font(32);
  wrappedCentred(ctx, project.role, 1142, side, 42, COLUMN * 0.8);
};

const openingPage = (ctx: Ctx, project: Project): void => {
  const side = 'right';
  ctx.font = font(30);
  centred(ctx, project.title.toUpperCase(), HEAD - 46, side, 8);
  ctx.font = font(50, '500');
  centred(ctx, 'The Problem', HEAD + 72, side, 1);
  rule(ctx, HEAD + 108, side, 180);
  const next = paragraph(ctx, project.problem, HEAD + 190, side, 38, true);
  ctx.font = font(50, '500');
  centred(ctx, 'The Approach', next + 66, side, 1);
  rule(ctx, next + 102, side, 180);
  paragraph(ctx, project.approach, next + 176, side, 38);
  pageNumber(ctx, '1', side);
};

const materialsPage = (ctx: Ctx, project: Project): void => {
  const side = 'left';
  ctx.font = font(30);
  centred(ctx, project.title.toUpperCase(), HEAD - 46, side, 8);
  ctx.font = font(50, '500');
  centred(ctx, 'Materials', HEAD + 112, side, 1);
  rule(ctx, HEAD + 150, side, 180);
  ctx.font = font(40, 'italic');
  const room = FOOT - 260 - (HEAD + 240);
  const leading = Math.min(62, room / Math.max(1, project.stack.length));
  for (const [index, item] of project.stack.entries()) {
    centred(ctx, item, HEAD + 240 + index * leading, side);
  }
  ctx.fillStyle = RED;
  ctx.strokeStyle = RED;
  rosette(ctx, columnCentre(side), FOOT - 90, 84);
  ctx.fillStyle = INK;
  pageNumber(ctx, '2', side);
};

const blankPage = (ctx: Ctx): void => pageNumber(ctx, '3', 'right');

const PAGES = {
  paperLeft: titlePage,
  leafFront: openingPage,
  leafBack: materialsPage,
  paperRight: blankPage,
} as const;

/** Named after the materials in heroBook.glb. */
export type PageName = keyof typeof PAGES;
export const PAGE_NAMES = Object.keys(PAGES) as PageName[];

export const printPage = (
  name: PageName,
  project: Project,
): THREE.CanvasTexture => {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 16;
  const ctx = canvas.getContext('2d');
  if (!ctx) return texture;
  const draw = (): void => {
    paper(ctx, PAGE_NAMES.indexOf(name) + 1);
    ctx.fillStyle = INK;
    ctx.strokeStyle = INK;
    ctx.textBaseline = 'alphabetic';
    PAGES[name](ctx, project);
  };
  draw();
  // The font loads separately, and a canvas does not redraw itself.
  void Promise.all(
    [font(38), font(50, '500'), font(38, 'italic')].map(
      (face) => document.fonts?.load(face, project.title),
    ),
  )
    .then(() => {
      draw();
      texture.needsUpdate = true;
    })
    .catch(() => undefined);
  return texture;
};
