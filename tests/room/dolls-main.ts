import { CHILD, sitsOnTheGround } from '../../core/doll';
import { poseOf, shotNamed } from '../../core/film';
import { dollFigure } from '../../view/doll';
import type { DrawnPuppet } from '../../view/figures';
import { stamp } from '../../view/plain';
import { tiler } from './doll';

/**
 * The doll with a body, in its positions, from every side. It takes some seconds to look at one, so `?show=rest,walk-4/other`
 * draws only these. Every position is written as for `art.mjs see`.
 */
const figure = dollFigure({
  ...tiler(),
  tall: 280,
  density: 1,
  moves: { sits: { ms: 1000, loop: true, farther: 1, stances: [sitsOnTheGround(CHILD)] } },
});
const asked = new URLSearchParams(location.search).get('show');
const steps = (side: string) => Array.from({ length: 8 }, (_, i) => `walk-${i + 1}${side}`);
const shows = asked?.split(',') ?? [
  ...['rest', 'rest/front', 'rest/other', 'rest/back', 'rest~merry', 'rest~cross~a', 'rest~blink'],
  ...['sits', 'sits/other'],
  ...[...steps(''), ...steps('/other')],
];
const [WIDE, HIGH, ACROSS] = [240, 330, 8];
const canvas = document.createElement('canvas');
[canvas.width, canvas.height] = [WIDE * ACROSS, HIGH * Math.ceil(shows.length / ACROSS)];
document.body.append(canvas);
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
/** Where each one stands on the page, for whoever checks it. */
const places: Record<string, [x: number, y: number]> = {};
for (const [i, text] of shows.entries()) {
  const [x, y] = [((i % ACROSS) + 0.5) * WIDE, (Math.floor(i / ACROSS) + 1) * HIGH - 24];
  const { seen, pose } = poseOf(figure, shotNamed(figure, text));
  stamp(ctx, seen as DrawnPuppet, pose, x, y, 1);
  ctx.fillStyle = '#4b463c';
  ctx.font = '13px sans-serif';
  ctx.fillText(text, x - WIDE / 2 + 6, y - HIGH + 40);
  places[text] = [x, y];
}
Object.assign(window, { figure, places, HIGH, WIDE });
document.title = 'ready';
