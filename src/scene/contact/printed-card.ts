import type * as THREE from 'three';
import type { Profile } from '@/content/profile';
import { diamond } from '@/scene/project-books/stamp';
import {
  cardStock,
  fitFont,
  INK,
  printTexture,
  RED_INK,
  serif,
} from '@/scene/materials/print';

const WIDTH = 720;
const HEIGHT = 1080;
const STOCK = '#f1e7d3';

/** The front of the card as it lies on the desk. Opening it shows the details. */
export const printContactCard = (profile: Profile): THREE.CanvasTexture =>
  printTexture(WIDTH, HEIGHT, (ctx) => {
    cardStock(ctx, STOCK, 31);
    ctx.textAlign = 'center';
    ctx.strokeStyle = RED_INK;
    ctx.fillStyle = RED_INK;
    ctx.lineWidth = 5;
    ctx.strokeRect(46, 46, WIDTH - 92, HEIGHT - 92);
    ctx.lineWidth = 2;
    ctx.strokeRect(60, 60, WIDTH - 120, HEIGHT - 120);

    const middle = WIDTH / 2;
    const names = profile.name.split(' ');
    const longest = names.reduce((a, b) => (b.length > a.length ? b : a), '');
    const size = fitFont(ctx, longest, WIDTH - 210, 190);
    ctx.fillStyle = INK;
    names.forEach((name, i) => {
      ctx.fillText(name, middle, 330 + i * size * 0.98);
    });
    const below = 330 + names.length * size * 0.98;
    ctx.fillStyle = RED_INK;
    diamond(ctx, middle, below - size * 0.35, 15);
    ctx.fillRect(middle - 150, below - size * 0.35 - 1, 110, 3);
    ctx.fillRect(middle + 40, below - size * 0.35 - 1, 110, 3);

    ctx.fillStyle = INK;
    fitFont(ctx, profile.role, WIDTH - 200, 66, '400');
    ctx.fillText(profile.role, middle, below + 40);
    ctx.font = serif(46, 'italic 400');
    ctx.fillText(profile.location, middle, HEIGHT - 120);
  });
