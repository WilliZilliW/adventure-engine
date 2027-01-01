import { CHILD, sitsOnTheGround, stands } from '../../core/doll';
import { poseOf, shotNamed } from '../../core/film';
import { beastFigure, dollFigure } from '../../view/doll';
import type { DrawnPuppet } from '../../view/figures';
import { stamp } from '../../view/plain';
import { broker, cobFigure, henFigure, porter, sentry, tiler, weaver } from './doll';
import { onlookers } from './onlookers';

/**
 * The doll with a body, in its positions, from every side. It takes some seconds to look at one, so `?show=rest,walk-4/other`
 * draws only these. Every position is written as for `art.mjs see`. `?who=weaver,cob` shows
 * some of the others, and `?onlookers` a small crowd that was drawn into one picture.
 */
const figures: Record<string, () => DrawnPuppet> = {
  tiler: () =>
    dollFigure({
      ...tiler(),
      tall: 280,
      density: 1,
      moves: { sits: { ms: 1000, loop: true, farther: 1, stances: [sitsOnTheGround(CHILD)] } },
    }),
  weaver: () => dollFigure({ ...weaver, tall: 280, density: 1 }),
  porter: () => dollFigure({ ...porter, tall: 280, density: 1 }),
  sentry: () => dollFigure({ ...sentry, tall: 280, density: 1 }),
  broker: () =>
    dollFigure({
      ...broker,
      tall: 240,
      density: 1,
      drawn: { ink: 'own', outline: 'inside', shade: { from: [-0.62, 0.55, 0.56], keeps: 0.7, under: 0.34 } },
      moves: { nods: { ms: 1000, stances: [{ ...stands(broker.build), nod: 34 }] } },
    }),
  cob: () => beastFigure({ ...cobFigure, tall: 180, density: 1 }),
  hen: () => beastFigure({ ...henFigure, density: 1 }),
};
const how = new URLSearchParams(location.search);
const who = (how.get('who') ?? 'tiler').split(',');
const asked = how.get('show');
const steps = (side: string) => Array.from({ length: 8 }, (_, i) => `walk-${i + 1}${side}`);
const shows = asked?.split(',') ?? [
  ...['rest', 'rest/front', 'rest/other', 'rest/back', 'rest~merry', 'rest~cross~a', 'rest~blink'],
  ...['sits', 'sits/other'],
  ...[...steps(''), ...steps('/other')],
];
const [WIDE, HIGH, ACROSS] = [240, 330, 8];
const all = who.flatMap((name) => {
  const figure = (figures[name] as () => DrawnPuppet)();
  // Alone it needs no name before its positions.
  return shows.map((text) => ({ figure, text, key: who.length > 1 ? `${name} ${text}` : text }));
});
const canvas = document.createElement('canvas');
const crowd = how.has('onlookers');
[canvas.width, canvas.height] = [WIDE * ACROSS, HIGH * Math.ceil(all.length / ACROSS)];
document.body.append(canvas);
const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
/** Where each one stands on the page, for whoever checks it. */
const places: Record<string, [x: number, y: number]> = {};
for (const [i, { figure, text, key }] of crowd ? [] : all.entries()) {
  const [x, y] = [((i % ACROSS) + 0.5) * WIDE, (Math.floor(i / ACROSS) + 1) * HIGH - 24];
  const { seen, pose } = poseOf(figure, shotNamed(figure, text));
  stamp(ctx, seen as DrawnPuppet, pose, x, y, 1);
  ctx.fillStyle = '#4b463c';
  ctx.font = '13px sans-serif';
  ctx.fillText(key, x - WIDE / 2 + 6, y - HIGH + 40);
  places[key] = [x, y];
}
if (crowd) onlookers(ctx);
Object.assign(window, { places, HIGH, WIDE, figures });
document.title = 'ready';
