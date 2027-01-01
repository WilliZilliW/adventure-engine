import { type Bones, type DollPart, pairOf } from './doll';
import {
  behind,
  between,
  block,
  cone,
  cutRound,
  egg,
  type Frame,
  from,
  gem,
  joined,
  melt,
  melted,
  minus,
  on,
  plus,
  prism,
  type Solid,
  seenFrom,
  shared,
  times,
  unit,
  type Vec,
} from './solid';

/**
 * What men wear in a town since about 1850: a coat with lapels over a waistcoat, a shirt with a stiff collar and a tie, and
 * trousers down to the shoes. Every one of them sits on the bones of a position, also while somebody sits on a chair.
 */

export interface SuitLook {
  colour: string;
  /** Lines over the cloth, across and down, so many centimetres apart. */
  checks?: { colour: string; every: number; second?: string };
  /** How far under the hips it ends. A lounge coat about 18, and a frock coat 42. */
  reach?: number;
  /** A tail coat is cut away in front at the waist, and hangs down behind. */
  tails?: true;
  /** Half of the breadth at the chest, at the waist and at the hem. */
  chest?: number;
  waist?: number;
  hem?: number;
  /** How far a round belly reaches out. */
  belly?: number;
  /** How high over the hips the waist is, and the uppermost button that is shut. */
  high?: number;
  shuts?: number;
  buttons?: { colour: string; count?: number };
  /** It hangs open, so wide from the middle to each side. */
  open?: number;
  lapel?: number;
  lapels?: string;
  /** `shaded` is its colour where no light falls: over a large belly that is a good deal of it. */
  waistcoat?: { colour: string; buttons?: string; chain?: string; shaded?: string };
  shirt?: string;
  /** The stiff collar. `neck` is how thick the neck is, 1 for the heads of `doll-grown.ts`. */
  collar?: string;
  neck?: number;
  tie?: { colour: string; bow?: true };
  /** So many flat sides the body has, for a picture that is cut out of paper. Its shoulders are straight then. */
  sides?: number;
  /** Something flat that looks out of the breast pocket, on the left: how wide and how far it looks out. */
  holds?: { id: string; colour: string; size: readonly [w: number, h: number]; edge?: string };
}

/** A coat with everything that is seen under it. Without a `colour` for them there is no waistcoat and no collar. */
export function suit({ build, body, legs, sits }: Bones, look: SuitLook): DollPart[] {
  const { chest = 13.6, waist = 12.6, hem = 15.6, belly = 0, high = 13, lapel = 5, neck: thick = 1 } = look;
  const { shuts = high + 9, open = 0, tails, sides } = look;
  const cutOut = (solid: Solid): Solid => (sides ? cutRound(sides, solid) : solid);
  const reach = sits ? Math.min(look.reach ?? 18, 7) : (look.reach ?? 18);
  const [neck, shoulder] = [build.neck - build.hip, build.shoulder - build.hip];
  const flat = 0.74;
  const sloping = cone([0, neck - 6.6, -1], [build.shoulders - 1.2, shoulder - 0.6, -0.6], 6, 5.4);
  const upper = cutOut(cone([0, shoulder - 10, 0.4], [0, high - 2, 0], chest, waist));
  // Cut out of paper, a coat grows wider in one straight line from the waist to its hem.
  const lower = cutOut(
    sides
      ? cone([0, high - 2, 0], [0, -reach - 1, 0], waist, hem)
      : joined(
          cone([0, high - 2, 0], [0, 1, 0], waist, hem),
          cone([0, 1, 0], [0, -reach - 8, 0], hem, hem + reach * 0.07),
        ),
  );
  const ball = egg([0, high + belly * 0.1, 0], [belly, belly * 1.06, belly * 0.9]);
  const paunch = sides ? cutRound(sides, ball) : ball;
  const round: Solid = (x, y, z) => paunch(x, y, z - belly * 0.2);
  /** A straight line from the neck down to the end of each shoulder. */
  const sloped = behind([4, neck - 3.4, 0], [neck - shoulder + 0.4, build.shoulders - 2, 0]);
  // A thigh that goes ahead or back takes the cloth along, and on a chair the coat lies on it.
  const pushed = joined(
    ...pairOf((i): Solid => {
      const { from: hip, bend } = legs[i];
      return cone(
        seenFrom(body, hip),
        seenFrom(body, between(hip, bend, sits ? 0.45 : Math.min(0.3 + reach / 60, 0.9))),
        sides ? 7.2 : sits ? 9.4 : 8.2,
        sides ? 6.8 : sits ? 8.6 : 8,
      );
    }),
  );
  const trunk: Solid = (x, y, z) => {
    const hangs = melted(
      Math.min(upper(x, y, z / flat), lower(x, y, z / flat)) * flat,
      sloping(Math.abs(x), y, z),
      3.4,
    );
    const plain = melted(hangs, pushed(x, y, z), 2.5);
    const whole = belly ? melted(plain, round(x, y, z), sides ? 2 : 6) : plain;
    return sides ? Math.max(whole, sloped(Math.abs(x), y, z)) : whole;
  };
  const hole = 5.1 * thick + 0.3;
  const throat: Solid = (x, y, z) => hole + 0.6 - Math.hypot(x, y - neck + 0.4, Math.max(1.6 - z, 0));
  /** Half of the opening in front, at a height: a V above the button, and a gap that opens again below it. */
  const gap = (y: number): number => {
    const above = ((y - shuts) / (neck - 3 - shuts)) * (hole + 1);
    const below = (high - 6 - y) * 0.2;
    return Math.max(above, below, open);
  };
  const front: Solid = (x, y, z) => (z > 0 ? Math.max(gap(y), 0) - Math.abs(x) - (gap(y) <= 0 ? 9 : 0) : -6);
  /** How far one is above the edge of a tail coat: level in front, and down behind. */
  const cutAway: Solid = (_x, y, z) => Math.min(high - 5 - y, z + 2.5);
  const ends: Solid = (x, y, z) => {
    const down = sits ? sittingEnd(x, y, z) : -reach - y;
    return tails ? Math.max(down, cutAway(x, y, z)) : down;
  };
  /** On a chair it ends across the thighs, and not under the seat. */
  const sittingEnd: Solid = (_x, y, z) => Math.max(-reach - y, z - 24);
  const cut = (over: number, solid: Solid): Solid =>
    on(body, (x, y, z) => Math.max(trunk(x, y, z) - over, solid(x, y, z)));
  const checked = checksOf(look.checks);
  const { buttons } = look;
  const parts: DollPart[] = [
    {
      id: 'coat',
      colour: look.colour,
      solid: cut(0, (x, y, z) => Math.max(ends(x, y, z), front(x, y, z), throat(x, y, z))),
      folds: 7,
      frame: body,
      drawn: (x, y, z) => {
        if (buttons && z > 0 && !open)
          for (let n = 0; n < (buttons.count ?? 2); n++)
            if (Math.hypot(x - 1.5, y - shuts + 0.9 + n * 7) < 0.85) return buttons.colour;
        // One side lies over the other down to the hem.
        if (z > 0 && !open && y < shuts && gap(y) <= 0 && Math.abs(x + 0.2) < 0.16) return DARK;
        return checked(x, y);
      },
    },
  ];
  // The lapels lie on it from the button up to the neck, and round behind it.
  parts.push({
    id: 'lapels',
    colour: look.lapels ?? look.colour,
    solid: cut(0.9, (x, y, z) => {
      const across = Math.abs(x);
      const v = Math.max(gap(y), 0);
      const up = (y - shuts) / (neck - 8 - shuts);
      const wide = Math.min(1 + up * lapel * 1.5, lapel + 0.6 + Math.max(0, up - 0.72) * 3);
      const notch = up > 0.66 && up < 0.74 ? 1.6 : 0;
      const ahead = Math.max(v - across, across - v - wide + notch, shuts - y);
      const back = Math.max(across - 9.5, neck - 7.5 - y);
      return Math.max((z > 0 ? ahead : back) * 0.8, throat(x, y, z));
    }),
    frame: body,
    drawn: (x, y) => (look.lapels ? undefined : checked(x, y)),
  });
  if (look.waistcoat) {
    const { colour, buttons: small, chain, shaded } = look.waistcoat;
    const top = shuts + 7;
    parts.push({
      id: 'waistcoat',
      colour,
      ...(shaded && { shaded }),
      solid: cut(-0.5, (x, y, z) =>
        Math.max(
          high - 15 + Math.abs(x) * (tails ? 1.2 : 0.5) - y,
          z > 0 ? Math.max(((y - top) / (neck - top)) * hole, 0) - Math.abs(x) - (y < top ? 9 : 0) : 1,
          y - neck + 8,
        ),
      ),
      frame: body,
      drawn: (x, y) => {
        if (small && Math.abs(((top - 1 - y) / 4.6) % 1) < 0.28 && y < top && Math.abs(x) < 0.65)
          return small;
        if (chain && Math.abs(y - high - 2 - 0.05 * x * x) < 0.45 && Math.abs(x) < 9) return chain;
        return undefined;
      },
    });
  }
  const { shirt = '#f6f2e6', collar, tie } = look;
  parts.push({
    id: 'shirt',
    colour: shirt,
    solid: cut(-0.95, (x, y, z) =>
      Math.max((look.waistcoat ? shuts : high - 12) - y, throat(x, y, z) + 1.2, y - neck + 2, -z),
    ),
  });
  if (collar) {
    const ring = joined(cone([0, neck - 6, -1.5], [0, neck + 1.2, -1.9], hole + 0.9, hole + 0.5));
    parts.push({
      id: 'collar',
      colour: collar,
      solid: on(body, (x, y, z) =>
        Math.max(
          ring(x, y, z),
          neck - 6.4 - y,
          y - neck + 0.9 - Math.max(-z, 0) * 0.12,
          // It opens a little under the chin.
          z > 0 ? (y - neck + 4.4) * 0.34 - Math.abs(x) : -9,
        ),
      ),
    });
  }
  if (tie) {
    /** The cloth in front at this height. */
    const before = (y: number, over: number): Vec => {
      let z = 2;
      while (z < 40 && trunk(0, y, z) < over) z += 0.2;
      return [0, y, z];
    };
    const knot = before(neck - 7, -0.4);
    if (tie.bow)
      parts.push({
        id: 'tie',
        colour: tie.colour,
        solid: on(body, (x, y, z) =>
          Math.min(
            cone(
              [1, knot[1] + 1.4, knot[2] + 0.4],
              [5, knot[1] + 1.4, knot[2] - 0.6],
              0.8,
              2,
            )(Math.abs(x), y, z),
            egg([0, knot[1] + 1.4, knot[2] + 0.8], [1.3, 1.4, 1.2])(x, y, z),
          ),
        ),
      });
    else
      parts.push({
        id: 'tie',
        colour: tie.colour,
        solid: on(body, (x, y, z) =>
          Math.min(
            egg([0, knot[1] + 0.8, knot[2] + 0.2], [1.7, 1.9, 1.5])(x, y, z),
            Math.max(
              trunk(x, y, z) - 0.1,
              Math.abs(x) - 1.1 - Math.max(neck - 8 - y, 0) * 0.062,
              y - neck + 7.4,
              // It goes into the waistcoat.
              (look.waistcoat ? shuts + 5 : high - 2) - y,
              -z,
            ),
          ),
        ),
      });
  }
  if (look.holds) {
    const { id, colour, size, edge } = look.holds;
    const [w, h] = size;
    const at: Vec = [build.shoulders * 0.52, shoulder - 15, 0];
    let z = 2;
    while (z < 40 && trunk(at[0], at[1], z) < 0.5) z += 0.2;
    // It leans outwards a little, and looks the way the chest does.
    const turn = frameOn(trunk, [at[0], at[1], z]);
    const place: Frame = { at: from(body, [at[0], at[1], z]), turn: turnedWith(body, turn) };
    parts.push({
      id,
      colour,
      solid: on(place, (x, y, zz) => Math.max(block([w / 2, h, 0.45], 0.2)(x - y * 0.1, y, zz), -y)),
      frame: place,
      drawn: (x, y) => (edge && Math.abs(y - h + 2.4 - Math.abs(x) * 0.5) < 0.2 ? edge : undefined),
    });
    parts.push({
      id: 'pocket',
      colour: look.colour,
      solid: on(place, (x, y, zz) => block([w / 2 + 1, 1, 0.8], 0.3)(x, y + 0.5, zz)),
    });
  }
  return parts;
}
const DARK = '#26222c';

const checksOf =
  (checks: SuitLook['checks']) =>
  (x: number, y: number): string | undefined => {
    if (!checks) return undefined;
    const { colour, every, second } = checks;
    const near = (v: number, at: number, half: number) =>
      Math.abs((((((v - at) / every) % 1) + 1) % 1) - 0.5) < half / every;
    if (near(x, 0, 0.5) || near(y, 0, 0.5)) return colour;
    if (second && (near(x, every / 2, 0.22) || near(y, every / 2, 0.22))) return second;
    return undefined;
  };

/** The directions of a cloth at a point of it: across, up along it, and out of it. */
function frameOn(solid: Solid, [x, y, z]: Vec): Frame['turn'] {
  const e = 1.4;
  const out = unit([
    solid(x + e, y, z) - solid(x - e, y, z),
    solid(x, y + e, z) - solid(x, y - e, z),
    solid(x, y, z + e) - solid(x, y, z - e),
  ]);
  const up = unit(minus([0, 1, 0], times(out, out[1])));
  const left: Vec = [
    up[1] * out[2] - up[2] * out[1],
    up[2] * out[0] - up[0] * out[2],
    up[0] * out[1] - up[1] * out[0],
  ];
  return [left, up, out];
}
const turnedWith = (body: Frame, turn: Frame['turn']): Frame['turn'] =>
  turn.map((way) => minus(from(body, way), body.at)) as unknown as Frame['turn'];

/** Sleeves of a coat, with a little of the cuff of the shirt at the end of each. */
export function coatSleeves(
  { arms, body }: Bones,
  {
    colour,
    cuff,
    wide = 5.4,
    checks,
    ends = 0,
    sides,
    cuffs = wide - 0.9,
  }: {
    colour: string;
    cuff?: string;
    wide?: number;
    checks?: SuitLook['checks'];
    /** So much shorter they are, in centimetres. */
    ends?: number;
    /** So many flat sides they have. */
    sides?: number;
    /** How wide they are at the hand. */
    cuffs?: number;
  },
): DollPart[] {
  const checked = checksOf(checks);
  return pairOf((i, _, name): DollPart[] => {
    const { from: shoulder, bend, end } = arms[i];
    const fore = unit(minus(end, bend));
    const stop = plus(end, fore, 0.6 - ends);
    const begins = plus(shoulder, unit(minus(bend, shoulder)), 1.2);
    const elbow = sides ? (wide + cuffs) / 2 : wide - 0.2;
    const limb = (a: Vec, b: Vec, one: number, two: number): Solid =>
      sides ? prism(a, b, one, two, sides, body.turn[2]) : cone(a, b, one, two);
    const sleeve = melt(
      sides ? 0.3 : 1,
      limb(begins, bend, wide - 0.2, elbow),
      limb(bend, plus(end, fore, 4), elbow, cuffs),
    );
    const upper = unit(minus(shoulder, bend));
    const frame: Frame = { at: bend, turn: [[1, 0, 0], upper, [0, 0, 1]] };
    return [
      {
        id: `${name}-sleeve`,
        colour,
        solid: shared(sleeve, behind(stop, fore)),
        folds: 3,
        frame,
        ...(checks && { drawn: (x: number, y: number) => checked(x, y) }),
      },
      ...(cuff
        ? [
            {
              id: `${name}-cuff`,
              colour: cuff,
              solid: shared(
                cone(bend, plus(end, fore, 6), cuffs, cuffs - 0.6),
                behind(plus(stop, fore, 1.9), fore),
                behind(plus(stop, fore, -3), times(fore, -1)),
              ),
            },
          ]
        : []),
    ];
  }).flat();
}

/** Trousers down to the shoes, which look out under them. */
export function trousers(
  { build: { ankle: sole }, body, legs }: Bones,
  {
    colour,
    wide = 1,
    crease,
    waist = 9.8,
    high = 11,
    sides,
    ends = 6.1,
  }: {
    colour: string;
    wide?: number;
    crease?: string;
    /** Half of their breadth at the waist, and how high over the hips that is. */
    waist?: number;
    high?: number;
    /** So many flat sides they have. */
    sides?: number;
    /** How wide they are over the shoes. */
    ends?: number;
  },
): DollPart[] {
  const seat = on(
    body,
    melt(3, egg([0, -1, -0.6], [(sides ? 10.6 : 12.4) * wide, 9, sides ? 7.6 : 9]), (x, y, z) =>
      Math.max(cone([0, 0, 0], [0, high + 4, 0], waist, waist)(x, y, z / 0.72) * 0.72, y - high),
    ),
  );
  const middle = sides ? (6.8 + ends) / 2 : 6.9;
  return pairOf((i, side, leg): DollPart => {
    const { from: hip, bend: knee, end: ankle, foot } = legs[i];
    const limb = (a: Vec, b: Vec, one: number, two: number): Solid =>
      sides ? prism(a, b, one, two, sides, foot.turn[2]) : cone(a, b, one, two);
    const [thigh, down] = [unit(minus(knee, hip)), unit(minus(ankle, knee))];
    const low = plus(ankle, down, sole * 0.34);
    const half: Solid = (x) => -side * (x - body.at[0]) - 0.2;
    return {
      id: `${leg}-leg`,
      leg,
      colour,
      solid: shared(
        joined(
          limb(plus(hip, thigh, 1), knee, (sides ? 6.8 : 8.3) * wide, middle * wide),
          limb(knee, plus(low, foot.turn[2], 0.8), middle * wide, ends * wide),
          shared(seat, half),
        ),
        behind(low, down),
      ),
      folds: 5,
      ...(crease && {
        frame: { at: knee, turn: [[1, 0, 0], times(down, -1), [0, 0, 1]] } as Frame,
        drawn: (x: number, _y: number, z: number) => (Math.abs(x) < 0.14 && z > 2 ? crease : undefined),
      }),
    };
  }) as unknown as DollPart[];
}

/** Low shoes of leather. `tips` are toes of another colour. */
export function lowShoes(
  { build: { ankle: sole }, legs }: Bones,
  {
    colour,
    soles = '#241c18',
    size = 1,
    tips,
    pointed,
  }: {
    colour: string;
    soles?: string;
    size?: number;
    tips?: string;
    /** Flat sides, and a long toe that ends in a point. So many centimetres longer. */
    pointed?: number;
  },
): DollPart[] {
  return pairOf((i, _, leg): DollPart => {
    const { foot, end } = legs[i];
    const long = pointed ?? 0;
    const shape =
      pointed !== undefined
        ? melt(
            0.4,
            gem([0, -4.6, -2.4], [3.8, 4, 4.6]),
            prism([0, -4.1, -1], [0, -6.6, 13 + long], 4.5, 2, 6, [0, 1, 0]),
            prism([0, 1, -0.6], [0, -3, -0.6], 2.4, 3, 6),
          )
        : melt(
            2.2,
            egg([0, -3.4, -2.8], [4, 4.6, 5]),
            cone([0, -4.3, 1], [0, -5.4, 13.4], 4.3, 3.5),
            cone([0, 2, -1.4], [0, -2, -1.4], 3.6, 4),
          );
    return {
      id: `${leg}-shoe`,
      leg,
      colour,
      solid: on({ at: end, turn: foot.turn }, (x, y, z) =>
        Math.max(shape(x / size, y / size, z / size) * size, -(y + sole)),
      ),
      frame: foot,
      drawn: (_x, y, z) => (y < 1.5 - sole ? soles : tips && z > 9.5 ? tips : undefined),
    };
  }) as unknown as DollPart[];
}
