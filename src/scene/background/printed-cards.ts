import type * as THREE from 'three';
import type { ContributionDay } from '@/data/github/types';
import type { PinboardCardModel } from '@/scene/background/pinboard-cards';
import {
  cardStock,
  fitFont,
  INK,
  printTexture,
  RED_INK,
  serif,
  type PrintContext,
} from '@/scene/materials/print';

const WIDTH = 880;
const HEIGHT = 528;
const STOCK = '#f0e5cf';
const FADED = '#4f3c2f';
const ROWS = 7;
// Quiet days are bare paper with an outline, busy ones solid ink.
const LEVELS = ['#e3d5b9', '#d9b48c', '#bf8356', '#9a5332', '#6d2c19'];

/** Days in columns of a week, newest at the right, as on a GitHub profile. */
export const weeksOf = (days: ContributionDay[]): ContributionDay[][] => {
  const weeks: ContributionDay[][] = [];
  const first = days.length % ROWS;
  if (first > 0) weeks.push(days.slice(0, first));
  for (let i = first; i < days.length; i += ROWS) {
    weeks.push(days.slice(i, i + ROWS));
  }
  return weeks;
};

const heatmap = (ctx: PrintContext, days: ContributionDay[]): void => {
  const weeks = weeksOf(days);
  const pitch = Math.min((WIDTH - 110) / weeks.length, (HEIGHT - 190) / ROWS);
  const cell = pitch * 0.84;
  const left = (WIDTH - pitch * weeks.length + pitch - cell) / 2;
  weeks.forEach((week, column) => {
    const from = column === 0 ? ROWS - week.length : 0;
    week.forEach((day, i) => {
      ctx.fillStyle = LEVELS[day.level] ?? LEVELS[0]!;
      const x = left + column * pitch;
      const y = 84 + (from + i) * pitch;
      ctx.beginPath();
      ctx.roundRect(x, y, cell, cell, 5);
      ctx.fill();
    });
  });
};

/** One card for the board. A card with news has its number in red. */
export const printPinboardCard = (
  card: PinboardCardModel,
  contributions: ContributionDay[],
  isNew: boolean,
): THREE.CanvasTexture =>
  printTexture(WIDTH, HEIGHT, (ctx) => {
    cardStock(ctx, STOCK, 41 + card.label.length);
    ctx.strokeStyle = 'rgba(125, 47, 28, 0.55)';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 24, WIDTH - 48, HEIGHT - 48);
    ctx.textAlign = 'center';
    const middle = WIDTH / 2;
    if (card.kind === 'heatmap') {
      heatmap(ctx, contributions);
    } else {
      ctx.fillStyle = isNew ? RED_INK : INK;
      ctx.font = serif(290);
      ctx.fillText(card.value, middle, card.subtitle ? 288 : 318);
    }
    ctx.fillStyle = INK;
    fitFont(ctx, card.label, WIDTH - 110, 92);
    const base = card.subtitle ? 388 : HEIGHT - 68;
    ctx.fillText(card.label, middle, card.kind === 'heatmap' ? HEIGHT - 48 : base);
    if (card.subtitle) {
      ctx.fillStyle = FADED;
      ctx.font = serif(76, 'italic 500');
      ctx.fillText(card.subtitle, middle, HEIGHT - 58);
    }
  });
