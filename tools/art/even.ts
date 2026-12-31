import { fromLab, type Lab } from '../../core/colour';
import { poseOf, type Shot } from '../../core/film';
import type { DrawnPuppet } from '../../view/figures';
import { stamp } from '../../view/plain';
import type { Piece } from './heads';
import { blurred, canvasOf, labAt, pixelsOf } from './paint-over';

/**
 * Every position is painted by itself, and a coat that is grey-blue on one sheet is bright blue on the next one. In the game
 * it would change its colour with every step. The drawing tells where the coat is, because all of it was drawn in one colour.
 * So what was drawn in one colour gets the same one as in the first painting. Light, folds and brushwork stay as they are.
 */

/**
 * What was drawn in one colour, and how it was painted. `sure` is how much of it has that colour, and `has` how much of it
 * has some other one, 0 to 1.
 */
export type Stuffs = Map<string, { colour: Lab; sure: number; has: (other: Lab) => number }>;

/** Drawn colours that are nearer to each other than this are the same stuff, 0 to 255. */
const STEP = 20;
/** The painter does not put an edge exactly where it was drawn. So far from it nothing counts, as a part of the height. */
const EDGE = 0.006;
/** What is smaller than this part of the figure has no colour that one could rely on. */
const LEAST = 0.0015;
/** How far a colour may be from that of the stuff, to be a part of it. A button on a coat is not. */
const KIN = 16;
/** What is nearer than this to the middle colour of the stuff surely is that stuff. Light on a fold stays within it. */
const SAME = 10;
/** More than this is seen, even if it is evened. */
const FAR = 25;
/** More than this is not another colour of the same thing, but another thing: a collar where the neck was drawn. */
const OTHER = 42;
/** Of what is less even than this, something else hides so much that it tells no colour. */
const SURE = 0.7;
/** Of what is less even than this, something else hides the most. It is left as it was painted. */
const HIDDEN = 0.4;
/** A light or a shadow on somebody who has turned round stays to this part. The colour itself goes all the way. */
const LIGHT = 0.6;

/** What a drawn point is made of. Nothing where nothing is, or only the edge of something. */
export const stuffAt = (drawn: Uint8ClampedArray, i: number): string =>
  (drawn[i * 4 + 3] as number) > 200
    ? [0, 1, 2].map((n) => Math.round((drawn[i * 4 + n] as number) / STEP)).join()
    : '';

/** What every point is made of that has the same one all round, `far` pixels away. That leaves out the edges, and the lines. */
export function surely(drawn: Uint8ClampedArray, w: number, h: number, far: number): string[] {
  const keys = Array.from({ length: w * h }, (_, i) => stuffAt(drawn, i));
  return keys.map((key, i) => {
    const [x, y] = [i % w, Math.floor(i / w)];
    if (!key || x < far || y < far || x >= w - far || y >= h - far) return '';
    return [i - far, i + far, i - far * w, i + far * w].every((n) => keys[n] === key) ? key : '';
  });
}

/** So far all round, in pixels. */
export const allRound = (tall: number, density: number): number =>
  Math.max(Math.round(EDGE * tall * density), 1);

function drawnAt(puppet: DrawnPuppet, shot: Shot, { source, joint, density }: Piece) {
  const { width: w, height: h } = source;
  const { seen, pose } = poseOf(puppet, shot);
  const pixels = pixelsOf(canvasOf(w, h, (ctx) => stamp(ctx, seen as DrawnPuppet, pose, ...joint, density)));
  return { w, h, sure: surely(pixels, w, h, allRound(puppet.tall, density)) };
}

/** How different two colours are, whatever light falls on them. */
const unlike = (a: Lab, b: Lab): number =>
  Math.sqrt(((a[0] - b[0]) * 0.5) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);

function paintedAs(pixels: Uint8ClampedArray, sure: string[]): Stuffs {
  const places = new Map<string, number[]>();
  sure.forEach((key, i) => {
    if (!key || (pixels[i * 4 + 3] as number) < 250) return;
    const mine = places.get(key);
    if (mine) mine.push(i);
    else places.set(key, [i]);
  });
  const all = sure.filter(Boolean).length;
  // Of a book that is half behind a sleeve the middle is a book or a sleeve, and not the mixture of both.
  const middleOf = (of: Lab[]): Lab =>
    [0, 1, 2].map((n) => of.map((one) => one[n] as number).sort((a, b) => a - b)[of.length >> 1]) as Lab;
  const meanOf = (of: Lab[]): Lab =>
    [0, 1, 2].map(
      (n) => of.reduce((sum, one) => sum + (one[n] as number), 0) / Math.max(of.length, 1),
    ) as Lab;
  return new Map(
    [...places]
      .filter(([, mine]) => mine.length > Math.max(all * LEAST, 12))
      .map(([key, mine]) => {
        const colours = mine.map((i) => labAt(pixels, i * 4));
        const rough = middleOf(colours);
        // A hand that was painted before the coat does not count for the coat.
        const kin = colours.filter((one) => unlike(one, rough) < KIN * 1.5);
        const within = (goal: Lab, far: number) =>
          colours.filter((one) => unlike(one, goal) < far).length / colours.length;
        const colour = kin.length > 0 ? meanOf(kin) : rough;
        return [key, { colour, sure: within(rough, SAME), has: (other: Lab) => within(other, SAME / 2) }];
      }),
  );
}

/** How the stuffs of somebody are painted in one position. */
export const stuffsOf = (puppet: DrawnPuppet, shot: Shot, piece: Piece): Stuffs =>
  paintedAs(pixelsOf(piece.source), drawnAt(puppet, shot, piece).sure);

/**
 * The colours of somebody who has been seen from several sides. Each one is taken from the first side that shows it well: a
 * hand hides most of a pocket from the one side, and from the other one sees all of it.
 */
export function surest(sides: Stuffs[]): Stuffs {
  const best: Stuffs = new Map();
  for (const side of sides)
    for (const [key, one] of side) {
      const before = best.get(key)?.sure ?? 0;
      if (before < SURE && one.sure > before) best.set(key, one);
    }
  return best;
}

/**
 * What is worn or held in some positions only, such as a scarf, is not in the first painting. It has its colour from the
 * first position that shows it.
 */
export function learn(stuffs: Stuffs, shown: Stuffs): void {
  for (const [key, one] of shown) if (!stuffs.has(key) && one.sure > HIDDEN) stuffs.set(key, one);
}

/** The same position with the colours of the first painting. `apart` tells what was further from them than one overlooks. */
export function evened(
  puppet: DrawnPuppet,
  shot: Shot,
  piece: Piece,
  goal: Stuffs,
): { canvas: HTMLCanvasElement; apart: { drawn: string; by: number; evened: boolean }[] } {
  const { w, h, sure } = drawnAt(puppet, shot, piece);
  const pixels = pixelsOf(piece.source);
  const apart: { drawn: string; by: number; evened: boolean }[] = [];
  const hex = (key: string) =>
    `#${key
      .split(',')
      .map((n) =>
        Math.min(Number(n) * STEP, 255)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')}`;
  const mine = [...paintedAs(pixels, sure)].flatMap(([key, { colour: is, sure: known, has }]) => {
    const wanted = goal.get(key)?.colour;
    if (!wanted || known < HIDDEN) return [];
    // A part of it is right already, and the rest is far from that: a sleeve before a book.
    if (unlike(is, wanted) > SAME * 1.4 && has(wanted) > 0.2) return [];
    const by = is.map((one, n) => (wanted[n] as number) - one) as Lab;
    const far = Math.hypot(...by);
    if (far > FAR) apart.push({ drawn: hex(key), by: Math.round(far), evened: far <= OTHER });
    if (far > OTHER) return [];
    const where = pixelsOf(
      blurred(
        canvasOf(w, h, (ctx) => {
          const data = ctx.createImageData(w, h);
          sure.forEach((one, i) => {
            data.data[i * 4 + 3] = one === key ? 255 : 0;
          });
          ctx.putImageData(data, 0, 0);
        }),
        EDGE * 2.5 * puppet.tall * piece.density,
      ),
    );
    return [{ key, is, by, where }];
  });
  const canvas = canvasOf(w, h, (ctx) => {
    ctx.drawImage(piece.source, 0, 0);
    const data = ctx.getImageData(0, 0, w, h);
    for (let i = 0; i < w * h; i++) {
      if (data.data[i * 4 + 3] === 0) continue;
      const now = labAt(pixels, i * 4);
      let [light, red, yellow, all] = [0, 0, 0, 0.05];
      for (const { is, by, where } of mine) {
        const near = where[i * 4 + 3] as number;
        if (near === 0) continue;
        const part = (near / 255) * Math.exp(-((unlike(now, is) / KIN) ** 2) / 2);
        light += by[0] * LIGHT * part;
        red += by[1] * part;
        yellow += by[2] * part;
        all += part;
      }
      const to = fromLab([now[0] + light / all, now[1] + red / all, now[2] + yellow / all]);
      for (const n of [0, 1, 2] as const) data.data[i * 4 + n] = to[n];
    }
    ctx.putImageData(data, 0, 0);
  });
  return { canvas, apart };
}
