import { apartFrom, type Lab } from '../../core/colour';
import { poseOf, type Shot } from '../../core/film';
import type { DrawnPuppet } from '../../view/figures';
import { type DrawnFilm, drawFilm, type FilmShot } from '../../view/films';
import { stamp } from '../../view/plain';
import { farFrom, type Piece } from './heads';
import { blurred, type Ctx, canvasOf, inSize, labAt, pixelsOf } from './paint-over';

/** Where two drawings are more different than this, something new was drawn. */
const NEW = 8;

interface Over {
  /** What is painted over: the finished figure, and on it the drawing of what is new. */
  drawn: DrawnFilm;
  /** The same without what is new. */
  bare: HTMLCanvasElement;
  /** Where something new was drawn: black there, and empty everywhere else. */
  put: HTMLCanvasElement;
}

/** What is new in one position beside another one, drawn over the finished painting of that. Everything else is finished. */
export function drawnOver(
  puppet: DrawnPuppet,
  shot: Shot,
  under: Shot,
  { source, joint, density }: Piece,
  { w, h, paper, most }: { w: number; h: number; paper: string; most: number },
): Over {
  const drawn = drawFilm(puppet, [shot], { w, h }, { paper, most })[0] as DrawnFilm;
  const { scale, shots } = drawn.film;
  const [{ at, foot }] = shots as [FilmShot];
  const ground = [at[0] + foot[0], at[1] + foot[1]] as const;
  const plain = (paint: (ctx: Ctx) => void) =>
    canvasOf(w, h, (ctx) => {
      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, w, h);
      paint(ctx);
    });
  const { seen, pose } = poseOf(puppet, under);
  const before = pixelsOf(plain((ctx) => stamp(ctx, seen as DrawnPuppet, pose, ...ground, scale)));
  const now = pixelsOf(drawn.picture);
  const by = scale / density;
  const bare = plain((ctx) =>
    ctx.drawImage(
      source,
      ground[0] - joint[0] * by,
      ground[1] - joint[1] * by,
      source.width * by,
      source.height * by,
    ),
  );
  const put = canvasOf(w, h, (ctx) => {
    const all = ctx.createImageData(w, h);
    for (let i = 0; i < all.data.length; i += 4)
      if (apartFrom(labAt(now, i), labAt(before, i)) > NEW) all.data[i + 3] = 255;
    ctx.putImageData(all, 0, 0);
  });
  const only = canvasOf(w, h, (ctx) => {
    ctx.drawImage(put, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.drawImage(drawn.picture, 0, 0);
  });
  const picture = plain((ctx) => {
    ctx.drawImage(bare, 0, 0);
    ctx.drawImage(only, 0, 0);
  });
  return { drawn: { ...drawn, picture }, bare, put };
}

/** How far from its drawing a thing can still be painted: the end of a scarf, a fold. In parts of the width of the sheet. */
const BESIDE = 0.09;
/** From here on a colour is not only another shade of what was there. */
const OTHER = 13;
/** So many points of the picture are enough to know how a painter has changed the colours of everything. */
const POINTS = 6000;
/** And so many to know the colours of what was put on. */
const COLOURS = 150;

/**
 * The finished painting `bare`, and from `raw` only what was put on it. A painter who is asked for a scarf paints the
 * scarf, and gives the whole animal a little other colours with it: blue became grey, and a green belly cream. Beside this
 * one the next position is painted, and there it would become more so.
 *
 * What was put on is where it was drawn, and round that wherever the painting has its colours instead of those of the
 * finished one: an end that flies, a knot, a fold.
 */
export function onlyWorn(
  raw: HTMLCanvasElement,
  bare: HTMLCanvasElement,
  put: HTMLCanvasElement,
): HTMLCanvasElement {
  const { width: w, height: h } = bare;
  const over = inSize(raw, w, h);
  const [before, after] = [pixelsOf(blurred(bare, 2)), pixelsOf(blurred(over, 2))];
  const far = farFrom(put);
  const near = w * BESIDE;
  const away: number[] = [];
  for (let i = 0; i < w * h; i++) if ((far[i] as number) > near) away.push(i);
  const every = Math.max(1, Math.floor(away.length / POINTS));
  const shaded = shadesOf(
    away
      .filter((_, n) => n % every === 0)
      .map((i) => [labAt(before, i * 4), labAt(after, i * 4)] as [Lab, Lab]),
  );
  const own: Lab[] = [];
  const inside = far.reduce((sum, is) => sum + (is === 0 ? 1 : 0), 0);
  let count = 0;
  far.forEach((is, i) => {
    if (is === 0 && count++ % Math.ceil(inside / COLOURS) === 0) own.push(labAt(after, i * 4));
  });
  /** Whether it has a colour of what was put on, and not one that was there. */
  const isOther = (i: number) => {
    const now = labAt(after, i * 4);
    const by = apartFrom(shaded(labAt(before, i * 4)), now);
    return by > OTHER && own.some((colour) => apartFrom(colour, now) < by / 2);
  };
  const taken = new Uint8Array(w * h);
  const open: number[] = [];
  far.forEach((is, i) => {
    if (is > 0) return;
    taken[i] = 1;
    open.push(i);
  });
  while (open.length > 0) {
    const i = open.pop() as number;
    const x = i % w;
    for (const next of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
      if (next < 0 || next >= w * h || taken[next] || (far[next] as number) > near || !isOther(next))
        continue;
      taken[next] = 1;
      open.push(next);
    }
  }
  const mask = canvasOf(w, h, (ctx) => {
    const all = ctx.createImageData(w, h);
    taken.forEach((is, i) => {
      all.data[i * 4 + 3] = is ? 255 : 0;
    });
    ctx.putImageData(all, 0, 0);
  });
  return canvasOf(w, h, (ctx) => {
    ctx.drawImage(bare, 0, 0);
    ctx.drawImage(
      canvasOf(w, h, (on) => {
        on.drawImage(blurred(mask, 1), 0, 0);
        on.globalCompositeOperation = 'source-in';
        on.drawImage(over, 0, 0);
      }),
      0,
      0,
    );
  });
}

/** How a painter has changed all colours, out of pairs of what was there and what came back: every one a mixture of all. */
function shadesOf(pairs: [Lab, Lab][]): (lab: Lab) => Lab {
  const row = ([l, a, b]: Lab) => [l, a, b, 1];
  // The sums for the best mixture, with a little pull towards leaving everything as it was.
  const sums = Array.from({ length: 4 }, () => new Array<number>(7).fill(0));
  for (const [from, to] of pairs) {
    const one = row(from);
    for (let r = 0; r < 4; r++) {
      const line = sums[r] as number[];
      for (let c = 0; c < 4; c++) line[c] = (line[c] as number) + (one[r] as number) * (one[c] as number);
      for (let c = 0; c < 3; c++)
        line[4 + c] =
          (line[4 + c] as number) + (one[r] as number) * ((to[c] as number) - (from[c] as number));
    }
  }
  for (let r = 0; r < 4; r++)
    (sums[r] as number[])[r] = ((sums[r] as number[])[r] as number) + pairs.length * 0.5 + 1;
  for (let r = 0; r < 4; r++) {
    const line = sums[r] as number[];
    const first = line[r] as number;
    for (let c = 0; c < 7; c++) line[c] = (line[c] as number) / first;
    for (let other = 0; other < 4; other++) {
      if (other === r) continue;
      const them = sums[other] as number[];
      const by = them[r] as number;
      for (let c = 0; c < 7; c++) them[c] = (them[c] as number) - by * (line[c] as number);
    }
  }
  return (lab) =>
    lab.map(
      (was, c) =>
        was + row(lab).reduce((sum, value, r) => sum + value * ((sums[r] as number[])[4 + c] as number), 0),
    ) as unknown as Lab;
}
