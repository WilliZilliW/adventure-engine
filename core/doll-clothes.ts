import { type Bones, type DollPart, lying, pairOf } from './doll';
import {
  behind,
  between,
  block,
  cone,
  cross,
  cutRound,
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
  sided,
  times,
  unit,
  type Vec,
} from './solid';

/**
 * Clothes for grown-ups and for girls: a dress with an apron, a shirt with a waistcoat or an apron, breeches in boots. Every one
 * of them sits on the bones of a position, whatever somebody does. What a child of 140 centimetres wears is in `doll-wear.ts`.
 */

export interface GownLook {
  colour: string;
  /** Half of the breadth at the waist, and of the skirt at its hem. */
  waist?: number;
  hem?: number;
  /** How high over the ground the hem is, and how high over the hips the waist. */
  off?: number;
  high?: number;
  chest?: number;
  /** How full the bosom is: 1 for a grown-up woman, 0 for a child. */
  bust?: number;
  /** So many flat sides it has, for a picture that is cut out of paper: shoulders and skirt are straight then. */
  sides?: number;
  /** Narrow shoulders and a thin neck. */
  childlike?: true;
  /** The colour of a blouse, if that is not the one of the skirt, and of a belt between them. */
  bodice?: string;
  belt?: string;
  collar?: string;
  /** The collar stands round the neck up to the chin, as about 1910, instead of lying on the shoulders. */
  stands?: true;
  apron?: {
    colour: string;
    band: string;
    half?: number;
    ends?: number;
    bib?: number;
    tied?: true;
    patch?: { colour: string; seam?: string; at: readonly [across: number, up: number]; size?: number };
  };
}

/**
 * A long dress with a bodice, a skirt down to the feet and, if it is told, a collar and an apron with a bib. Whoever sits on the
 * ground has no apron: it is made to hang, and would stand in the air.
 */
export function gown({ build, body, legs, sits }: Bones, look: GownLook): DollPart[] {
  // Round somebody on the ground the skirt lies wide, and down to it.
  const low = sits && body.at[1] < build.tall * 0.12;
  const {
    waist = 11.4,
    hem = low ? 34 : 25,
    off = low ? 0.6 : 6,
    high = 13,
    chest = 12.6,
    bust: full = 1,
    childlike,
  } = look;
  const by = childlike ? 0.8 : 1;
  const [neck, shoulder] = [build.neck - build.hip, build.shoulder - build.hip];
  const flat = 0.74;
  const sloping = cone(
    [0, neck - 6.2 * by, -0.8],
    [build.shoulders - 1.4 * by, shoulder - by, -0.5],
    5 * by,
    4.4 * by,
  );
  const round = cone([0, shoulder - 11 * by, 0.6], [0, high, 0], chest, waist);
  const upper = look.sides ? cutRound(look.sides, round) : round;
  /** A straight line from the neck down to the end of each shoulder. */
  const sloped = behind([4 * by, neck - 3.4, 0], [neck - shoulder + 0.4, build.shoulders - 2, 0]);
  const nape = cone([0, neck - 3.4 * by, -1.4], [0, neck - 14 * by, -0.4], 4.5 * by, 9.4 * by);
  const bust = mirrored(egg([5.2, shoulder - 14.5, 5], [6.2, 6.4, 5.6]));
  const trunk: Solid = (x, y, z) => {
    const plain = melted(
      Math.min(upper(x, y, z / flat) * flat, nape(x, y, z / 0.9) * 0.9),
      sloping(Math.abs(x), y, z),
      3,
    );
    const whole = full ? melted(plain, bust(x, y, z), 4) : plain;
    return look.sides ? Math.max(whole, sloped(Math.abs(x), y, z)) : whole;
  };
  // The skirt hangs from the waist to a hem that is level, over the middle of the feet and a little towards the hips.
  const top = from(body, [0, high, 0]);
  const feet = between(legs[0].end, legs[1].end, 0.5);
  const under = between([body.at[0], 0, body.at[2]], [feet[0], 0, feet[2]], 0.5);
  const long = top[1] - off;
  const deep = 0.86;
  const far = look.sides ? sided(look.sides) : Math.hypot;
  const skirt: Solid = (x, y, z) => {
    const h = Math.min(Math.max((top[1] - y) / long, -0.1), 1.1);
    const cx = top[0] + (under[0] - top[0]) * h;
    const cz = top[2] + (under[2] - top[2]) * h;
    const h0 = Math.max(h, 0);
    // Round over the hips first, and then straight down.
    const hips = look.sides ? 0 : childlike ? 0.14 : 0.3;
    const wide =
      waist +
      (hem - waist) * (hips * Math.min(h0 / 0.16, 1) * (2 - Math.min(h0 / 0.16, 1)) + (1 - hips) * h0);
    const d = flat + (deep - flat) * Math.min(h0 * 3, 1);
    return Math.max((far(x - cx, (z - cz) / d) - wide) * d * 0.95, y - top[1] - 1, off - 6 - y);
  };
  const upperPart = on(body, (x, y, z) => Math.max(trunk(x, y, z), high - 1.5 - y));
  // A knee that goes ahead pushes the cloth before it, and the heel behind lifts it: no leg ever comes through a skirt.
  const pushed = pairOf((i): Solid => {
    const { from: hip, bend: knee, end: ankle } = legs[i];
    const shin = between(knee, ankle, Math.min(Math.max((knee[1] - off + 4) / (knee[1] - ankle[1]), 0), 1));
    return joined(
      cone(hip, knee, (look.sides ? 4.4 : 7) * by, 6.6 * by),
      cone(knee, plus(shin, unit(minus(shin, knee)), 5), 6.6 * by, 6.2 * by),
    );
  });
  const swings = legs.some(({ bend, end }) => Math.abs(end[2] - body.at[2]) > 4 || bend[2] - body.at[2] > 6);
  const hangs = swings ? melt(3.5, melt(1.6, upperPart, skirt), ...pushed) : melt(1.6, upperPart, skirt);
  const dress: Solid = (x, y, z) => Math.max(hangs(x, y, z), off - y);
  const open = on(body, (x, y, z) => 4.5 * by - Math.hypot(x, y - neck + 0.6, Math.max(2 - z, 0)));
  const whole: Solid = (x, y, z) => Math.max(dress(x, y, z), open(x, y, z) + (look.collar ? 1.3 : 0));
  const middle: Solid = on(body, (_x, y) => high - y);
  const parts: DollPart[] = look.bodice
    ? [
        {
          id: 'dress',
          colour: look.colour,
          solid: (x, y, z) => Math.max(whole(x, y, z), -middle(x, y, z)),
          folds: 99,
        },
        {
          id: 'bodice',
          colour: look.bodice,
          solid: (x, y, z) => Math.max(whole(x, y, z), middle(x, y, z)),
          folds: 99,
        },
      ]
    : [{ id: 'dress', colour: look.colour, solid: whole, folds: 99 }];
  if (look.belt)
    parts.push({
      id: 'belt',
      colour: look.belt,
      solid: (x, y, z) => Math.max(dress(x, y, z) - 0.7, Math.abs(middle(x, y, z)) - 1.5),
    });
  if (look.collar && look.stands)
    parts.push({
      id: 'collar',
      colour: look.collar,
      solid: on(
        body,
        shared(
          cone([0, neck - 9, -1], [0, neck + 2, -1.8], 6.4 * by, 5 * by),
          (_x, y) => neck - 7 - y,
          (_x, y, z) => y - neck - 0.4 + Math.max(z, 0) * 0.12,
        ),
      ),
    });
  else if (look.collar) {
    const lies = on(body, (x, y, z) => {
      const [across, up] = [Math.abs(x) / by, (y - neck) / by];
      const front = Math.max(
        (Math.hypot((across - 4.6) / 5.4, (up + 6.4) / 4.4) - 1) * 4.4,
        0.15 + Math.max(-6 - up, 0) * 0.4 - across,
      );
      const back = Math.max(Math.hypot(across, (up + 1) * 1.1) - 10.4, -10 - up);
      return z > 0 ? front : back;
    });
    parts.push({
      id: 'collar',
      colour: look.collar,
      solid: (x, y, z) => Math.max(dress(x, y, z) - 0.8, lies(x, y, z) * 0.7, open(x, y, z)),
    });
  }
  if (look.apron && !low) {
    const { half = 9, ends = 0.86, bib = 15, patch } = look.apron;
    /** So far down the skirt a point is, and so far to its left from the middle. */
    const panel: Solid = (x, y, z) => {
      const h = (top[1] - y) / long;
      const cx = top[0] + (under[0] - top[0]) * h;
      const cz = top[2] + (under[2] - top[2]) * h;
      const wide = half + (hem * 0.66 - half) * Math.min(Math.max(h, 0) ** 0.7, 1.2);
      return Math.max(Math.abs(x - cx) - wide, (h - ends) * long, (cz - z) * 0.8, y - top[1] - 1);
    };
    const chestPart = on(body, (x, y, z) =>
      Math.max(Math.abs(x) - half * 0.82 - 0.03 * y, y - (shoulder - bib + 4), -z, high - 2 - y),
    );
    parts.push({
      id: 'apron',
      colour: look.apron.colour,
      solid: (x, y, z) => Math.max(dress(x, y, z) - 0.8, Math.min(panel(x, y, z), chestPart(x, y, z))),
      folds: 99,
    });
    parts.push({
      id: 'band',
      colour: look.apron.band,
      solid: (x, y, z) =>
        Math.max(dress(x, y, z) - 1.15, on(body, (_x, py) => Math.abs(py - high) - 1.7)(x, y, z)),
    });
    if (look.apron.tied) parts.push(...tiedBehind(dress, from(body, [0, high, 0]), body, look.apron.band));
    if (patch) {
      const [across, up] = patch.at;
      let place: Vec = [top[0] + across, up, top[2]];
      while (dress(...place) < 0.9) place = plus(place, [0, 0, 1], 0.2);
      const turn = lying([place[0], up + 1, place[2]], [place[0], up, place[2]], [across * 0.045, 0.12, 1]);
      const frame: Frame = { at: place, turn };
      const size = patch.size ?? 4.6;
      const seam = patch.seam;
      parts.push({
        id: 'patch',
        colour: patch.colour,
        solid: on(frame, block([size, size, 1.3], 0.3)),
        frame,
        ...(seam && {
          drawn: (x, y) =>
            Math.abs(Math.max(Math.abs(x), Math.abs(y)) - size + 1) < 0.14 ? seam : undefined,
        }),
      });
    }
  }
  return parts;
}

export interface ShirtLook {
  colour: string;
  /** How far under the hips it ends. */
  reach?: number;
  /** Half of the breadth at the chest, at the belt and at the hem. */
  chest?: number;
  waist?: number;
  hem?: number;
  /** How far a round belly reaches out. */
  belly?: number;
  collar?: string;
  skin?: string;
  belt?: string;
  buckle?: string;
  /** How high over the hips the belt is. */
  high?: number;
  waistcoat?: { colour: string; reach?: number; edge?: string };
  apron?: { colour: string; band: string; half?: number; top?: number; tied?: number };
}

/** A shirt that hangs down over the hips, with what is worn over it: a waistcoat without sleeves, a belt, an apron. */
export function shirt({ build, body, legs }: Bones, look: ShirtLook): DollPart[] {
  const { reach = 15, chest = 12.6, waist = 12, hem = 16.8, belly = 0, high = 11 } = look;
  const [neck, shoulder] = [build.neck - build.hip, build.shoulder - build.hip];
  const flat = 0.74;
  const sloping = cone([0, neck - 6.4, -1], [build.shoulders - 1.6, shoulder - 0.8, -0.6], 5.8, 5);
  const upper = cone([0, shoulder - 10, 0.6], [0, high - 3, 0], chest, waist);
  // Wide enough for the hips, and straight down from there.
  const lower = joined(
    cone([0, high - 3, 0], [0, 1, 0], waist, hem),
    cone([0, 1, 0], [0, -reach - 6, 0], hem, hem + 1),
  );
  const round = egg([0, high + belly * 0.16, belly * 0.18], [belly, belly * 1.04, belly * 0.92]);
  // A thigh that goes ahead or back takes the cloth along: no leg ever comes through it.
  const thighs = pairOf((i): Solid => {
    const [hip, half] = [legs[i].from, between(legs[i].from, legs[i].bend, 0.7)];
    return cone(seenFrom(body, hip), seenFrom(body, half), 9, 8.6);
  });
  const pushed = joined(...thighs);
  const trunk: Solid = (x, y, z) => {
    const hangs = melted(
      Math.min(upper(x, y, z / flat), lower(x, y, z / flat)) * flat,
      sloping(Math.abs(x), y, z),
      3,
    );
    const plain = melted(hangs, pushed(x, y, z), 2.5);
    return belly ? melted(plain, round(x, y, z), 6) : plain;
  };
  const cut = (over: number, solid: Solid): Solid =>
    on(body, (x, y, z) => Math.max(trunk(x, y, z) - over, solid(x, y, z)));
  const open: Solid = (x, y, z) => 5.6 - Math.hypot(x, y - neck + 1, Math.max(2 - z, 0));
  const parts: DollPart[] = [
    {
      id: 'shirt',
      colour: look.colour,
      solid: cut(0, (x, y, z) => Math.max(-reach - y, open(x, y, z) + (look.collar ? 1.3 : 0))),
      folds: 99,
    },
  ];
  if (look.collar)
    parts.push({
      id: 'collar',
      colour: look.collar,
      solid: cut(look.waistcoat ? 2.1 : 1.5, (x, y, z) => {
        const [across, up] = [Math.abs(x), y - neck];
        const lapel = Math.min(
          (Math.hypot((across - 5) / 5.2, (up + 6.4) / 4) - 1) * 4,
          Math.max(-6.4 - up, across - 9.4),
        );
        const front = Math.max(lapel, 0.12 + Math.max(-6 - up, 0) * 0.45 - across);
        const back = Math.max(Math.hypot(across, (up + 1) * 1.1) - 9.6, -8.6 - up);
        return Math.max((z > 0 ? front : back) * 0.7, open(x, y, z));
      }),
    });
  if (look.waistcoat) {
    const { colour, reach: down = 8, edge } = look.waistcoat;
    // Open in front, a hand's breadth above and wider at the hem.
    const front: Solid = (x, y, z) =>
      z > 0 ? 2.6 + Math.max(high - y, 0) * 0.12 + Math.max(y - shoulder + 12, 0) * 0.32 - Math.abs(x) : -4;
    parts.push({
      id: 'waistcoat',
      colour,
      solid: cut(1.3, (x, y, z) =>
        Math.max(-down - y, front(x, y, z), Math.abs(x) - build.shoulders + 0.6, open(x, y, z) + 2.2),
      ),
      folds: 99,
      frame: body,
      ...(edge && {
        drawn: (x, y, z) => (z > 0 && Math.abs(front(x, y, z) + 1.6) < 0.14 ? edge : undefined),
      }),
    });
  }
  const thick = look.waistcoat ? 1.7 : 1.2;
  /** The place on the cloth in front of a point of the body, and so far out of it. */
  const before = (x: number, y: number, more: number): Vec => {
    for (let z = 2; z < 50; z += 0.2) if (trunk(x, y, z) > more) return [x, y, z];
    return [x, y, 14];
  };
  const hung = (x: number, y: number, more: number): Frame => {
    const [a, b, c, d, e] = [
      before(x, y, more),
      before(x + 1.5, y, more),
      before(x - 1.5, y, more),
      before(x, y + 1.5, more),
      before(x, y - 1.5, more),
    ];
    const [left, up] = [unit(minus(b, c)), unit(minus(d, e))];
    const outwards = unit(cross(left, up));
    const turn = [left, cross(outwards, left), outwards] as const;
    return {
      at: from(body, a),
      turn: turn.map((way) => minus(from(body, way as Vec), body.at)) as unknown as Frame['turn'],
    };
  };
  if (look.belt) {
    const belt = look.belt;
    parts.push({ id: 'belt', colour: belt, solid: cut(thick, (_x, y) => Math.abs(y - high) - 2.1) });
    if (look.buckle) {
      const buckle = hung(0, high, thick);
      parts.push({
        id: 'buckle',
        colour: look.buckle,
        solid: on(buckle, block([2.8, 2.9, 0.7], 0.3)),
        frame: buckle,
        drawn: (x, y) => (Math.abs(x) < 1.4 && Math.abs(y) < 1.5 ? belt : undefined),
      });
    }
  }
  if (look.apron) {
    const { colour, band, half = 12, top = 27, tied = 3 } = look.apron;
    parts.push({
      id: 'apron',
      colour,
      folds: 99,
      solid: cut(0.9, (x, y, z) =>
        Math.max(Math.abs(x) - half - Math.max(top - y, 0) * 0.16, y - top, -reach + 0.4 - y, 1 - z),
      ),
    });
    parts.push({ id: 'band', colour: band, solid: cut(1.2, (_x, y) => Math.abs(y - tied) - 1.1) });
    parts.push(...tiedBehind(on(body, trunk), from(body, [0, tied, 0]), body, band));
  }
  return parts;
}

/** Breeches down into high boots. */
export function breeches(
  { build: { ankle: sole }, legs }: Bones,
  look: { breeches: string; boots: string; soles: string; wide?: number },
): DollPart[] {
  const { wide = 1 } = look;
  return pairOf((i, _, leg): DollPart[] => {
    const { from: hip, bend: knee, end: ankle, foot } = legs[i];
    const [thigh, down] = [unit(minus(knee, hip)), unit(minus(ankle, knee))];
    const back = times(foot.turn[2], -1);
    const axis = plus(ankle, back, 0.8);
    const shaft = cone(axis, plus(axis, down, -19), 4.9, 6.6 * Math.max(wide, 1));
    const shoe = melt(
      2.6,
      shared(shaft, behind(plus(ankle, down, -15), times(down, -1))),
      on(foot, cone([0, -4.2, -1.6], [0, -5.2, 12.4], 5, 4.5)),
    );
    return [
      {
        id: `${leg}-breeches`,
        leg,
        colour: look.breeches,
        solid: shared(
          joined(
            cone(plus(hip, thigh, 2), knee, 8.2 * wide, 6.4 * wide),
            cone(knee, plus(axis, down, -10), 6.4 * wide, 5.2),
          ),
          behind(plus(ankle, down, -14.2), down),
        ),
      },
      {
        id: `${leg}-boot`,
        leg,
        colour: look.boots,
        solid: shared(
          shoe,
          on(foot, (_x, y) => -(y + sole)),
        ),
        frame: foot,
        drawn: (_x, y) => (y < 1.7 - sole ? look.soles : undefined),
      },
    ];
  }).flat();
}

/** Sleeves that are rolled up over the elbows, and bare arms. */
export function rolledSleeves(
  { arms }: Bones,
  { colour, skin, wide = 5.6 }: { colour: string; skin: string; wide?: number },
): DollPart[] {
  return pairOf((i, _, name): DollPart[] => {
    const { from: shoulder, bend, end } = arms[i];
    const one = unit(minus(bend, shoulder));
    const stop = between(shoulder, bend, 0.78);
    return [
      {
        id: `${name}-arm`,
        one: `${name}-skin`,
        colour: skin,
        solid: joined(
          cone(between(shoulder, bend, 0.5), bend, 4.4, 4.2),
          cone(bend, between(bend, end, 0.35), 4.2, 4.3),
          cone(between(bend, end, 0.35), plus(end, unit(minus(end, bend)), 2), 4.3, 2.7),
        ),
      },
      {
        id: `${name}-sleeve`,
        colour,
        solid: joined(
          shared(cone(shoulder, bend, wide, wide - 0.2), behind(stop, one)),
          shared(
            cone(shoulder, bend, wide + 0.7, wide + 0.5),
            behind(stop, one),
            behind(plus(stop, one, -3.4), times(one, -1)),
          ),
        ),
      },
    ];
  }).flat();
}

/** Plain leather shoes, of which only the toes look out under a long skirt. */
export function shoes(
  { build: { ankle: sole }, legs }: Bones,
  {
    colour,
    stockings,
    soles,
    size = 1,
  }: { colour: string; stockings: string; soles?: string; size?: number },
): DollPart[] {
  return pairOf((i, _, leg): DollPart[] => {
    const { bend: knee, end: ankle, foot } = legs[i];
    const shape = melt(2.4, egg([0, -2.6, -2.6], [4.2, 5, 5]), cone([0, -4, 0], [0, -4.9, 10.4], 4.2, 3.7));
    const shoe = on(
      foot,
      shared(scaled(size, shape), (_x, y) => -(y + sole)),
    );
    return [
      { id: `${leg}-stocking`, leg, colour: stockings, solid: cone(knee, ankle, 5 * size, 3.2 * size) },
      {
        id: `${leg}-shoe`,
        leg,
        colour,
        solid: shoe,
        frame: foot,
        drawn: (_x, y) => (soles && y < 1.3 * size - sole ? soles : undefined),
      },
    ];
  }).flat();
}

/** Two loops, a knot and two ends: `out` to its sides, and `off` away from what it is tied on. */
export function bow(
  id: string,
  at: Vec,
  out: Vec,
  off: Vec,
  colour: string,
  { size = 1, ends = 0 }: { size?: number; ends?: number } = {},
): DollPart[] {
  const loop = (side: -1 | 1): Solid =>
    cone(
      plus(at, out, side * 0.8 * size),
      plus(plus(at, out, side * 3.6 * size), [0, -0.5 * size, 0]),
      0.6 * size,
      1.9 * size,
    );
  const end = (side: -1 | 1): Solid =>
    cone(at, plus(plus(at, out, side * 2.4 * size), [0, -ends, 0]), 0.6 * size, 1.1 * size);
  return [
    {
      id: `${id}-loops`,
      colour,
      solid: ends ? joined(loop(-1), loop(1), end(-1), end(1)) : joined(loop(-1), loop(1)),
    },
    { id: `${id}-knot`, colour, solid: egg(plus(at, off, 0.8 * size), [1.2 * size, 1.4 * size, 1.2 * size]) },
  ];
}

/** The bow of an apron on the back of whoever wears it. */
export function tiedBehind(cloth: Solid, middle: Vec, body: Frame, colour: string): DollPart[] {
  let at = middle;
  while (cloth(...at) < 1.2) at = plus(at, body.turn[2], -0.2);
  return bow('tie', at, body.turn[0], times(body.turn[2], -1), colour, { size: 1.5, ends: 15 });
}
