import type { Doll, DollPart } from './doll';
import { dot, plus, type Solid, seenFrom, times, unit, type Vec } from './solid';

/**
 * Looks at a doll: which part is seen at every point of a picture, and where its lines go. A ray goes from each point into
 * the picture until it meets something. The ink comes where one part ends and another begins, and where the body turns away
 * behind itself, as somebody draws who draws with a pen. Only numbers here, no screen.
 */

export interface Looking {
  /** 0 it looks at us, 90 to the right in pure profile, -90 to the left, and 180 we see it from behind. */
  turned: number;
  /** From how far above, in degrees. */
  above?: number;
  /** Pixels for a centimetre. */
  scale: number;
  /** How far round the point on the ground between its feet the picture reaches, in centimetres. */
  reach: { left: number; right: number; up: number; down: number };
  /**
   * How far before and behind its middle there is something, in centimetres. Without it as far as it is large: three quarters
   * of the longest way in `reach`, and never less than 75.
   */
  deep?: number;
  /** The colour of the lines. With `own` every part has a line in a dark shade of its own colour. */
  ink?: string;
  /** With `inside` there is no line round the whole doll, only where two parts meet and where a fold is. */
  outline?: 'inside';
  /** How dark a line in its own colour is: 0.34 of it without a word, and nearer to 1 a softer one. */
  faint?: number;
  /** Lays a shade on what looks away from the light, with a firm edge, as in a picture that is cut out of paper. */
  shade?: Shade;
  /** How much of its colour the farther leg keeps, 0 to 1. */
  farther?: number;
}

/** Light on a doll. Without it every part has one even colour, which is what a painter wants to paint over. */
export interface Shade {
  /** To where the light is, as it is seen: to the right, up, and towards us. */
  from: Vec;
  /**
   * The light is always on the side to which somebody looks, and `from` tells it for whoever looks to the right. So the front
   * of a face is light and its side is dark whichever way it looks, as in any game that turns its figures over.
   */
  turns?: true;
  /**
   * So many square centimetres a spot of light in the shade has to have, or of shade in the light. A smaller one is left out,
   * and so is a much smaller one of something that only peeps through something else, such as skin through hair.
   */
  spots?: number;
  /** How much of its colour something keeps in the shade, 0 to 1. */
  keeps?: number;
  /** The colour of the shade, which is laid over that. */
  tint?: string;
  /** Where the shade begins: 1 is what looks straight at the light, and 0 what is turned away from it by a right angle. */
  under?: number;
}

/** A picture in rows, four numbers for a pixel: red, green, blue and how solid it is. */
export interface Picture {
  w: number;
  h: number;
  data: Uint8ClampedArray;
}

export interface Looked {
  w: number;
  h: number;
  /** Where the ground between the feet is in the pictures. */
  ground: [x: number, y: number];
  /** Each part that is seen at all, alone in a picture of the full size. On each other they are the whole doll. */
  parts: Map<string, Picture>;
  /** Where a point of the doll is in the pictures. */
  seen: (point: Vec) => [x: number, y: number];
}

/** The way that is `turned` for somebody who looks to the right, or to the left with a minus, and is turned partly to us. */
export const PARTLY = 43;

/** Every pixel is looked at in so many places each way. */
const FINE = 2;
/** So many of those are looked at together first, to see whether anything is near. */
const TOGETHER = 8;
/** Lines that hang together in fewer points than this are left over from a fold, and no part of the drawing. */
const SPECK = 14;
/** The way of a ray is cut into pieces of so many centimetres, and each knows what is near it. */
const SLICE = 6;
type Some = (depth: number) => { which: number[]; free: number };

const rgbOf = (colour: string): Vec =>
  [1, 3, 5].map((i) => Number.parseInt(colour.slice(i, i + 2), 16)) as unknown as Vec;

export function lookedAt(
  { bones, parts }: Doll,
  {
    turned,
    above = 4,
    scale,
    reach,
    ink = '#4a3a30',
    farther = 0.76,
    // Whoever bends down or lies back reaches as far towards us as to the sides, and a large head further still.
    deep: front = Math.max(75, 0.75 * Math.max(reach.up, reach.left, reach.right)),
    shade,
    outline,
    faint = 0.34,
  }: Looking,
): Looked {
  const [t, e] = [(turned * Math.PI) / 180, (above * Math.PI) / 180];
  const level: Vec = [-Math.sin(t), 0, Math.cos(t)];
  const right: Vec = [Math.cos(t), 0, Math.sin(t)];
  const towards = plus(times(level, Math.cos(e)), [0, 1, 0], Math.sin(e));
  const up = plus(times([0, 1, 0], Math.cos(e)), level, -Math.sin(e));
  const [w, h] = [Math.ceil((reach.left + reach.right) * scale), Math.ceil((reach.up + reach.down) * scale)];
  const [W, H] = [w * FINE, h * FINE];
  const fine = scale * FINE;
  const start = (x: number, y: number): Vec =>
    plus(times(right, (x + 0.5) / fine - reach.left), up, reach.up - (y + 0.5) / fine);

  const [tx, ty, tz] = towards;
  /** Which part was the nearest one when it was asked last. */
  let nearest = 0;
  const solids = parts.map(({ solid }) => solid);
  const farFrom = (which: number[], x: number, y: number, z: number): number => {
    let far = 1e6;
    for (const i of which) {
      const one = (solids[i] as Solid)(x, y, z);
      if (one < far) {
        far = one;
        nearest = i;
      }
    }
    return far;
  };
  /** How deep a ray goes until it is so near to something. Nothing if it goes past. */
  const met = (
    [x, y, z]: Vec,
    start: number,
    near: number,
    steps: number,
    some: Some,
  ): number | undefined => {
    let depth = start;
    for (let step = 0; step < steps && depth > -front; step++) {
      const { which, free } = some(depth);
      const far = Math.min(farFrom(which, x + tx * depth, y + ty * depth, z + tz * depth), free);
      if (far < near) return depth;
      depth -= far * 0.8;
    }
    return undefined;
  };
  const everything = parts.map((_, i) => i);
  const all: Some = () => ({ which: everything, free: 1e6 });

  const part = new Int16Array(W * H).fill(-1);
  const depth = new Float32Array(W * H).fill(-99);
  const wide = (TOGETHER * 0.75) / fine;
  for (let top = 0; top < H; top += TOGETHER)
    for (let left = 0; left < W; left += TOGETHER) {
      const middle = start(Math.min(left + TOGETHER / 2, W - 1), Math.min(top + TOGETHER / 2, H - 1));
      const deep = met(middle, front, wide + 0.1, 60, all);
      if (deep === undefined) continue;
      // Most of the doll is far away from here, and is not asked again and again.
      const slices = new Map<number, ReturnType<Some>>();
      const some: Some = (at) => {
        const slice = Math.floor(at / SLICE);
        const known = slices.get(slice);
        if (known) return known;
        const [x, y, z] = plus(middle, towards, (slice + 0.5) * SLICE);
        const reach = wide + SLICE / 2 + 1;
        const found = {
          which: everything.filter((i) => (solids[i] as Solid)(x, y, z) < reach * 1.3),
          free: 1,
        };
        slices.set(slice, found);
        return found;
      };
      for (let y = top; y < Math.min(top + TOGETHER, H); y++)
        for (let x = left; x < Math.min(left + TOGETHER, W); x++) {
          const found = met(start(x, y), deep + wide, 0.03, 120, some);
          if (found !== undefined) {
            part[y * W + x] = nearest;
            depth[y * W + x] = found;
          }
        }
    }
  healed(part, depth, W, H);
  sewn(parts, part, depth, W, H, 1.9 * fine);
  if (shade?.spots) closed(part, depth, W, (shade.spots / 3) * fine * fine);

  const colours = parts.map(({ colour }) => rgbOf(colour));
  const inked = ink === 'own' ? undefined : rgbOf(ink);
  const ownInk = colours.map((colour) => plus(times(colour, faint), OWN_INK));
  const shadeAt =
    shade &&
    shadesOf(
      shade.turns && turned < 0 ? { ...shade, from: [-shade.from[0], shade.from[1], shade.from[2]] } : shade,
      part,
      depth,
      W,
      H,
      fine,
    );
  const inShade = parts.map(({ shaded }) => shaded && rgbOf(shaded));
  const tint = rgbOf(shade?.tint ?? '#3c4c90');
  const keeps = shade?.keeps ?? 0.74;
  const known = new Map<string, Vec>();
  const far = turned > 0 && turned < 180 ? 'left' : turned < 0 ? 'right' : undefined;
  const line = linesOf(parts, part, depth, W, H, far, outline === 'inside');
  const colourAt = (x: number, y: number): Vec => {
    const i = y * W + x;
    if (line[i]) return inked ?? (ownInk[part[i] as number] as Vec);
    const one = parts[part[i] as number] as DollPart;
    const point = plus(start(x, y), towards, depth[i]);
    const drawn = one.drawn?.(...seenFrom(one.frame ?? bones.body, point));
    if (drawn && !known.has(drawn)) known.set(drawn, rgbOf(drawn));
    const colour = (drawn && known.get(drawn)) || (colours[part[i] as number] as Vec);
    const seen = one.leg && one.leg === far ? times(colour, farther) : colour;
    const own = inShade[part[i] as number];
    if (own && shadeAt?.[i]) return drawn ? times(seen, 0.88) : own;
    return shadeAt?.[i]
      ? plus(times(seen, keeps), tint, (1 - keeps) * (0.3 + 0.0022 * Math.max(...seen)))
      : seen;
  };
  // Every pixel out of the few places that were looked at in it, for each part apart.
  const pictures = new Map<string, Picture>();
  const places = FINE * FINE;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const here = new Map<number, [count: number, sum: Vec]>();
      let whole = 0;
      for (let n = 0; n < places; n++) {
        const [fx, fy] = [x * FINE + (n % FINE), y * FINE + Math.floor(n / FINE)];
        const which = part[fy * W + fx] as number;
        if (which < 0) continue;
        const [count, sum] = here.get(which) ?? [0, [0, 0, 0] as Vec];
        here.set(which, [count + 1, plus(sum, colourAt(fx, fy))]);
        whole++;
      }
      for (const [which, [count, sum]] of here) {
        const { id } = parts[which] as DollPart;
        const picture = pictures.get(id) ?? { w, h, data: new Uint8ClampedArray(w * h * 4) };
        pictures.set(id, picture);
        // Where two parts meet in one pixel both of them fill it, or the paper would be seen between them.
        picture.data.set([...times(sum, 1 / count), (whole / places) * 255], (y * w + x) * 4);
      }
    }
  return {
    w,
    h,
    ground: [reach.left * scale, reach.up * scale],
    parts: pictures,
    seen: (point) => [(dot(point, right) + reach.left) * scale, (reach.up - dot(point, up)) * scale],
  };
}

/** What a line in the colour of its part gets besides a third of that: a little of a dark blue. */
const OWN_INK: Vec = [12, 12, 26];

/** How wide the spot is over which a slope is measured, in centimetres. Less shows every wrinkle of the distances. */
const SLOPE = 0.9;

/** Which points look away from the light. What is next to another part is measured on its own side only. */
function shadesOf(
  { from: light, under = 0.3, spots = 0 }: Shade,
  part: Int16Array,
  depth: Float32Array,
  W: number,
  H: number,
  fine: number,
): Uint8Array {
  const dark = new Uint8Array(W * H);
  const [lx, ly, lz] = unit(light);
  const wide = Math.max(1, Math.round(SLOPE * fine));
  /** How fast it comes towards us along one direction, in centimetres for a centimetre. */
  const slope = (i: number, by: number, room: number, back: number): number => {
    const mine = part[i];
    let [a, b] = [0, 0];
    for (let n = 1; n <= wide && n <= room; n++) {
      if (
        part[i + n * by] !== mine ||
        Math.abs((depth[i + n * by] as number) - (depth[i + (n - 1) * by] as number)) > 1.5
      )
        break;
      a = n;
    }
    for (let n = 1; n <= wide && n <= back; n++) {
      if (
        part[i - n * by] !== mine ||
        Math.abs((depth[i - n * by] as number) - (depth[i - (n - 1) * by] as number)) > 1.5
      )
        break;
      b = n;
    }
    if (a + b === 0) return 0;
    return (((depth[i + a * by] as number) - (depth[i - b * by] as number)) * fine) / (a + b);
  };
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if ((part[i] as number) < 0) continue;
      const [sx, sy] = [-slope(i, 1, W - 1 - x, x), slope(i, W, H - 1 - y, y)];
      if ((sx * lx + sy * ly + lz) / Math.hypot(sx, sy, 1) < under) dark[i] = 1;
    }
  if (spots > 0) evened(dark, part, W, spots * fine * fine);
  return dark;
}

/** Gives a small piece of a part, which has nearly all of itself elsewhere, to what it peeps through. */
function closed(part: Int16Array, depth: Float32Array, W: number, least: number): void {
  const known = new Uint8Array(part.length);
  const pieces: { mine: number; spot: number[]; round: Map<number, number> }[] = [];
  const largest = new Map<number, number>();
  for (let first = 0; first < part.length; first++) {
    const mine = part[first] as number;
    if (mine < 0 || known[first]) continue;
    const [spot, round] = [[first], new Map<number, number>()];
    known[first] = 1;
    for (let n = 0; n < spot.length; n++) {
      const i = spot[n] as number;
      for (const next of [i - 1, i + 1, i - W, i + W]) {
        const other = part[next] ?? -1;
        if (other !== mine) round.set(other, (round.get(other) ?? 0) + 1);
        else if (!known[next]) {
          known[next] = 1;
          spot.push(next);
        }
      }
    }
    largest.set(mine, Math.max(largest.get(mine) ?? 0, spot.length));
    if (spot.length < least) pieces.push({ mine, spot, round });
  }
  for (const { mine, spot, round } of pieces) {
    if (spot.length > 0.03 * (largest.get(mine) as number)) continue;
    const [through, edge] = [...round].reduce((a, b) => (b[1] > a[1] ? b : a));
    if (through < 0 || edge < 0.6 * [...round.values()].reduce((a, b) => a + b, 0)) continue;
    for (const i of spot.sort((a, b) => a - b)) {
      // As deep as what it now belongs to, or a fold would be drawn round it.
      const near = [i - 1, i - W, i + 1, i + W].find((next) => part[next] === through);
      if (near !== undefined) depth[i] = depth[near] as number;
      part[i] = through;
    }
  }
}

/** Takes every spot away that is smaller than that, and is not most of its part. */
function evened(dark: Uint8Array, part: Int16Array, W: number, least: number): void {
  const sizes = new Map<number, number>();
  for (const one of part) sizes.set(one, (sizes.get(one) ?? 0) + 1);
  const done = new Uint8Array(part.length);
  for (let first = 0; first < part.length; first++) {
    const mine = part[first] as number;
    if (mine < 0 || done[first]) continue;
    const spot = [first];
    done[first] = 1;
    for (let n = 0; n < spot.length; n++) {
      const i = spot[n] as number;
      for (const next of [i - 1, i + 1, i - W, i + W]) {
        if (part[next] !== mine || done[next] || dark[next] !== dark[first]) continue;
        done[next] = 1;
        spot.push(next);
      }
    }
    if (spot.length < Math.min(least, (sizes.get(mine) ?? 0) * 0.3))
      for (const i of spot) dark[i] = 1 - (dark[i] as number);
  }
}

/** A ray that only grazes a fold can go past. Such a hole of a few points, with the doll on both sides of it, is no gap. */
function healed(part: Int16Array, depth: Float32Array, W: number, H: number): void {
  for (let round = 0; round < 4; round++)
    for (const by of [W, 1])
      for (const reach of [1, 2, 3])
        for (let i = by; i < W * H - reach * by; i++) {
          if ((part[i] as number) >= 0) continue;
          const [a, b] = [i - by, i + reach * by];
          if ((part[a] as number) < 0 || (part[b] as number) < 0) continue;
          if (Math.abs((depth[a] as number) - (depth[b] as number)) >= 12) continue;
          [part[i], depth[i]] = [part[a] as number, depth[a] as number];
        }
}

/** What is sewn on ends where a fold of the cloth comes before it. A strip of it on the fold would be a second line close to the first. */
function sewn(
  parts: DollPart[],
  part: Int16Array,
  depth: Float32Array,
  W: number,
  H: number,
  narrow: number,
): void {
  parts.forEach(({ sewnOn }, mine) => {
    const cloth = sewnOn === undefined ? -1 : parts.findIndex(({ id }) => id === sewnOn);
    if (cloth < 0) return;
    const deep = (i: number) => depth[i] as number;
    for (let y = 0; y < H; y++)
      for (let from = y * W + 1; from < (y + 1) * W - 1; from++) {
        const begins =
          part[from] === mine && (part[from - 1] !== mine || Math.abs(deep(from) - deep(from - 1)) > 3);
        if (!begins) continue;
        let to = from + 1;
        while (part[to] === mine && Math.abs(deep(to) - deep(to - 1)) <= 3) to++;
        const before = part[from - 1] === mine && deep(from) - deep(from - 1) > 3;
        const after = part[to] === mine && deep(to - 1) - deep(to) > 3;
        if (to - from < narrow && (before || after)) part.fill(cloth, from, to);
        from = to - 1;
      }
  });
}

/** Where the ink goes. */
function linesOf(
  parts: DollPart[],
  part: Int16Array,
  depth: Float32Array,
  W: number,
  H: number,
  far: DollPart['leg'],
  onlyInside: boolean,
): Uint8Array {
  const line = new Uint8Array(W * H);
  // Parts of one skin count as one. The farther leg has a colour of its own, and so a line round it.
  const isFar = ({ leg }: DollPart) => leg !== undefined && leg === far;
  const same = parts.map((mine, i) =>
    mine.one ? parts.findIndex((other) => other.one === mine.one && isFar(other) === isFar(mine)) : i,
  );
  const folds = parts.map((one) => one.folds ?? 1.6);
  for (const [dx, dy] of [
    [1, 0],
    [0, 1],
    [1, 1],
    [-1, 1],
  ] as const)
    for (let y = 0; y < H - dy; y++)
      for (let x = Math.max(0, -dx); x < W - Math.max(0, dx); x++) {
        const [i, n] = [y * W + x, (y + dy) * W + x + dx];
        const [a, b] = [part[i] as number, part[n] as number];
        if (a < 0 && b < 0) continue;
        if (onlyInside && (a < 0 || b < 0)) continue;
        const inside =
          Math.abs((depth[i] as number) - (depth[n] as number)) > (folds[Math.max(a, 0)] as number);
        if (a !== b && (a < 0 || b < 0 || same[a] !== same[b])) line[i] = line[n] = 1;
        else if (inside) line[i] = line[n] = 1;
      }
  // What hangs together in only a few points.
  const seen = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    if (!line[i] || seen[i]) continue;
    const spot = [i];
    seen[i] = 1;
    for (let n = 0; n < spot.length; n++) {
      const at = spot[n] as number;
      const [x, y] = [at % W, Math.floor(at / W)];
      for (let yy = Math.max(y - 1, 0); yy <= Math.min(y + 1, H - 1); yy++)
        for (let xx = Math.max(x - 1, 0); xx <= Math.min(x + 1, W - 1); xx++) {
          const next = yy * W + xx;
          if (!line[next] || seen[next]) continue;
          seen[next] = 1;
          spot.push(next);
        }
    }
    if (spot.length < SPECK * FINE) for (const at of spot) line[at] = 0;
  }
  // A pen is as wide as the places that make one pixel.
  for (let more = 1; more < FINE; more++) {
    for (let i = W * H - 1; i >= W; i--) line[i] = (line[i] as number) | (line[i - W] as number);
    for (let i = W * H - 1; i > 0; i--) if (i % W) line[i] = (line[i] as number) | (line[i - 1] as number);
  }
  // Half of the pen goes outside of the doll, and is a part of what it goes round: of the doll itself, not of the pen beside it,
  // or the line of a brim would run on down the neck.
  const doll = part.slice();
  for (let i = 0; i < W * H; i++) {
    if (!line[i] || (doll[i] as number) >= 0) continue;
    const beside = [i - 1, i - W, i + 1, i + W, i - W - 1, i - W + 1, i + W - 1, i + W + 1, i - 2, i - 2 * W];
    part[i] = doll[beside.find((n) => (doll[n] ?? -1) >= 0) ?? i] as number;
  }
  return line;
}

/** A doll as large as this is seen from everywhere without being cut off, whatever it does. */
export const roomFor = (tall: number): Looking['reach'] => ({
  left: tall * 0.55,
  right: tall * 0.55,
  up: tall * 1.12,
  down: tall * 0.12,
});
