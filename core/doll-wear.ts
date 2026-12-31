import { type Bones, type DollPart, lying, type Pair, pairOf } from './doll';
import type { Feeling } from './person';
import {
  behind,
  between,
  block,
  cone,
  cross,
  dot,
  egg,
  type Frame,
  from,
  joined,
  melt,
  melted,
  minus,
  mirrored,
  on,
  plus,
  type Solid,
  scaled,
  seenFrom,
  shared,
  times,
  unit,
  type Vec,
} from './solid';

/**
 * What a doll is made of and wears: a head with a face and hair, hands, and clothes. Every one of them gives parts that sit
 * on the bones of a position, so that a figure is mostly a list of them with its own sizes and colours. The sizes that are
 * there without a word are those of a slim child of 140 centimetres.
 */

export interface FaceLook {
  skin: string;
  /** The colour of the eyes, of the brows and of the lips. */
  eyes: string;
  brows: string;
  lips: string;
  blush?: string;
  /** Points on the nose and the cheeks. */
  freckles?: string;
  ink?: string;
  /** How large the head is: 1 for a child of 140 centimetres. */
  size?: number;
  /** How large the eyes are. */
  open?: number;
  /** Rounder cheeks and a rounder jaw. */
  round?: true;
  /** The skin of the neck, which is in the shade of the chin. Without it nothing tells from the front where the face ends. */
  shade?: string;
  /** The colour of a small stroke under the nose, for whoever is seen from the front. */
  nose?: string;
}

/** What is drawn on a neck: the shade under the chin, and the line of the jaw where the head ends. */
export function underTheJaw(
  jaw: Solid,
  neck: Solid,
  shade: string | undefined,
  ink: string,
): (point: Vec) => string | undefined {
  return (point) => {
    if (!shade) return undefined;
    const [face, below] = [jaw(...point), neck(...point)];
    return below > face ? undefined : below > face - 0.32 ? ink : shade;
  };
}

/** The head and the neck, with a face, as seen from the joint of the neck. Everything on the face is told for its left half. */
export function face({ body, head, build }: Bones, look: FaceLook, now: Feeling = {}): DollPart {
  const { skin, eyes, brows, lips, blush, freckles, ink = '#4a3a30', shade, nose } = look;
  const { size = 1, open: large = 1, round } = look;
  const shape = melt(
    0.8,
    melt(
      4,
      egg([0, 13.6, 0.9], [8.2, 10.4, 8.8]),
      round ? egg([0, 7, 3], [6.6, 5.2, 5.7]) : egg([0, 6.6, 3.3], [5.6, 4.9, 5.6]),
    ),
    egg([0, 9.7, 9.8], [1.2, 1.2, 1.6]),
  );
  const ears = mirrored(egg([8.7, 10.6, -0.3], [1.1, 2.9, 1.9]));
  const { brows: high = 0, slant = 0 } = now;
  const raised = high * (high > 0 ? 1.4 : 0.7);
  const slanted = Math.tan((slant * Math.PI) / 180);
  const mouth = MOUTH[now.mouth ?? 'plain'] ?? (MOUTH.plain as Mouth);
  const down = build.neck - build.hip;
  const neck = cone([0, down - 9, -1.2], [0, down + 4, -0.2], 3.6, 3.5);
  const whole = on(head, scaled(size, joined(shape, ears)));
  const below = underTheJaw(whole, on(body, neck), shade, ink);
  // Larger eyes stand a little farther apart.
  const apart = 1 + (large - 1) * 0.3;
  return {
    id: 'head',
    head: true,
    colour: skin,
    solid: melt(shade ? 0.3 : 1, whole, on(body, neck)),
    frame: head,
    drawn: (px, py, pz) => {
      const under = below(from(head, [px, py, pz]));
      if (under) return under;
      const [x, y, z] = [px / size, py / size, pz / size];
      if (z < 2.5) return undefined;
      const across = Math.abs(x);
      if (nose && Math.abs(y - 8.75 - 0.22 * across ** 2) < 0.15 && across < 1.05) return nose;
      const said = round ? mouth(across / 0.95, (y - 6) / 0.74) : mouth(across, y - 5.7);
      if (said) return said === 'lips' ? lips : said;
      const brow = 15.1 + raised + (across - 3.4) * slanted - 0.12 * (across - 3.3) ** 2;
      if (Math.abs(y - brow) < 0.28 && Math.abs(across - 3.4) < 1.9) return brows;
      const [aside, up] = [(across - 3.35 * apart) / (1.65 * large), (y - 12.4) / large];
      if (now.eyes === 'shut') {
        if (Math.abs(up + 0.55 - 0.5 * aside * aside) < 0.16 && Math.abs(aside) < 1) return ink;
      } else {
        const lid = now.eyes === 'half' ? 0.3 : 2;
        const eye = Math.hypot(aside, up / (now.eyes === 'wide' ? 1.35 : 1.02));
        const iris = Math.hypot((across - 3.3 * apart) / large, up);
        if ((Math.abs(eye - 1.05) < 0.13 && up > 0.1 && up < lid) || (eye < 1 && Math.abs(up - lid) < 0.14))
          return ink;
        if (eye < 1 && up < lid) return iris < 0.45 ? '#20140e' : iris < 0.88 ? eyes : '#fffcf4';
      }
      if (freckles && FRECKLES.some(([at, high]) => Math.hypot(across - at, y - high) < 0.19))
        return freckles;
      if (blush && Math.hypot((across - 4.9) / 1.7, (y - 7.6) / 1.4) < 1) return blush;
      return undefined;
    },
  };
}
/** What is drawn of a mouth so far from its middle: the line of the lips, or a colour of what is seen between them. */
export type Mouth = (across: number, up: number) => 'lips' | `#${string}` | undefined;
export const lined =
  (wide: number, curve: number): Mouth =>
  (across, up) =>
    Math.abs(up - curve * across ** 2) < 0.17 && across < wide ? 'lips' : undefined;
export const open =
  (wide: number, high: number): Mouth =>
  (across, up) => {
    const far = Math.hypot(across / wide, (up + high * 0.4) / high);
    return far < 0.84 ? '#6e2a26' : far < 1.1 ? 'lips' : undefined;
  };
const MOUTH: Record<string, Mouth> = {
  plain: lined(2.1, 0.1),
  smile: lined(2.7, 0.16),
  frown: lined(2, -0.16),
  small: lined(1.1, 0.02),
  grin: (across, up) => {
    const [upper, lower] = [0.1 * across ** 2, 0.36 * across ** 2 - 1.5];
    if (across > 2.6 || up > upper + 0.17 || up < lower - 0.17) return undefined;
    return up > upper - 0.17 || up < lower + 0.17 ? 'lips' : '#fffcf4';
  },
  a: open(1.7, 1.75),
  o: open(1, 1.2),
  e: open(2, 0.85),
};
const FRECKLES: [number, number][] = [
  [2.4, 9.4],
  [3.4, 8.5],
  [4.4, 9.5],
  [5.3, 8.4],
  [1.7, 8.4],
  [3, 7.4],
  [4.6, 7.5],
  [0.5, 11.2],
  [6, 9.4],
];

/** Short hair with a fringe that ends in points, open at the ears, and tufts that stand up, told from their root to their tip. */
export function shortHair(
  { head }: Bones,
  { colour, strands, tufts = [] }: { colour: string; strands: string; tufts?: Pair<Vec>[] },
): DollPart {
  const cap = egg([0, 14.9, -0.5], [10.3, 11, 11]);
  const ears = mirrored(egg([9.6, 10.4, 0.3], [3, 3.9, 3]));
  const cropped: Solid = (x, y, z) => {
    const points = Math.abs(((((Math.atan2(x, z - 0.5) * 2.1 + 0.2) % 1) + 1) % 1) - 0.5) * 2;
    const fringe = 14.8 + 2.2 * points - 0.012 * x ** 2;
    const open = Math.max(1.7 - z + Math.max(y - 7, 0) * 0.15, y - fringe);
    const low = 3.4 + 1.8 * points + Math.min(Math.max(z + 4.5, 0), 6) * 0.95 - y;
    return Math.max(cap(x, y, z), -open, low, -ears(x, y, z));
  };
  const all = melt(1.4, cropped, ...tufts.map(([root, tip]) => cone(root, tip, 2.2, 0.3)));
  return {
    id: 'hair',
    head: true,
    colour,
    // A little shorter steps than it says: the points of the fringe are steeper than a distance can be.
    solid: on(head, (x, y, z) => all(x, y, z) * 0.85),
    frame: head,
    drawn: (x, y, z) => {
      const way = Math.atan2(x, z + 2.5) * 2.4 + 0.06 * (y + 114);
      return Math.abs((((way % 1) + 1) % 1) - 0.5) < 0.045 && y < 24 ? strands : undefined;
    },
  };
}

/** Both hands, with the fingers a little bent and lines between them: a hand without lines is painted as a mitten. */
export function hands(
  { arms }: Bones,
  { colour, size = 0.85, lines = '#4a3a30' }: { colour: string; size?: number; lines?: string },
): DollPart[] {
  const finger = (across: number, i: number): Solid => {
    const root: Vec = [0.1, 6.2, across];
    const knuckle: Vec = [0.7, 9 + (LONGER[i] as number), across * 0.95];
    return joined(cone(root, knuckle, 0.95, 0.88), cone(knuckle, plus(knuckle, [1, 2.5, 0]), 0.88, 0.75));
  };
  const palm = melt(0.35, egg([0, 3.6, 0], [1.7, 4.4, 3.1]), ...[2.3, 0.8, -0.7, -2.1].map(finger));
  const thumb = joined(
    cone([0.3, 1.6, 2.4], [0.8, 4.8, 4.5], 1.1, 1),
    cone([0.8, 4.8, 4.5], [1.2, 7.8, 4.9], 1, 0.75),
  );
  const hand = melt(1.2, palm, thumb);
  return pairOf((i, side, name): DollPart => {
    const { bend, end, hand: way, palm: looks } = arms[i];
    const flat = unit(minus(looks, times(way, dot(looks, way))));
    // The thumb is on the inner side.
    const wide = times(cross(way, flat), -side);
    const at = plus(end, unit(minus(end, bend)), 2.4);
    const frame: Frame = { at, turn: [flat, way, wide] };
    return {
      id: `${name}-hand`,
      one: `${name}-skin`,
      colour,
      solid: on(frame, (x, y, z) => size * hand(x / size, y / size, z / size)),
      frame,
      drawn: (_x, y, z) =>
        y > 6.8 * size && BETWEEN.some((at) => Math.abs(z / size - at) < 0.11) ? lines : undefined,
    };
  }) as unknown as DollPart[];
}
const LONGER = [0.3, 0.9, 0.7, 0];
/** Where one finger ends and the next begins. */
const BETWEEN = [1.5, 0.05, -1.35];

/** Sleeves down to the wrist, and a cuff at the end of each if it has a colour. */
export function sleeves(
  { arms }: Bones,
  { colour, cuff, wide = 4.2 }: { colour: string; cuff?: string; wide?: number },
): DollPart[] {
  return pairOf((i, _, name): DollPart[] => {
    const { from: shoulder, bend, end } = arms[i];
    const fore = unit(minus(end, bend));
    const sleeve = joined(
      cone(shoulder, bend, wide + 0.1, wide - 0.1),
      cone(bend, end, wide - 0.1, wide - 0.7),
    );
    const middle = plus(end, fore, 1.2);
    const ring = shared(
      behind(plus(middle, fore, 1.9), fore),
      behind(plus(middle, fore, -1.9), times(fore, -1)),
    );
    const round = cone(plus(middle, fore, -9), plus(middle, fore, 9), wide - 0.45);
    return [
      { id: `${name}-sleeve`, colour, solid: shared(sleeve, behind(end, fore)) },
      ...(cuff ? [{ id: `${name}-cuff`, colour: cuff, solid: shared(round, ring) }] : []),
    ];
  }).flat();
}

/** Breeches that end under the knee, stockings and boots. `under` is what is worn over the breeches: they never come through it. */
export function legs(
  { build: { ankle: sole }, legs }: Bones,
  look: { breeches: string; stockings: string; boots: string; soles: string; laces?: string },
  under?: Solid,
): DollPart[] {
  return pairOf((i, _, leg): DollPart[] => {
    const { from: hip, bend: knee, end: ankle, foot } = legs[i];
    const down = unit(minus(ankle, knee));
    const back = times(foot.turn[2], -1);
    const calf = plus(plus(knee, down, 15), back, 0.7);
    const trousers = joined(
      cone(between(hip, knee, 0.35), knee, 5.6, 5.8),
      cone(knee, plus(knee, down, 12), 5.8, 5.5),
    );
    const ends = behind(plus(knee, down, 7.4), down);
    const shaft = cone(
      plus(ankle, foot.turn[2], -0.8),
      plus(plus(ankle, foot.turn[2], -0.8), down, -14),
      4.1,
      4.6,
    );
    const top = behind(plus(ankle, down, -10.4), times(down, -1));
    const shoe = melt(2.4, shared(shaft, top), on(foot, cone([0, -3.2, -1.2], [0, -3.9, 9.6], 4.2, 3.9)));
    const flat = on(foot, (_x, y) => -(y + sole));
    return [
      {
        id: `${leg}-breeches`,
        leg,
        colour: look.breeches,
        solid: under ? shared(trousers, ends, (x, y, z) => 0.3 - under(x, y, z)) : shared(trousers, ends),
      },
      {
        id: `${leg}-stocking`,
        leg,
        colour: look.stockings,
        solid: joined(cone(plus(knee, down, 5), calf, 4.3), cone(calf, plus(ankle, back, 0.5), 4.3, 2.6)),
      },
      {
        id: `${leg}-boot`,
        leg,
        colour: look.boots,
        solid: shared(shoe, flat),
        frame: foot,
        drawn: (x, y, z) => {
          if (look.laces && z > 1 && z < 7 && y < 9.4 && Math.abs(x) < 1.7) {
            const way = (y - z * 0.55) * 0.52 + Math.abs(x) * 0.16;
            if (Math.abs((((way % 1) + 1) % 1) - 0.5) < 0.1) return look.laces;
          }
          return y < 1.6 - sole ? look.soles : undefined;
        },
      },
    ];
  }).flat();
}

export interface Smock {
  part: DollPart;
  solid: Solid;
  /** The slope from the neck to the shoulders, on which a collar lies, as seen from the body. */
  yoke: Solid;
  /** The place on the cloth `along` centimetres down the thigh from the hip, and `over` to the left of its middle. */
  surface: (side: 0 | 1, along: number, over: number) => Vec;
  /** The directions of the cloth over a thigh: down along it, out of it, and to the left. */
  cloth: Pair<{ down: Vec; out: Vec; left: Vec }>;
}

/**
 * A loose smock or a shirt that reaches down over the thighs. It is stretched from one thigh to the other, follows them as
 * far as the position says, and lies on them when somebody sits.
 */
export function smock(
  { build, body, legs, stance, sits }: Bones,
  {
    colour,
    reach = 24,
    placket,
    buttons,
  }: { colour: string; reach?: number; placket?: string; buttons?: string },
): Smock {
  const follows = stance.cloth ?? 0.5;
  const falls = times(body.turn[1], -1);
  const thighs = pairOf((i) => unit(minus(legs[i].bend, legs[i].from)));
  const ways = pairOf((i) => (sits ? thighs[i] : unit(plus(times(thighs[i], follows), falls, 1 - follows))));
  const hips = pairOf((i) => legs[i].from);
  const hems = pairOf((i) => plus(hips[i], ways[i], sits ? reach + 3 : reach));
  const [neck, shoulder] = [build.neck - build.hip, build.shoulder - build.hip];

  const sloping = cone([0, neck - 4.6, -0.6], [build.shoulders, shoulder - 0.2, -0.5], 4.3, 3.9);
  const nape = cone([0, neck - 3, -0.8], [0, neck - 13, 0], 3.6, 8.2);
  const yoke: Solid = (x, y, z) => melted(sloping(Math.abs(x), y, z), nape(x, y, z / 0.9) * 0.9, 2);
  const flat = 0.74;
  const chest = cone([0, 30, 0], [0, 5, 0], 9.6, 12.6);
  const belly = cone([0, 5, 0], [0, 0, 0], 12.6, 12.8);
  const trunk = on(body, (x, y, z) =>
    melted(Math.min(chest(x, y, z / flat), belly(x, y, z / flat)) * flat, yoke(x, y, z), 3),
  );
  /** Where the cloth ends, between the end over one thigh and over the other. */
  const ends = (width: number): Solid => {
    const [[ax, ay, az], [bx, by, bz]] = hems;
    const [[ux, uy, uz], [vx, vy, vz]] = ways;
    return (x, y, z) => {
      const w = Math.min(Math.max((x - body.at[0] + width / 2) / width, 0), 1);
      const v = 1 - w;
      const wx = ux * v + vx * w;
      const wy = uy * v + vy * w;
      const wz = uz * v + vz * w;
      const far = (x - ax * v - bx * w) * wx + (y - ay * v - by * w) * wy + (z - az * v - bz * w) * wz;
      return Math.min(far / Math.max(Math.sqrt(wx * wx + wy * wy + wz * wz), 0.3), 6);
    };
  };
  const solid = sits
    ? sitting(trunk, hips, hems, ends(16))
    : standing(trunk, hips, hems, thighs, body.turn[2], reach, ends(20));
  const cloth = pairOf((i) => {
    const down = ways[i];
    const outwards = unit(cross(down, [1, 0, 0]));
    const left = cross(outwards, down);
    return { down, out: outwards, left: left[0] < 0 ? times(left, -1) : left };
  });
  return {
    solid,
    yoke,
    cloth,
    surface: (side, along, over) => {
      const { down, out, left } = cloth[side];
      const start = plus(plus(hips[side], down, along), left, over);
      for (let far = 0; far < 26; far += 0.25) {
        const point = plus(start, out, far);
        if (solid(...point) >= 0) return point;
      }
      return start;
    },
    part: {
      id: 'smock',
      colour,
      // Under the chin it is open.
      solid: shared(
        solid,
        on(body, (x, y, z) => Math.min(-throat(Math.abs(x), y - neck), z - 0.5, 4)),
      ),
      frame: body,
      folds: sits ? 5 : 99,
      drawn: (x, y, z) => {
        if (z <= 3) return undefined;
        const up = y - neck;
        if (buttons && BUTTONS.some((at) => Math.hypot(x, up - at) < 0.62)) return buttons;
        const side = Math.abs(Math.abs(x) - 1.45) < 0.16 && up > -26 && up < -7;
        return placket && (side || (Math.abs(up + 26) < 0.16 && Math.abs(x) < 1.45)) ? placket : undefined;
      },
    },
  };
}
const BUTTONS = [-10.4, -14, -17.8, -21.4, -24.4];

function standing(
  trunk: Solid,
  hips: Pair<Vec>,
  hems: Pair<Vec>,
  thighs: Pair<Vec>,
  ahead: Vec,
  reach: number,
  ends: Solid,
): Solid {
  const skirt: { soft: number; one: Solid }[] = [];
  const add = (soft: number, one: Solid) => skirt.push({ soft, one });
  for (const t of [0.15, 0.5, 0.85, 1.25])
    for (const i of [0, 1] as const) {
      const at = between(hips[i], hems[i], t);
      const wide = 5.7 + 1.7 * t;
      add(3, cone(plus(at, ahead, 0.8 * t), plus(at, ahead, -2.6 * t), wide, wide - 0.4));
      add(2, cone(hips[i], plus(hips[i], thighs[i], reach * Math.min(t, 1.1)), 6.1, 6.4));
    }
  // The cloth is stretched from one thigh to the other, and does not fall in between them.
  for (const t of [0.15, 0.4, 0.65, 0.9, 1.15])
    add(1.5, cone(between(hips[0], hems[0], t), between(hips[1], hems[1], t), 5.7 + 1.7 * t));
  for (const t of [0.3, 0.5, 0.7, 0.9, 1.1])
    add(1, cone(plus(hips[0], thighs[0], reach * t), plus(hips[1], thighs[1], reach * t), 6.2));
  // All of the skirt is inside of this ball, so far away from it nothing of it has to be asked.
  const middle = between(between(hips[0], hips[1], 0.5), between(hems[0], hems[1], 0.6), 0.5);
  const round = egg(middle, [BALL, BALL, BALL]);
  return (x, y, z) => {
    let far = trunk(x, y, z);
    if (round(x, y, z) < far + 3) for (const { soft, one } of skirt) far = melted(far, one(x, y, z), soft);
    return Math.max(far, ends(x, y, z));
  };
}
const BALL = 34;

function sitting(trunk: Solid, hips: Pair<Vec>, hems: Pair<Vec>, ends: Solid): Solid {
  /** Cloth that lies on something sags a little under it, and lies flat on the ground. */
  const sagging = (a: Vec, b: Vec, thick: number, end: number): Solid => {
    const limb = cone(a, b, thick, end);
    const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
    const all = Math.max(dx * dx + dz * dz, 1e-6);
    return (x, y, z) => {
      const t = Math.min(Math.max(((x - a[0]) * dx + (z - a[2]) * dz) / all, 0), 1);
      const under = a[1] + (b[1] - a[1]) * t - y;
      return limb(x, y + Math.min(Math.max(under, 0), 2.5), z);
    };
  };
  const all = melt(
    3,
    trunk,
    ...([0, 1] as const).map((i) => sagging(hips[i], between(hips[i], hems[i], 1.2), 7.4, 6.4)),
    ...[0.25, 0.5].map((t) => sagging(between(hips[0], hems[0], t), between(hips[1], hems[1], t), 5, 5)),
  );
  return shared(all, (_x, y) => 0.4 - y, ends);
}

/** Where the neck is seen between the lapels, round at its lower end: how far a point is from there. */
const throat = (across: number, up: number): number => (Math.hypot(across / 3.9, (up - 0.4) / 4.4) - 1) * 3.9;

/** A round collar with two lapels that meet at the uppermost button, with the bare neck between them above it. */
export function roundCollar(
  { build, body }: Bones,
  { colour, over, yoke }: { colour: string; over: Solid; yoke: Solid },
): DollPart {
  const neck = build.neck - build.hip;
  const edge: Solid = (x, y, z) => {
    const [across, up] = [Math.abs(x), y - neck];
    const lapel = Math.min(
      (Math.hypot((across - 5.9) / 5.8, (up + 4.7) / 4) - 1) * 4,
      Math.max(-4.7 - up, across - 8),
    );
    const open = 0.12 + Math.max(-3.9 - up, 0) * 0.42 - across;
    const ahead = Math.max(lapel, open * 0.8, -throat(across, up));
    const behind = Math.max(-9.4 - up + 0.02 * x * x, across - 11.6);
    const w = Math.min(Math.max(z / 3 + 0.5, 0), 1);
    return Math.max((ahead * w + behind * (1 - w)) * 0.7, up - 0.2);
  };
  const [slope, cut] = [on(body, yoke), on(body, edge)];
  return {
    id: 'collar',
    colour,
    solid: (x, y, z) => Math.max(Math.min(slope(x, y, z), over(x, y, z)) - 0.95, cut(x, y, z)),
  };
}

/** Half of the width of a pocket, and how round the thigh is on which it lies. */
const WIDE_POCKET = 4.2;
const ROUND_POCKET = 14;
/** How far to its own side a pocket looks at most. Further, whoever sees it from the other side would see a strip. */
const MOST_ASIDE = 0.5;
/** So far a pocket goes back at its sides. Flat it would stand out past the edge of the smock, like a bag. */
const goesBack = (across: number): number => across ** 2 / (2 * ROUND_POCKET);

/** A patch pocket on a smock over a thigh, with something flat that looks out of it. It stays on the cloth, whatever somebody does. */
export function pocket(
  { body, sits }: Bones,
  { part, solid, cloth, surface }: Smock,
  {
    side = 0,
    seam,
    holds,
  }: { side?: 0 | 1; seam?: string; holds?: { id: string; colour: string; edge?: string } },
): DollPart[] {
  const { out: outwards } = cloth[side];
  const inwards = side === 0 ? 2.8 : -2.8;
  // It is of stiff cloth and lies flat over a thigh that swings. If it went along with every fold it would be a narrow strip
  // in one step and broad in the next one.
  let [bag, thing]: [Frame, Frame] = (() => {
    const [top, end] = [4.2, 16].map((along) => surface(side, along, inwards)) as [Vec, Vec];
    const up = plus(unit(minus(top, end)), body.turn[1], 0.4);
    // The hip is round, so it looks a little to its own side, and more so where a leg pulls the cloth forward beside it.
    // Straight ahead, its edge would stand in the air.
    const [near, far] = [3, -3].map((edge) => surface(side, 10, inwards + (side === 0 ? edge : -edge))) as [
      Vec,
      Vec,
    ];
    const aside = Math.min(Math.max(dot(minus(near, far), outwards) / 6, 0.29), MOST_ASIDE);
    const turn = lying(up, [0, 0, 0], plus(outwards, [side === 0 ? -aside : aside, 0, 0]));
    const middle = between(top, end, 0.5);
    /** So far out that the cloth comes through nowhere between two places, told along the thigh. */
    const over = (places: number[], wide: number): number =>
      Math.max(
        ...places.flatMap((along) =>
          [-1, -0.5, 0, 0.5, 1].map((edge) => {
            const far = minus(surface(side, along, inwards + edge * wide), middle);
            return dot(far, turn[2]) + goesBack(dot(far, turn[0]));
          }),
        ),
      );
    const bagOver = over([4.6, 7, 10, 13, 15.6], WIDE_POCKET);
    // What looks out of it stands behind its edge.
    const thingOver = Math.max(over([-5, -2, 1, 4], 3.4), bagOver - 0.7);
    return [
      { at: plus(middle, turn[2], bagOver + 0.35), turn },
      { at: plus(plus(middle, turn[1], 9.2), turn[2], thingOver + 0.35), turn },
    ];
  })();
  if (sits) {
    // The cloth with the pocket is pushed together in the lap, on the same side before the belly, and the thing looks up out of it.
    const belly = cone([0, 30, 0], [0, 5, 0], 9.6, 12.6);
    const at = side === 0 ? -4.6 : 4.6;
    let z = 4;
    while (z < 16 && belly(at, 10, z / 0.74) < 0) z += 0.1;
    bag = { at: from(body, [at, 4, z]), turn: body.turn };
    thing = { at: from(body, [at, 14, z + 0.9]), turn: body.turn };
  }
  if (!sits) {
    // A pocket with something in it holds the cloth out behind it. Between two legs far apart it would hang before the smock in
    // the air, and be painted as a bag.
    const behind = joined(
      on(bag, cone([0, 2.6, -3.9], [0, -3.4, -3.9], 3.6, 3.6)),
      on(thing, cone([0, 2.6, -3.4], [0, -3, -3.4], 2.9, 2.9)),
    );
    const cloth = part.solid;
    /** Before the back of the pocket, or of what looks out of it, there is no more cloth than there was. */
    const back: Solid = (x, y, z) => {
      const [px, py, pz] = seenFrom(bag, [x, y, z]);
      return (py > 6 ? seenFrom(thing, [x, y, z])[2] : pz + goesBack(Math.min(Math.abs(px), 7))) + 0.5;
    };
    part.solid = (x, y, z) => {
      const before = cloth(x, y, z);
      return Math.min(before, Math.max(melted(before, behind(x, y, z), 9), back(x, y, z)));
    };
  }
  const deep = sits ? 5 : 0.4;
  const shape: Solid = (x, y, z) => {
    const round = y < 0 ? 1.9 : 0.4;
    const [kx, ky] = [Math.abs(x) - WIDE_POCKET + round, Math.abs(y) - 6 + round];
    const flat = Math.hypot(Math.max(kx, 0), Math.max(ky, 0)) + Math.min(Math.max(kx, ky), 0) - round;
    return Math.max(flat, Math.abs(sits ? z : z + goesBack(x)) - deep);
  };
  const patch = on(bag, shape);
  return [
    {
      id: 'pocket',
      colour: part.colour,
      solid: sits ? (x, y, z) => Math.max(solid(x, y, z) - 0.7, patch(x, y, z)) : patch,
      frame: bag,
      folds: part.folds,
      ...(sits && { sewnOn: part.id }),
      ...(seam && { drawn: (_x, y) => (Math.abs(y - 4.4) < 0.14 ? seam : undefined) }),
    },
    ...(holds
      ? [
          {
            id: holds.id,
            colour: holds.colour,
            solid: on(
              thing,
              // It ends where the edge of the pocket is.
              shared(block([3.4, 5.6, sits ? 1.1 : 0.4], 0.15), (_x, y) => (sits ? -99 : -3.1 - y)),
            ),
            frame: thing,
            drawn: (_x: number, y: number) => (y > 5.35 ? holds.edge : undefined),
          } satisfies DollPart,
        ]
      : []),
  ];
}
