import { apartFrom, fromLab, type Lab } from '../../core/colour';
import { headIn, headParts, poseOf, type Shot } from '../../core/film';
import type { DrawnPuppet } from '../../view/figures';
import { stamp } from '../../view/plain';
import { allRound, type Stuffs, stuffAt, surely } from './even';
import { blurred, boundsOf, type Ctx, canvasOf, discOf, flood, labAt, pixelsOf } from './paint-over';

/**
 * A painted figure is cut in two at the neck, so that every one of its faces can be put on every one of its positions. The
 * painter moves things a little, so where the head goes is looked up in the painting and not in the drawing.
 */

/** Something that has been cut out, and the point in it that is the joint. */
export interface Piece {
  source: HTMLCanvasElement;
  joint: [x: number, y: number];
  /** Pixels for one unit. */
  density: number;
  /** Where the neck goes into the collar, all along its width, measured from the joint in units. Only a head has it. */
  edge?: [x: number, y: number][];
}

/** How far every pixel is from the nearest one with something in it. */
export function farFrom(canvas: HTMLCanvasElement): Float32Array {
  const { width: w, height: h } = canvas;
  const pixels = pixelsOf(canvas);
  const far = Float32Array.from({ length: w * h }, (_, i) => ((pixels[i * 4 + 3] as number) > 128 ? 0 : 1e6));
  // Once down and once up. This runs over millions of points, so it is written out.
  const nearer = (i: number, from: number, more: number) => {
    const one = (far[from] as number) + more;
    if (one < (far[i] as number)) far[i] = one;
  };
  for (let y = 0, i = 0; y < h; y++)
    for (let x = 0; x < w; x++, i++) {
      if (far[i] === 0) continue;
      if (x > 0) nearer(i, i - 1, 1);
      if (y === 0) continue;
      nearer(i, i - w, 1);
      if (x > 0) nearer(i, i - w - 1, Math.SQRT2);
      if (x < w - 1) nearer(i, i - w + 1, Math.SQRT2);
    }
  for (let y = h - 1, i = w * h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--, i--) {
      if (far[i] === 0) continue;
      if (x < w - 1) nearer(i, i + 1, 1);
      if (y === h - 1) continue;
      nearer(i, i + w, 1);
      if (x < w - 1) nearer(i, i + w + 1, Math.SQRT2);
      if (x > 0) nearer(i, i + w - 1, Math.SQRT2);
    }
  return far;
}

/** A painted collar can stand this much higher than the drawn one, as a part of the height of the figure. */
const COLLAR = 0.05;
/** As far as this from the neck it is looked up which colours the head has there, and which the clothes. */
const ROUND_NECK = 0.1;

/**
 * How far two colours are from each other when one of them may only be in a better light. Skin in the sun is as pale as a
 * white collar, and skin in the shade as dark as hair, but how red and how yellow they are for their light stays.
 */
function toneApart(one: Lab, other: Lab): number {
  const [mine, its] = [one, other].map(([light, a, b]) => [a, b].map((c) => c / Math.max(light, 20))) as [
    number[],
    number[],
  ];
  return Math.hypot((mine[0] as number) - (its[0] as number), (mine[1] as number) - (its[1] as number));
}

/**
 * How far what is seen is from a stuff in this colour. Cloth in the shade loses its colour with the light, but skin does not:
 * painters shade it with a warm red, and for its light it is then nearer to a brown shirt than to the bright cheek.
 */
const stuffApart = (stuff: Lab, seen: Lab): number =>
  Math.min(
    toneApart(stuff, seen),
    Math.hypot(stuff[1] - seen[1], stuff[2] - seen[2]) / Math.max(stuff[0], 20),
  );

/** The one of these colours that is nearest, whatever the light. */
const nearestOf = (colours: Lab[], to: Lab): Lab | undefined =>
  [...colours].sort((a, b) => stuffApart(a, to) - stuffApart(b, to))[0];

/** Known colours of the head and of the rest that are this far apart can be told from each other by that alone. */
const TELLS = 0.07;

/** The line of a pen is darker than this, also where it is thin. */
const PEN = 68;

/** And so much darker than what is on both sides of it. Between a neck in the light and a white collar it is often pale. */
const PALE_PEN = 12;

/** Nobody is more heads high than this. A rider is, together with the horse, and has no larger collar for that. */
const HEADS = 6.5;

/** What is neither of the head nor of the rest. */
const NOBODY = 2;

/** So much of the head each of its known colours is taken to be. */
const SEEN = 0.15;

/**
 * Which points round the neck belong to the head. The drawing alone does not tell: a painter lets the collar stand higher,
 * and a piece of it would nod with the head and leave a gap in the coat. So where both are near, the colour decides: that of
 * what is surely head, or that of what is surely not. Where both have the same one, as a tree has, the drawing decides.
 */
function byColour(
  pixels: Uint8ClampedArray,
  [w, h]: [number, number],
  [head, rest]: [Float32Array, Float32Array],
  above: (i: number) => number,
  toNeck: (i: number) => number,
  tall: number,
  known: [head: Lab[], rest: Lab[]],
  isHeld: Uint8Array,
): Uint8Array {
  const [room, round] = [COLLAR * tall, ROUND_NECK * tall];
  const full = (i: number) => (pixels[i * 4 + 3] as number) > 128;
  const isUnsure = (i: number) =>
    above(i) > 0 && (head[i] as number) < room && (rest[i] as number) < room && full(i) && !isHeld[i];
  const counts = [new Map<string, number>(), new Map<string, number>()] as const;
  const hues = [new Map<string, number>(), new Map<string, number>()] as const;
  const all = [0, 0] as [number, number];
  const cellFor = (colour: Lab) => colour.map((c) => Math.round(c / 7));
  const hueFor = ([, a, b]: Lab) => [Math.round(a / 3), Math.round(b / 4)];
  const cellOf = (i: number) => cellFor(labAt(pixels, i * 4));
  const hueOf = (i: number) => hueFor(labAt(pixels, i * 4));
  const near: number[] = [];
  for (let i = 0; i < w * h; i++) {
    if (!full(i) || toNeck(i) > round || isHeld[i]) continue;
    if (isUnsure(i)) near.push(i);
    const which = above(i) > 0 && (head[i] as number) < (rest[i] as number) ? 0 : 1;
    // Only what the drawing has there as well is certain. A collar is mostly near the neck, and a light on it is nowhere else,
    // so its colours count from half as far. It is seldom lower than it was drawn, but often higher.
    if (((which === 0 ? head : rest)[i] as number) > 0) continue;
    if (isUnsure(i) && (which === 0 || (head[i] as number) < room / 2)) continue;
    const cell = cellOf(i).join();
    counts[which].set(cell, (counts[which].get(cell) ?? 0) + 1);
    const hue = hueOf(i).join();
    hues[which].set(hue, (hues[which].get(hue) ?? 0) + 1);
    all[which]++;
  }
  const belongs = Uint8Array.from({ length: w * h }, (_, i) =>
    Number(above(i) > 0 && (head[i] as number) < (rest[i] as number) && !isHeld[i]),
  );
  if (all[0] < 50 || all[1] < 50) return belongs;
  // From behind there is hardly any skin that surely is the head, and the nape would go to the coat. What is known about the
  // colours of somebody counts as if a part of the head, or of the rest, had been seen in each of them.
  for (const which of [0, 1] as const) {
    const more = Math.round(all[which] * SEEN);
    for (const colour of known[which]) {
      const [cell, hue] = [cellFor(colour).join(), hueFor(colour).join()];
      counts[which].set(cell, (counts[which].get(cell) ?? 0) + more);
      hues[which].set(hue, (hues[which].get(hue) ?? 0) + more);
      all[which] += more;
    }
  }
  /** How much of the head, or of the rest, has about this colour. */
  const partOf = (which: 0 | 1, [a, b, c]: number[]) => {
    let sum = 0;
    for (const x of [-1, 0, 1])
      for (const y of [-1, 0, 1])
        for (const z of [-1, 0, 1])
          sum += counts[which].get(`${(a as number) + x},${(b as number) + y},${(c as number) + z}`) ?? 0;
    return sum / all[which] + 0.002;
  };
  /** The same without how light it is. */
  const hueIn = (which: 0 | 1, [a, b]: number[]) => {
    let sum = 0;
    for (const x of [-1, 0, 1])
      for (const y of [-1, 0, 1]) sum += hues[which].get(`${(a as number) + x},${(b as number) + y}`) ?? 0;
    return sum / all[which] + 0.01;
  };
  const says = new Float32Array(w * h);
  const byLook = new Float32Array(w * h);
  for (const i of near) {
    const cell = cellOf(i);
    const hue = hueOf(i);
    // A light on the skin is as pale as a collar in the shade, but its hue is another. Dark lines have none of their own.
    const byHue = Math.log(hueIn(0, hue) / hueIn(1, hue));
    const isPlain = Math.abs(byHue) > 1.5 && labAt(pixels, i * 4)[0] > 45;
    const counted = isPlain ? byHue : byHue + Math.log(partOf(0, cell) / partOf(1, cell));
    const own = labAt(pixels, i * 4);
    const [ofMine, ofRest] = known.map((colours) => nearestOf(colours, own)) as [Lab?, Lab?];
    const colour =
      ofMine && ofRest && own[0] > 45 && toneApart(ofMine, ofRest) > TELLS
        ? 3 * Math.log((stuffApart(ofRest, own) + 0.01) / (stuffApart(ofMine, own) + 0.01)) +
          Math.min(Math.max(counted, -1), 1) / 2
        : counted;
    byLook[i] = colour;
    says[i] = colour + (((rest[i] as number) - (head[i] as number)) / room) * 1.2;
  }
  // One point alone can be anything. So those round it are asked too.
  const wide = Math.max(Math.round(tall * 0.006), 1);
  const isNear = new Set(near);
  const ofHead = new Uint8Array(belongs);
  for (const i of near) {
    let sum = 0;
    for (let y = -wide; y <= wide; y++)
      for (let x = -wide; x <= wide; x++) if (isNear.has(i + y * w + x)) sum += says[i + y * w + x] as number;
    ofHead[i] = Number(sum > 0);
  }
  // A thin line beside the neck is the outline of the collar, unless it has the colour of the head, like the tip of a lock.
  const thick = new Uint8Array(w * h);
  for (const i of near) {
    const disc: number[] = [];
    for (let y = -2; y <= 2; y++)
      for (let x = -2; x <= 2; x++) if (x * x + y * y < 6) disc.push(i + y * w + x);
    if (disc.every((n) => ofHead[n])) for (const n of disc) thick[n] = 1;
  }
  for (const i of near) if (ofHead[i] && !thick[i] && (byLook[i] as number) < 1) ofHead[i] = 0;
  // Asking those round it makes the edge a little too wide. What is there and looks like the collar goes back to it, but not
  // further than that, or the line at the side of the neck would be peeled off all the way up.
  for (let step = 0; step <= wide; step++) {
    const back = near.filter(
      (i) =>
        ofHead[i] &&
        (byLook[i] as number) < 0 &&
        [i - 1, i + 1, i - w, i + w].some((n) => full(n) && !ofHead[n]),
    );
    for (const i of back) ofHead[i] = 0;
  }
  // Whatever does not hang together with its own side is a light on the cloth, or a shadow on the skin. What only a held thing
  // joins to the clothes is a lock of hair behind it.
  const sure = (which: number) =>
    (function* () {
      for (let i = 0; i < w * h; i++)
        if (full(i) && !isNear.has(i) && !isHeld[i] && belongs[i] === which) yield i;
    })();
  const [mine, others] = [1, 0].map((which) =>
    // A lock that looks out on the farther side of a spear hangs together with the hair behind it.
    flood(w, h, sure(which), (i) => full(i) && (ofHead[i] === which || (which === 1 && isHeld[i] === 1))),
  ) as [Uint8Array, Uint8Array];
  for (const i of near) {
    if (ofHead[i] && !mine[i]) ofHead[i] = 0;
    else if (!ofHead[i] && !others[i]) ofHead[i] = 1;
  }
  // The bright side of a neck can be as white as the collar. But a pen goes round a collar: what lies next to the neck without
  // a line between, and is shut off from the clothes by one, is the neck.
  const lightAt = (i: number) => (full(i) ? labAt(pixels, i * 4)[0] : 0);
  const isLine = (i: number) =>
    [3, 3 * w].some((by) => Math.min(lightAt(i - by), lightAt(i + by)) - lightAt(i) > PALE_PEN);
  const isLight = (i: number) => full(i) && !ofHead[i] && lightAt(i) > PEN && !isLine(i);
  const asked = new Uint8Array(w * h);
  for (const start of near) {
    if (asked[start] || !isLight(start)) continue;
    const spot = [start];
    asked[start] = 1;
    let [beside, clothes, isShut] = [0, 0, true];
    for (let n = 0; n < spot.length && isShut; n++) {
      const i = spot[n] as number;
      if (!isNear.has(i)) isShut = false;
      if ((rest[i] as number) === 0) clothes++;
      for (const next of [i - 1, i + 1, i - w, i + w]) {
        if (ofHead[next]) beside++;
        if (asked[next] || !isLight(next)) continue;
        asked[next] = 1;
        spot.push(next);
      }
    }
    if (isShut && beside > 3 && clothes < spot.length / 2) for (const i of spot) ofHead[i] = 1;
  }
  // The outline of the neck, or a bit of paper between it and the hair, can still stand up from the collar like a thorn.
  // Another head has an outline of its own. So whatever is thin there and was not drawn is of no use to either of them.
  const isRest = (i: number) => full(i) && !ofHead[i];
  const broad = new Uint8Array(w * h);
  const [soft, disc, wider] = [2, 3, 4].map((radius) => discOf(radius).map(([dx, dy]) => dy * w + dx)) as [
    number[],
    number[],
    number[],
  ];
  for (let i = 0; i < w * h; i++)
    if (toNeck(i) < round && isRest(i) && disc.every((by) => isRest(i + by)))
      for (const by of wider) broad[i + by] = 1;
  const left = near.filter((i) => !ofHead[i] && !broad[i] && (rest[i] as number) > 0);
  for (const i of left) ofHead[i] = NOBODY;
  // Its soft edge goes with it.
  for (const i of left) for (const by of soft) if (!full(i + by) && !broad[i + by]) ofHead[i + by] = NOBODY;
  // An open mouth can be as red as the dress, and a line of the pen lead from it to the collar. But what the head shuts in on
  // all sides is the head, or one looks through its mouth. A hand before the face was drawn with the rest and stays there.
  const isOpen = (i: number) =>
    ofHead[i] !== 1 &&
    (isHeld[i] === 1 || (head[i] as number) > 0 || [i - 1, i + 1, i - w, i + w].some((n) => !full(n)));
  const reached = flood(
    w,
    h,
    (function* () {
      for (let i = 0; i < w * h; i++) if (isOpen(i)) yield i;
    })(),
    (i) => ofHead[i] !== 1,
  );
  for (let i = 0; i < w * h; i++) if (full(i) && ofHead[i] !== 1 && !reached[i]) ofHead[i] = 1;
  return ofHead;
}

/** So far a head goes on under the clothes, as a part of the height of the figure. Whoever nods shows no gap then. */
const UNDER = 0.015;

/** This far from its edge the neck has a colour of its own. Nearer there is the shade of the collar, and its line. */
const INSIDE = 0.015;

/**
 * A head that goes on under the rest of the figure. Only downwards, and with the colour of the neck: on another body the
 * collar is a little lower, or not as wide, and there nothing of the first one may be seen beside the neck. `neck` is its
 * colour, if it is known: from behind the hair can hide all of it.
 */
function reaching(
  head: HTMLCanvasElement,
  whole: HTMLCanvasElement,
  tall: number,
  above: (i: number) => number,
  neck?: Lab,
  others: Lab[] = [],
): { source: HTMLCanvasElement; ends: [x: number, y: number][] } {
  const { width: w, height: h } = head;
  const covered = pixelsOf(whole);
  const [under, inside] = [UNDER, INSIDE].map((part) => Math.max(Math.round(part * tall), 1)) as [
    number,
    number,
  ];
  let ends: number[] = [];
  const source = canvasOf(w, h, (ctx) => {
    ctx.drawImage(head, 0, 0);
    const data = ctx.getImageData(0, 0, w, h);
    const to = data.data;
    const before = new Uint8ClampedArray(to);
    const has = (i: number) => i >= 0 && (before[i * 4 + 3] as number) > 200;
    for (let i = 0; i < w * (h - 1); i++) {
      if (!has(i) || has(i + w) || (covered[(i + w) * 4 + 3] as number) < 250) continue;
      // Only as wide as the neck is: a thin rest of the collar beside it does not go on.
      if (Array.from({ length: inside }, (_, n) => i - (n + 1) * w).every(has)) ends.push(i);
    }
    const lightness = (i: number) => labAt(before, i * 4)[0];
    const isNeck = (i: number) => !neck || nearestOf([neck, ...others], labAt(before, i * 4)) === neck;
    // A lock beside the neck ends there as well, but higher up or apart from it. The neck is one piece, and the widest one of
    // those that end at the joint. A plait that hangs down before the shoulder shuts off more than that under the ear.
    const widest = (of: number[]): number[] => {
      const runs: number[][] = [];
      for (const i of [...of].sort((a, b) => (a % w) - (b % w))) {
        const last = runs.at(-1)?.at(-1);
        const isNext =
          last !== undefined &&
          (i % w) - (last % w) <= inside / 2 &&
          Math.abs(Math.floor(i / w) - Math.floor(last / w)) <= inside / 2;
        if (isNext) runs.at(-1)?.push(i);
        else runs.push([i]);
      }
      const width = (run: number[]) => ((run.at(-1) ?? 0) % w) - ((run[0] ?? 0) % w);
      const low = runs.filter((run) => above(run[Math.floor(run.length / 2)] ?? 0) < COLLAR * tall);
      return (low.length > 0 ? low : runs).sort((a, b) => width(b) - width(a))[0] ?? [];
    };
    ends = widest(ends);
    // Where the neck itself is seen, it tells how wide it is, and not the hair that hangs over the collar next to it.
    const seen = widest(ends.filter((i) => isNeck(i - inside * w)));
    if (seen.length > ends.length * 0.4) {
      const [left, right] = [(seen[0] ?? 0) % w, (seen.at(-1) ?? 0) % w];
      ends = ends.filter((i) => i % w >= left && i % w <= right);
    }
    for (const i of ends) {
      // The neck is painted with lines, and one of them would become a stripe. So the colour is that of the skin round it, and
      // neither that of a line nor that of the chin, which can be just above.
      const beside = ends
        .filter((n) => Math.abs((n % w) - (i % w)) <= inside * 1.5)
        .flatMap((n) => Array.from({ length: Math.ceil(inside / 2) }, (_, up) => n - (inside + up) * w))
        .filter((n) => has(n) && isNeck(n))
        .sort((a, b) => lightness(a) - lightness(b));
      const middle = lightness(beside[Math.floor(beside.length / 2)] ?? i);
      const skin = beside.filter((n) => Math.abs(lightness(n) - middle) < 8);
      const colour =
        skin.length === 0 && neck
          ? fromLab(neck)
          : [0, 1, 2].map(
              (n) =>
                skin.reduce((sum, at) => sum + (before[at * 4 + n] as number), 0) / Math.max(skin.length, 1),
            );
      // The shade of the collar is on the neck, and not on the hair that hangs before it.
      const from = skin.length > 0 && isNeck(i - inside * w) ? i - Math.floor(inside / 2) * w : i + w;
      for (let n = from; n <= i + under * w && n < w * h; n += w)
        if (n <= i || (!has(n) && (covered[n * 4 + 3] as number) >= 250)) {
          to.set(colour, n * 4);
          to[n * 4 + 3] = 255;
        }
    }
    ctx.putImageData(data, 0, 0);
  });
  return { source, ends: ends.map((i) => [i % w, Math.floor(i / w)]) };
}

/** A head is moved so far at most to sit in its collar, as a part of the height of the figure. */
const SEAT = 0.03;

/** A neck that is narrower than this beside the one that comes in its place has not been found as a whole. */
const WHOLE = 0.72;

/**
 * How far a head has to go so that its neck stands in the collar of this position as it does in its own one, in units. In one
 * painting the neck comes out longer than in the next one, or stands a little further back. The head would slide on it with
 * every step, or a gap be seen in the collar.
 */
export function seated(
  goal: Piece,
  one: Piece,
  turn: number,
  fit: Fit,
  tall: number,
): [across: number, down: number] {
  const [edge, collar] = [goal.edge ?? [], one.edge ?? []];
  const angle = (turn * Math.PI) / 180;
  if (edge.length === 0 || collar.length === 0) return [0, 0];
  const most = SEAT * tall;
  const within = (by: number) => Math.min(Math.max(by, -most), most);
  const mine = edge.map(([x, y]) => {
    const [gx, gy] = [x * fit.size, y * fit.size];
    return [
      gx * Math.cos(angle) - gy * Math.sin(angle) + fit.by[0],
      gx * Math.sin(angle) + gy * Math.cos(angle) + fit.by[1],
    ] as const;
  });
  const [its, own] = [collar, mine].map((of) => {
    const all = of.map(([x]) => x);
    return [Math.min(...all), Math.max(...all)];
  }) as [[number, number], [number, number]];
  const [left, right] = [its[0] - own[0], its[1] - own[1]];
  // Where a part of the neck was not found, in a bright light or under hair, only the side that was found tells where it is.
  const isWhole = its[1] - its[0] > (own[1] - own[0]) * WHOLE;
  const across = within(isWhole ? (left + right) / 2 : Math.abs(left) < Math.abs(right) ? left : right);
  const apart = mine
    .flatMap(([x, y]) => {
      const there = collar.filter(([cx]) => Math.abs(cx - x - across) < 0.5).map(([, cy]) => cy);
      return there.length > 0 ? [Math.max(...there) - y] : [];
    })
    .sort((a, b) => a - b);
  return [across, apart.length > 0 ? within(apart[Math.floor(apart.length / 2)] as number) : 0];
}

/** So much of a head is below its joint when it is held before the body and not on top of it, as an animal does. */
const BEFORE = 0.25;

/** Whether this is the head of an animal: the joint of it is somewhere in the middle. */
function isBefore(head: Float32Array, above: (i: number) => number): boolean {
  let [all, below] = [0, 0];
  head.forEach((far, i) => {
    if (far > 0) return;
    all++;
    if (above(i) < 0) below++;
  });
  return below > all * BEFORE;
}

/** So far beside its drawing a thing is painted that is held before a head, as a part of the height of the figure. */
const SLIPS = 0.02;
/** So much of a stuff is drawn higher than any collar if it is held and not worn. */
const HIGH = 0.25;
/** What lies this near the head tells how it was painted, in the same measure. */
const BESIDE = 0.5;
/** So many points that hang together are more than an odd colour at an edge. */
const SPECK = 40;
/** The edge of a held thing is measured in pieces of so many points. */
const PIECE = 6;

/** How far every pixel is from the nearest one of these. */
const farFromThese = (w: number, h: number, isOne: (i: number) => boolean): Float32Array =>
  farFrom(
    canvasOf(w, h, (ctx) => {
      const data = ctx.createImageData(w, h);
      for (let i = 0; i < w * h; i++) data.data[i * 4 + 3] = isOne(i) ? 255 : 0;
      ctx.putImageData(data, 0, 0);
    }),
  );

/** Here and there a few points at the edge of a thing have a colour of their own. They are no clothes. */
function withSpecks(w: number, h: number, isThing: Uint8Array, isDrawn: (i: number) => boolean): Uint8Array {
  const all = Uint8Array.from(isThing);
  const asked = Uint8Array.from(isThing);
  for (let start = 0; start < w * h; start++) {
    if (asked[start] || !isDrawn(start)) continue;
    const speck = [start];
    asked[start] = 1;
    for (let n = 0; n < speck.length; n++) {
      const i = speck[n] as number;
      for (const next of [i - 1, i + 1, i - w, i + w]) {
        if (asked[next] !== 0 || !isDrawn(next)) continue;
        asked[next] = 1;
        speck.push(next);
      }
    }
    if (speck.length < SPECK) for (const i of speck) all[i] = 1;
  }
  return all;
}

/** The line through most of these points, whatever a few of them do. Straight on where there are too few. */
function lineThrough(points: [number, number][]): (at: number) => number {
  const middle = (all: number[]) => all.sort((a, b) => a - b)[all.length >> 1] ?? 0;
  if (points.length < 4) return () => middle(points.map(([, y]) => y));
  const slope = middle(
    points.flatMap(([x, y], i) => points.slice(i + 1).map(([x2, y2]) => (y2 - y) / (x2 - x))),
  );
  const start = middle(points.map(([x, y]) => y - slope * x));
  return (at) => start + slope * at;
}

/**
 * What is held, where it was painted. That is a little beside the drawing and at a slightly other angle, or it is a little wider.
 * How much one sees where there is nothing but paper round it, and before the head it goes straight on: the hair behind it can
 * have its colour there.
 */
function asPainted(
  pixels: Uint8ClampedArray,
  [w, h]: [number, number],
  held: Uint8Array,
  isFree: (i: number) => boolean,
  reach: number,
): Uint8Array {
  if (!held.includes(1)) return held;
  const [out, within] = [1, 0].map((which) => farFromThese(w, h, (i) => held[i] === which)) as [
    Float32Array,
    Float32Array,
  ];
  /** How far outside of its drawing, and less than nothing inside of it. */
  const outside = (i: number) => (held[i] ? 1 - (within[i] as number) : (out[i] as number));
  /** On which side of it: left, right, above or below. */
  const sideOf = (i: number) => {
    const [x, y] = [1, w].map((by) => outside(i + by) - outside(i - by)) as [number, number];
    return Math.abs(x) >= Math.abs(y) ? Number(x > 0) : 2 + Number(y > 0);
  };
  const along = (i: number, side: number) => (side < 2 ? Math.floor(i / w) : i % w);
  const steps = Math.ceil(reach);
  const isFull = (i: number) => (pixels[i * 4 + 3] as number) > 128;
  const near: number[] = [];
  // Of each short piece of an edge, how much of the painting is how far outside.
  const pieces = [0, 1, 2, 3].map(() => new Map<number, [number, number][]>());
  for (let i = w; i < w * (h - 1); i++) {
    const far = Math.round(outside(i));
    if (far > steps) continue;
    near.push(i);
    if (far < -steps || !isFree(i)) continue;
    const side = sideOf(i);
    const piece = Math.floor(along(i, side) / PIECE);
    const found = pieces[side] as Map<number, [number, number][]>;
    if (!found.has(piece))
      found.set(
        piece,
        Array.from({ length: 2 * steps + 1 }, () => [0, 0]),
      );
    const one = found.get(piece)?.[far + steps];
    if (one) one[isFull(i) ? 1 : 0]++;
  }
  const ends = pieces.map((found) =>
    lineThrough(
      [...found].flatMap(([piece, far]) => {
        const counted = far.flatMap(([no, yes], at) =>
          no + yes > 0 ? [{ at: at - steps, share: yes / (no + yes) }] : [],
        );
        const last = counted.findLastIndex(({ share }) => share > 0.5);
        const [inmost] = counted;
        if (!inmost || last < 0 || last === counted.length - 1) return [];
        // Between two points too: an edge that is a little aslant moves by less than one of them.
        const end = counted.reduce((sum, { share }) => sum + share, inmost.at - 1);
        return [[(piece + 0.5) * PIECE, end] as [number, number]];
      }),
    ),
  );
  const all = new Uint8Array(w * h);
  for (const i of near) {
    const side = sideOf(i);
    const end = ends[side]?.(along(i, side)) ?? 0;
    // And the line of the pen round it.
    if (isFull(i) && outside(i) <= Math.min(end, reach) + 1) all[i] = 1;
  }
  return all;
}

/**
 * The head and the rest of a painted figure. A hand before the face stays with the rest. Nothing for whoever has no head.
 * `stuffs` are the colours in which this figure is painted, if they are known.
 */
export function inTwo(
  puppet: DrawnPuppet,
  shot: Shot,
  { source, joint, density }: Piece,
  stuffs?: Stuffs,
):
  | {
      head: Piece;
      body: HTMLCanvasElement;
      turn: number;
      at: [number, number];
      /** How tall whoever has this head is, without a horse under them. */
      tall: number;
      before?: true;
      behind?: (i: number) => boolean;
    }
  | undefined {
  const held = headIn(puppet, shot);
  if (!held) return undefined;
  const { width: w, height: h } = source;
  const { seen, pose } = poseOf(puppet, shot);
  const mine = headParts(seen);
  const drawn = [true, false].map((which) =>
    canvasOf(w, h, (ctx) =>
      stamp(ctx, seen as DrawnPuppet, pose, ...joint, density, (part) =>
        mine.has(part) === which ? 'source-over' : 'destination-out',
      ),
    ),
  ) as [HTMLCanvasElement, HTMLCanvasElement];
  const [head, rest] = drawn.map(farFrom) as [Float32Array, Float32Array];
  const neck: [number, number] = [joint[0] + held.at[0] * density, joint[1] + held.at[1] * density];
  const angle = (held.turn * Math.PI) / 180;
  const from = (i: number): [number, number] => [(i % w) - neck[0], Math.floor(i / w) - neck[1]];
  // Whatever is below the joint is the collar, also where the drawing has the neck in front of it.
  const above = (i: number) => {
    const [dx, dy] = from(i);
    return dx * Math.sin(angle) - dy * Math.cos(angle);
  };
  const toNeck = (i: number) => Math.hypot(...from(i));
  if (isBefore(head, above)) {
    // Head and neck have the same skin, so only the drawing tells. Each of them goes on a little where the other one is: the
    // head lies in front, and whoever nods shows the neck behind the jaw.
    const [under, line] = [UNDER * puppet.tall * density, 2];
    const mine = (i: number) => (rest[i] as number) - (head[i] as number);
    const part = (share: (i: number) => number) => {
      const canvas = canvasOf(w, h, (ctx) => ctx.drawImage(source, 0, 0));
      const ctx = canvas.getContext('2d') as Ctx;
      const all = ctx.getImageData(0, 0, w, h);
      for (let i = 0; i < w * h; i++)
        all.data[i * 4 + 3] = (all.data[i * 4 + 3] as number) * Math.min(Math.max(share(i), 0), 1);
      ctx.putImageData(all, 0, 0);
      return canvas;
    };
    return {
      head: { source: part((i) => mine(i) + line), joint: neck, density },
      body: part((i) => under - mine(i)),
      before: true,
      tall: puppet.tall,
      ...held,
    };
  }
  let highest = 0;
  head.forEach((far, i) => {
    if (far === 0) highest = Math.max(highest, above(i) / density);
  });
  const tall = Math.min(puppet.tall, highest * HEADS);
  // The lines of the pen are the same everywhere, on a collar too, and tell nothing.
  const [onHead, onRest] = drawn.map((one) => surely(pixelsOf(one), w, h, allRound(tall, density))) as [
    string[],
    string[],
  ];
  // No collar is drawn as high as this. It is a hand before the face or a spear beside it, and wood is as brown as hair. So
  // the drawing tells where that is, down to the collar.
  const ofRest = pixelsOf(drawn[1]);
  const isDrawn = (i: number) => (rest[i] as number) === 0;
  const stuffCount = new Map<string, [high: number, low: number]>();
  for (let i = 0; i < w * h; i++) {
    const stuff = isDrawn(i) ? stuffAt(ofRest, i) : '';
    if (!stuff) continue;
    const found = stuffCount.get(stuff) ?? [0, 0];
    found[above(i) > COLLAR * tall * density ? 0 : 1]++;
    stuffCount.set(stuff, found);
  }
  // The point of the spear is of steel like the armour, and that is no held thing.
  const alsoWorn = new Set(onHead);
  const onlyHeld = new Set(
    [...stuffCount].flatMap(([stuff, [high, low]]) =>
      high > (high + low) * HIGH && !alsoWorn.has(stuff) ? [stuff] : [],
    ),
  );
  const isOfHeld = Uint8Array.from({ length: w * h }, (_, i) =>
    Number(onlyHeld.size > 0 && isDrawn(i) && onlyHeld.has(stuffAt(ofRest, i))),
  );
  const carried = onlyHeld.size > 0 ? withSpecks(w, h, isOfHeld, isDrawn) : isOfHeld;
  /** How far the nearest of the clothes is. */
  const worn = carried.includes(1)
    ? farFromThese(w, h, (i) => (rest[i] as number) === 0 && !carried[i])
    : rest;
  const drawnNear = (
    part: HTMLCanvasElement,
    far: number,
    counts = (_: number) => true,
  ): Map<string, number> => {
    const [pixels, round] = [pixelsOf(part), far * tall * density];
    const found = new Map<string, number>();
    for (let i = 0; i < w * h; i++) {
      const stuff = toNeck(i) < round && counts(i) ? stuffAt(pixels, i) : '';
      if (stuff) found.set(stuff, (found.get(stuff) ?? 0) + 1);
    }
    return found;
  };
  // Of the clothes only what comes near the head. A white apron on the chest is no collar, and a pale chin would go to it.
  const comesNear = (i: number) => (head[i] as number) < COLLAR * tall * density && !carried[i];
  const known = drawn.map((part, which) => {
    if (!stuffs) return [];
    const found = drawnNear(part, ROUND_NECK, which === 1 ? comesNear : undefined);
    const all = [...found.values()].reduce((sum, one) => sum + one, 0);
    return [...found].flatMap(([stuff, count]) => {
      const colour = count > all * 0.05 ? stuffs.get(stuff)?.colour : undefined;
      return colour ? [colour] : [];
    });
  }) as [Lab[], Lab[]];
  const slips = SLIPS * tall * density;
  const isThing = asPainted(
    pixelsOf(source),
    [w, h],
    carried,
    (i) =>
      (head[i] as number) > 2 * slips &&
      (head[i] as number) < BESIDE * tall * density &&
      (worn[i] as number) > 2 * slips,
    slips,
  );
  const mineOf = byColour(
    pixelsOf(source),
    [w, h],
    [head, worn],
    above,
    toNeck,
    tall * density,
    known,
    isThing,
  );
  /** How much of what is round each point is of this kind, 0 to 1. */
  const softly = (isIt: (which: number) => boolean): Float32Array => {
    const belongs = canvasOf(w, h, (ctx) => {
      const data = ctx.createImageData(w, h);
      for (let i = 0; i < w * h; i++) data.data[i * 4 + 3] = isIt(mineOf[i] as number) ? 255 : 0;
      ctx.putImageData(data, 0, 0);
    });
    const pixels = pixelsOf(blurred(belongs, 1));
    return Float32Array.from({ length: w * h }, (_, i) => (pixels[i * 4 + 3] as number) / 255);
  };
  const [ofHead, notOfBody] = [softly((which) => which === 1), softly((which) => which !== 0)];
  const share = (part: (i: number) => number) =>
    canvasOf(w, h, (ctx) => {
      ctx.drawImage(source, 0, 0);
      const data = ctx.getImageData(0, 0, w, h);
      for (let i = 3; i < data.data.length; i += 4) data.data[i] = (data.data[i] as number) * part(i >> 2);
      ctx.putImageData(data, 0, 0);
    });
  // What was drawn of the head next to where it goes into the clothes. A collar can hide the joint itself.
  const atJoint = [0.5, 1, 1.5, 2]
    .map((far) => drawnNear(drawn[0], COLLAR * far))
    .map((found) => [...found].sort(([, a], [, b]) => b - a)[0])
    .find((one) => one && one[1] > 20);
  const neckIs = atJoint && stuffs?.get(atJoint[0])?.colour;
  // Hair that hangs down before the shoulders is the same as on the head, and it is always behind the face.
  const hair = new Set(onHead);
  if (atJoint) hair.delete(atJoint[0]);
  const [hanging, others] = [true, false].map((which) =>
    farFrom(
      canvasOf(w, h, (ctx) => {
        const data = ctx.createImageData(w, h);
        onRest.forEach((stuff, i) => {
          if (stuff && hair.has(stuff) === which) data.data[i * 4 + 3] = 255;
        });
        ctx.putImageData(data, 0, 0);
      }),
    ),
  ) as [Float32Array, Float32Array];
  const { source: longer, ends } = reaching(
    share((i) => ((ofHead[i] as number) > 0.5 ? 1 : 0)),
    source,
    tall * density,
    above,
    neckIs,
    known[0].filter((colour) => colour !== neckIs),
  );
  return {
    // It lies behind the rest, and reaches a little under it.
    head: {
      source: longer,
      joint: neck,
      density,
      edge: ends.map(([x, y]) => [(x - neck[0]) / density, (y - neck[1]) / density]),
    },
    // Solid up to the edge, or one looks through both of them there.
    body: share((i) => (mineOf[i] === NOBODY ? 0 : Math.min((1 - (notOfBody[i] as number)) * 2, 1))),
    // At the joint itself the head goes into the clothes.
    behind: (i) =>
      !isThing[i] &&
      above(i) > SEAT * tall * density &&
      (hanging[i] as number) < COLLAR * tall * density &&
      (hanging[i] as number) < (others[i] as number),
    tall,
    ...held,
  };
}

/** So much of the hair on the body goes on under the edge of the head, in units. The chin is not in the same place in every face. */
const TUCKED = 1;

/**
 * A body without the hair that lies behind its head, wherever the head covers it. The body is in the game before the head, for
 * the sake of the collar, and the plait at the farther cheek would hang over the chin. `joint` is where the head goes.
 */
export function tucked(
  body: HTMLCanvasElement,
  behind: (i: number) => boolean,
  head: Piece,
  joint: [number, number],
  density: number,
  turn: number,
  size: number,
): HTMLCanvasElement {
  const { width: w, height: h } = body;
  const inside = farFrom(
    canvasOf(w, h, (ctx) => {
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'destination-out';
      ctx.translate(...joint);
      ctx.rotate((turn * Math.PI) / 180);
      ctx.scale((size * density) / head.density, (size * density) / head.density);
      ctx.drawImage(head.source, -head.joint[0], -head.joint[1]);
    }),
  );
  return canvasOf(w, h, (ctx) => {
    ctx.drawImage(body, 0, 0);
    const data = ctx.getImageData(0, 0, w, h);
    for (let i = 0; i < w * h; i++)
      if ((inside[i] as number) > TUCKED * density && behind(i))
        data.data[i * 4 + 3] =
          (data.data[i * 4 + 3] as number) * Math.max(1 + TUCKED * density - (inside[i] as number), 0);
    ctx.putImageData(data, 0, 0);
  });
}

/** A piece on a small square, with its joint always at the same point. */
function seenAt(
  { source, joint, density }: Piece,
  side: number,
  by: number,
  turn: number,
): (Lab | undefined)[] {
  const pixels = pixelsOf(
    canvasOf(side, side, (ctx) => {
      ctx.translate(side / 2, side * 0.8);
      ctx.rotate((turn * Math.PI) / 180);
      ctx.scale(by / density, by / density);
      ctx.drawImage(source, -joint[0], -joint[1]);
    }),
  );
  return Array.from({ length: side * side }, (_, i) =>
    (pixels[i * 4 + 3] as number) > 128 ? labAt(pixels, i * 4) : undefined,
  );
}

/** What is only in one of them counts as much as two colours that have nothing to do with each other. */
const STRANGE = 60;

/** How far two pictures are from each other when the second one is moved. */
function apart(
  goal: (Lab | undefined)[],
  one: (Lab | undefined)[],
  side: number,
  dx: number,
  dy: number,
  counts?: (Lab | undefined)[],
): number {
  let [sum, count] = [0, 0];
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      if (counts && !counts[y * side + x]) continue;
      const [fx, fy] = [x - dx, y - dy];
      const a = goal[y * side + x];
      const b = fx < 0 || fy < 0 || fx >= side || fy >= side ? undefined : one[fy * side + fx];
      if (!a && !b) continue;
      count++;
      sum += a && b ? Math.min(apartFrom(a, b), STRANGE) : STRANGE;
    }
  return sum / Math.max(count, 1);
}

export interface Fit {
  /** How far it has to be moved, in units. */
  by: [x: number, y: number];
  /** How much larger it has to be. */
  size: number;
  /** What is still different. 0 is the same, and more than 25 is somebody else. */
  apart: number;
}

/**
 * Where one painting of a head fits best on another one of the same head. With `finer`, sizes a little larger and smaller
 * than the best of `sizes` are tried as well. `only` lies where `goal` does, and only what has something in it counts: a head
 * that was painted larger shows less of the shoulders, and is the same head.
 */
export function fitted(
  goal: Piece,
  one: Piece,
  turn = 0,
  sizes: number[] = [1],
  { finer = [], only }: { finer?: number[]; only?: HTMLCanvasElement } = {},
): Fit {
  const bounds = boundsOf(only ?? goal.source);
  if (!bounds) throw new Error('There is no head');
  const tall = Math.max(bounds[2], bounds[3]) / goal.density;
  let best: Fit = { by: [0, 0], size: 1, apart: Number.POSITIVE_INFINITY };
  // First roughly and far, and then exactly.
  for (const [side, reach, all] of [
    [56, 9, sizes],
    [180, 5, undefined],
  ] as const) {
    const by = (side * 0.6) / tall;
    const target = seenAt(goal, side, by, 0);
    const counts = only && seenAt({ ...goal, source: only }, side, by, 0);
    const from = best;
    for (const size of all ?? [from.size, ...finer.map((more) => from.size + more)]) {
      const piece = seenAt({ ...one, density: one.density / size }, side, by, turn);
      const [cx, cy] = from.by.map((units) => Math.round(units * by)) as [number, number];
      for (let dy = cy - reach; dy <= cy + reach; dy++)
        for (let dx = cx - reach; dx <= cx + reach; dx++) {
          const now = apart(target, piece, side, dx, dy, counts);
          // What was measured roughly cannot be compared with what is measured exactly.
          if (now < best.apart || (all === undefined && best === from))
            best = { by: [dx / by, dy / by], size, apart: now };
        }
    }
  }
  return best;
}
