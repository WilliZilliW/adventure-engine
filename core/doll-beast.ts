import { bent, type Doll, type DollPart, type Pair, pairOf, SIDES } from './doll';
import {
  behind,
  between,
  bowed,
  cone,
  cross,
  egg,
  type Frame,
  from,
  joined,
  long,
  melt,
  melted,
  minus,
  mirrored,
  on,
  plus,
  type Solid,
  seenFrom,
  shared,
  times,
  UPRIGHT,
  unit,
  type Vec,
} from './solid';

/**
 * Animals as dolls, so that they have a body like the people beside them: a horse that carries a saddle, and a hen. Told in
 * centimetres: x to its own left, y up, z to where it looks, and the ground at 0. For any other animal `beastly` takes the
 * parts that a game has made for it.
 */

/** Seen from the ground, as everything is told. */
export const WHOLE: Frame = { at: [0, 0, 0], turn: UPRIGHT };

/** An animal needs no bones of a person. Whatever looks at a doll asks only for its body. */
export const beastly = (parts: DollPart[], body: Frame = WHOLE): Doll => ({
  bones: { body } as Doll['bones'],
  parts,
});

/** Where a foot is at some moment of a step: `part` 0 to 1, of which it stands on the ground for the first part. */
export function treads(
  part: number,
  stride: number,
  high: number,
  stays = 0.62,
): { ahead: number; up: number; rolls: number } {
  const p = ((part % 1) + 1) % 1;
  if (p < stays) return { ahead: stride * (0.5 - p / stays), up: 0, rolls: p / stays };
  const q = (p - stays) / (1 - stays);
  return { ahead: stride * (-0.5 + q * q * (3 - 2 * q)), up: high * Math.sin(Math.PI * q), rolls: 1 - q };
}

export interface HorseLook {
  coat: string;
  mane: string;
  nose: string;
  hoof: string;
  hair: string;
  eyes: string;
  blanket?: string;
  stripe?: string;
  leather?: string;
  brass?: string;
  ink?: string;
  spots?: string;
}

export interface HorseStance {
  /** For each hoof how far ahead of where it stands, how high, and how far it is rolled over: right and left in front, right and left behind. */
  hooves?: readonly [Hoof, Hoof, Hoof, Hoof];
  /** How much lower the whole body is, and how far the front of it goes up, in degrees. */
  low?: number;
  rises?: number;
  /** Where the top of the neck is, and how far the head hangs down. */
  poll?: Vec;
  hangs?: number;
  /** How far the tail flies behind it. */
  flies?: number;
}

export type Hoof = readonly [ahead: number, up: number, rolls: number, tucked?: number];

const STANDS: NonNullable<HorseStance['hooves']> = [
  [0, 0, 0.3],
  [0, 0, 0.3],
  [0, 0, 0.3],
  [0, 0, 0.3],
];

/** One of four moments of a calm walk. The feet come one after the other: behind and then in front on one side, and then on the other. */
export function horseWalks(step: number): HorseStance {
  // A little past the quarter, so that a lifted foot is not hidden behind the leg beside it.
  const at = (offset: number): Hoof => {
    const { ahead, up, rolls } = treads(step / 4 + offset + 0.055, 52, 9);
    return [ahead, up, rolls];
  };
  return {
    hooves: [at(0.25), at(0.75), at(0.5), at(0)],
    low: 1.5,
    poll: [0, 180 + (step % 2 ? 1.5 : -1.5), 96],
  };
}

/**
 * A canter in four moments: the one leg behind pushes off, then a leg behind and the one in front across from it carry together,
 * then the leading leg in front carries alone, and then all four are in the air under it. The left foreleg leads.
 */
export const HORSE_RUNS: HorseStance[] = [
  {
    hooves: [
      [14, 34, 0.4, 0.8],
      [32, 42, 0.4, 0.8],
      [22, 0, 0.2],
      [44, 9, 0],
    ],
    rises: 9,
    low: 2,
    poll: [0, 186, 92],
    hangs: 44,
    flies: 0.7,
  },
  {
    hooves: [
      [24, 0, 0],
      [58, 20, 0.3],
      [-14, 0, 0.9],
      [16, 0, 0.2],
    ],
    rises: 3,
    low: 1,
    poll: [0, 178, 100],
    hangs: 42,
    flies: 0.8,
  },
  {
    hooves: [
      [-26, 8, 1, 0.5],
      [6, 0, 0.3],
      [-48, 24, 1, 0.7],
      [-28, 12, 1, 0.4],
    ],
    rises: -5,
    low: 1,
    poll: [0, 169, 104],
    hangs: 46,
    flies: 1,
  },
  {
    hooves: [
      [-8, 32, 0.8, 1],
      [14, 24, 0.7, 0.7],
      [24, 15, 0.5, 0.4],
      [-20, 25, 1, 0.8],
    ],
    rises: 1,
    low: -7,
    poll: [0, 183, 98],
    hangs: 46,
    flies: 0.8,
  },
];

export interface Horse {
  parts: DollPart[];
  body: Frame;
  trunk: Solid;
  head: Frame;
  ring: Pair<Vec> /** Where loose reins lie before the saddle. */;
  pommel: Vec;
  beside: (at: Vec, side: -1 | 1, far: number) => Vec;
}

export function horse(look: HorseLook, stance: HorseStance = {}): Horse {
  const {
    coat,
    mane,
    nose,
    hoof,
    hair,
    eyes,
    leather = '#7a5233',
    brass = '#c79a3e',
    ink = '#4a3a30',
  } = look;
  const { hooves = STANDS, low = 0, rises = 0, poll = [0, 183, 94], hangs = 50, flies = 0 } = stance;
  const body: Frame = { at: [0, 108 - low, 0], turn: bowed(-rises) };
  const b = (x: number, y: number, z: number): Vec => from(body, [x, y - 108, z]);
  const legs = [
    ...pairOf((i, side) => {
      const [ahead, up, rolls, tucked = 0] = hooves[i];
      const ground: Vec = [side * 12, up, 38 + ahead];
      const elbow = plus(b(side * 13, 96, 34), [0, 0, 1], ahead * 0.34);
      const fetlock = plus(ground, [0, 15 + 3 * rolls - tucked * 3, -7 + 7 * rolls + tucked * 9]);
      const far = long(minus(fetlock, elbow));
      // A leg that stands is straight.
      const k = up > 0.5 ? 1 : (far / 81) * 1.0015;
      const [knee, end] = bent(elbow, fetlock, 44 * k, 37 * k, [0, 0, 1]);
      return {
        top: b(side * 12, 114, 42),
        elbow,
        knee,
        fetlock: end,
        foot: plus(end, minus(ground, fetlock)),
        rolls,
        tucked,
        up,
      };
    }),
    ...pairOf((i, side) => {
      const [ahead, up, rolls, tucked = 0] = hooves[i + 2] as Hoof;
      // Who stands still has the cannon upright, and the hock is what is farthest behind.
      const square = ahead === 0 && up === 0;
      const ground: Vec = [side * 12, up, (square ? -58 : -64) + ahead];
      const stifle = plus(b(side * 14, 93, -36), [0, 0, 1], ahead * 0.3 + up * 0.5);
      const fetlock = plus(ground, [0, 15 + 4 * rolls - tucked * 3, -7 + 8 * rolls + tucked * 8]);
      // Lifted a little for a calm step, the leg swings from the hip, and the hock does not go up to the belly.
      const [hock, end] = bent(stifle, fetlock, square ? 50 : 44, square ? 37 : 38, [0, -0.2, -1]);
      return {
        top: b(side * 11, 120, -50),
        elbow: stifle,
        knee: hock,
        fetlock: end,
        foot: plus(end, minus(ground, fetlock)),
        rolls,
        tucked,
        up,
      };
    }),
  ];
  // ——— the trunk, with the muscles of the legs in it
  const barrel = on(
    body,
    melt(
      9,
      egg([0, 2, 2], [26, 28, 52]),
      egg([0, 4, 40], [22, 28, 26]),
      egg([0, 9, -46], [25, 27, 32]),
      cone([0, 26, 36], [0, 26, 4], 11, 8),
    ),
  );
  const meat = legs.map(({ top, elbow }, i) => (i < 2 ? cone(top, elbow, 15, 10) : cone(top, elbow, 21, 13)));
  const top = poll;
  // A neck that goes down begins lower at the chest.
  const start = b(0, 122 - 14 * Math.max(0, -unit(minus(top, b(0, 122, 48)))[1]), 48);
  const way = unit(minus(top, start));
  const over = unit(cross(way, [1, 0, 0])).map((n) => n) as unknown as Vec; // to the crest
  const crestwards: Vec = over[1] - over[2] > 0 ? over : times(over, -1);
  const flat = 0.58;
  const narrow =
    (solid: Solid): Solid =>
    (x, y, z) =>
      solid(x / flat, y, z) * 0.72;
  const neck = narrow(
    melt(
      6,
      cone(plus(start, way, -10), plus(top, way, -4), 25, 12.5),
      cone(start, between(start, top, 0.45), 27, 19),
    ),
  );
  const trunk: Solid = (x, y, z) => {
    let far = barrel(x, y, z);
    for (const one of meat) far = melted(far, one(x, y, z), 7);
    // Under the belly the legs are parts of their own.
    return melted(Math.max(far, -26.4 - seenFrom(body, [x, y, z])[1]), neck(x, y, z), 9);
  };
  /** The nearest place outside of the trunk, so far from it. */
  const onIt = (at: Vec, far: number): Vec => {
    let one = at;
    for (let i = 0; i < 24; i++) {
      const d = trunk(...one);
      if (d >= far - 0.05) break;
      const e = 0.4;
      const uphill = unit([
        trunk(one[0] + e, one[1], one[2]) - d,
        trunk(one[0], one[1] + e, one[2]) - d,
        trunk(one[0], one[1], one[2] + e) - d,
      ]);
      one = plus(one, uphill, Math.max(0.3, far - d));
    }
    return one;
  };
  // ——— the head
  const head: Frame = { at: plus(top, way, 2), turn: bowed(hangs) };
  const skull = melt(
    4,
    egg([0, -4, 7], [9, 12, 14]),
    egg([0, -11, 11], [7.4, 11.5, 11.5]),
    cone([0, -4, 14], [0, -8, 44], 8.4, 6),
    egg([0, -9.5, 49], [6.6, 7.4, 7.6]),
  );
  const HEAD = skull;
  const near = (px: number, py: number, a: [number, number], c: [number, number]) => {
    const [dx, dy] = [c[0] - a[0], c[1] - a[1]];
    const t = Math.min(Math.max(((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy), 0), 1);
    return Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t);
  };
  const parts: DollPart[] = [];
  const spots: [number, number][] = [
    [-58, 14],
    [-48, 20],
    [-54, 3],
    [-42, 8],
    [-64, 6],
    [-36, 17],
  ];
  parts.push({
    id: 'body',
    one: 'coat',
    colour: coat,
    solid: trunk,
    frame: body,
    folds: 5,
    drawn: (x, y, z) =>
      look.spots && Math.abs(x) > 8 && spots.some(([az, ay]) => Math.hypot(z - az, y - ay) < 2.6)
        ? look.spots
        : undefined,
  });
  parts.push({
    id: 'head',
    one: 'coat',
    head: true,
    colour: coat,
    solid: on(head, HEAD),
    frame: head,
    folds: 4,
    drawn: (x, y, z) => {
      const across = Math.abs(x);
      const [ez, ey] = [(z - 15) / 3.1, (y + 0.5) / 2.3];
      if (across > 4) {
        const far = Math.hypot(ez, ey);
        if (far < 1) return Math.hypot(z - 15.2, y + 0.5) < 1 ? '#20140e' : eyes;
        if (far < 1.24 || (Math.abs(y - 3.3 + 0.05 * (z - 15) ** 2) < 0.35 && Math.abs(z - 15) < 4))
          return ink;
      }
      if (across > 2.4 && Math.hypot((z - 52.5) / 1.9, (y + 6.4) / 1.3) < 1) return ink;
      if (z > 44 && Math.abs(y + 12.6 - 0.05 * (z - 50)) < 0.35) return ink;
      if (look.leather) {
        if (Math.abs(z - 36) < 1.3) return leather;
        if (across > 3 && near(z, y, [36, -9], [1, -2]) < 1.2) return leather;
        if (Math.abs(z - 1 + y * 0.1) < 1.2) return leather;
        // The band over the forehead begins at the strap behind the ear.
        if (across > 3 && y < 5 && near(z, y, [1, -1.5], [8, 4.5]) < 1.1) return leather;
        if (Math.abs(z - 8) < 1.1 && y > 4) return leather;
      }
      return z > 45.5 ? nose : undefined;
    },
  });
  const ear = (side: -1 | 1): Solid =>
    shared(
      melt(
        1.5,
        cone([side * 4.6, 6, 0], [side * 6, 15, -1], 3.5, 3),
        cone([side * 6, 15, -1], [side * 5.4, 23, 0.5], 3, 0.5),
      ),
    );
  parts.push({
    id: 'ears',
    head: true,
    one: 'coat',
    colour: coat,
    solid: on(head, joined(ear(-1), ear(1))),
    frame: head,
    drawn: (x, y, z) =>
      z > 0.7 && y > 9 && Math.abs(Math.abs(x) - 5.6) < 1.7 - (y - 9) * 0.09 ? '#d9b8ae' : undefined,
  });
  // ——— mane, forelock and tail
  const strands: Solid[] = [];
  // It begins at the withers, wherever the neck goes from there.
  const roots: [Vec, number][] = [];
  for (let t = 0.14; t <= 1.001; t += 0.055)
    roots.push([onIt(plus(between(start, top, t), crestwards, 6), 1), t]);
  const withers = onIt(b(0, 132, 40), 1);
  const firstRoot = (roots[0] as [Vec, number])[0];
  const between2 = Math.ceil(long(minus(firstRoot, withers)) / 4.5);
  for (let i = 0; i < between2; i++) roots.push([onIt(between(withers, firstRoot, i / between2), 1), 0.1]);
  for (const [root, t] of roots) {
    // From the crest over the right side of the neck, always on the coat, whether the neck is up or down.
    let at = root;
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      const next = onIt(
        plus(at, i === 0 ? [-6, 0.5, 0] : i === 1 ? [-3, -4, -0.3] : [-0.6, -5.2 + 1.4 * t, -0.6]),
        1.6,
      );
      strands.push(cone(at, next, i < 4 ? 3.6 : 3.6 - (i - 3) * 0.7, i < 3 ? 3.6 : 3.6 - (i - 2) * 0.7));
      at = next;
    }
  }
  parts.push({ id: 'mane', colour: mane, solid: joined(...strands), folds: 1.3 });
  parts.push({
    id: 'forelock',
    head: true,
    colour: mane,
    solid: on(head, joined(cone([0, 9, -1], [-1.6, 7.6, 16], 3.6, 1), cone([0, 9, -1], [2, 8, 12], 3.4, 1))),
  });
  const dock = b(0, 126, -74);
  const low1 = plus(dock, [0, -14 + flies * 12, -13 - flies * 12]);
  const low2 = plus(low1, [0, -30 + flies * 22, -4 - flies * 22]);
  const low3 = plus(low2, [0, -34 + flies * 14, 3 - flies * 26]);
  // One bow from the dock to the end, and three strands at the end.
  const bow = (t: number, aside: number): Vec => {
    const [p, q, r] = [between(dock, low1, t), between(low1, low2, t), between(low2, low3, t)];
    const one = between(between(p, q, t), between(q, r, t), t);
    return plus(one, [aside * 5 * t * t, Math.abs(aside) * 5 * t ** 4, aside * 4 * t * t]);
  };
  const thickness = (t: number): number => (t < 0.45 ? 4.6 + 8 * t : 8.2 - 11.5 * (t - 0.45));
  const hairs = [-1, 0, 1].flatMap((aside) =>
    Array.from({ length: 9 }, (_, i) =>
      cone(bow(i / 9, aside), bow((i + 1) / 9, aside), thickness(i / 9), thickness((i + 1) / 9)),
    ),
  );
  parts.push({ id: 'tail', colour: mane, solid: joined(...hairs), folds: 1.2 });
  // ——— the legs
  legs.forEach(({ top: high, elbow, knee, fetlock, foot, rolls, tucked, up }, i) => {
    const leg = SIDES[(i % 2) as 0 | 1];
    const id = `${leg}-${i < 2 ? 'fore' : 'hind'}`;
    const down = unit(minus(foot, fetlock));
    const joint = i < 2 ? egg(knee, [6, 6.6, 6]) : egg(plus(knee, [0, 1, 1.5]), [5.6, 7.5, 7]);
    parts.push({
      id: `${id}-leg`,
      one: 'coat',
      leg,
      colour: coat,
      folds: 3,
      solid: melt(
        2.5,
        i < 2 ? cone(elbow, knee, 9, 5.6) : cone(elbow, knee, 11.5, 5.6),
        i < 2 ? cone(high, elbow, 13, 9.2) : cone(high, elbow, 18, 11.8),
        joint,
        cone(knee, fetlock, 4.8, 4.5),
      ),
    });
    const level = up < 0.5;
    const sole: Vec = level ? [0, -1, 0] : unit([0, -1, -0.7 * rolls - tucked * 1.4]);
    parts.push({
      id: `${id}-hoof`,
      leg,
      colour: hoof,
      solid: shared(
        cone(plus(fetlock, down, 4), plus(plus(foot, sole, 3), [0, 0, 2]), 5.4, 9.4),
        behind(foot, sole),
      ),
    });
    parts.push({
      id: `${id}-hair`,
      leg,
      colour: hair,
      solid: joined(
        cone(plus(fetlock, down, -5), plus(fetlock, down, 3), 5, 6.6),
        cone(plus(fetlock, down, 3), plus(plus(fetlock, down, 8), [0, 0, -2]), 6.8, 6.2),
      ),
      folds: 9,
    });
  });
  // ——— what it wears
  if (look.blanket) {
    parts.push({
      id: 'blanket',
      colour: look.blanket,
      folds: 99,
      frame: body,
      solid: shared(
        (x, y, z) => trunk(x, y, z) - 1.1,
        on(body, (_x, y, z) => Math.max(Math.abs(z + 2) - 23 - Math.max(-y, 0) * 0.08, -8 - y)),
      ),
      drawn: (_x, y) => (y > -5 && y < -1.6 ? look.stripe : undefined),
    });
    const seat = on(
      body,
      melt(
        3,
        (x, y, z) =>
          Math.max(
            trunk(...from(body, [x, y, z])) - 2.3,
            Math.abs(z + 1) - 17 + Math.max(16 - y, 0) * 0.35,
            9 - y,
          ),
        cone([-6, 33, 15], [6, 33, 15], 3.6),
        cone([-10, 32, -17], [10, 32, -17], 4.4),
      ),
    );
    parts.push({ id: 'saddle', colour: leather, solid: seat, folds: 3 });
    parts.push({
      id: 'girth',
      colour: leather,
      solid: shared(
        (x, y, z) => trunk(x, y, z) - 0.9,
        on(body, (_x, y, z) => Math.max(Math.abs(z - 21) - 2.6, y + 7)),
      ),
    });
  }
  const ring = pairOf((_, side) => from(head, [side * 7.4, -9, 36]));
  if (look.leather)
    parts.push({
      id: 'ring',
      head: true,
      colour: brass,
      solid: joined(...ring.map((at) => egg(at, [2, 2.6, 2.6]))),
    });
  // Down from above until it lies on the withers.
  let pommel = b(0, 175, 23);
  while (trunk(...pommel) > 1.3) pommel = plus(pommel, body.turn[1], -0.3);
  /** Straight out to its own side until it is outside of the coat. */
  const beside = (at: Vec, side: -1 | 1, far: number): Vec => {
    let one = at;
    for (let i = 0; i < 150 && trunk(...one) < far; i++) one = plus(one, [side, 0, 0], 0.3);
    return one;
  };
  return { parts, body, trunk, head, ring, pommel, beside };
}

/** Reins from the rings of the bridle along the neck to a hand, or to where they lie before the saddle. */
export const reins = (
  { ring, pommel, beside }: Pick<Horse, 'ring' | 'pommel' | 'beside'>,
  hand: Vec | undefined,
  colour: string,
): DollPart => ({
  id: 'reins',
  colour,
  folds: 99,
  solid: joined(
    ...pairOf((i, side) => {
      const [begin, end] = [ring[i], hand ?? pommel];
      // They have some weight, and hang a little on both sides of the neck.
      const low = plus(between(begin, end, 0.5), [side * 9, -0.2 * long(minus(end, begin)), 0]);
      const way = Array.from({ length: 25 }, (_, n): Vec => {
        const t = n / 24;
        const at = between(between(begin, low, t), between(low, end, t), t);
        // Close to the coat, so that they go under the mane.
        return n === 0 || n === 24 ? at : beside(at, side, 1.3);
      });
      return joined(...way.slice(1).map((to, n) => cone(way[n] as Vec, to, 0.95)));
    }),
  ),
});

export interface HenLook {
  body: string;
  wings: string;
  comb: string;
  legs: string;
  eyes?: string;
}

export function hen(look: HenLook, { step, pecks }: { step?: number; pecks?: true } = {}): Doll {
  const body: Frame = { at: [0, 19.5, 0], turn: bowed(pecks ? 26 : -8) };
  const nods = step === undefined ? 0 : ([1.6, -1, 1.6, -1][step] as number);
  const throat = from(body, [0, 5, 8]);
  const at: Vec = pecks ? [0, 7.6, 20] : [0, 35.5, 12.5 + nods];
  const head: Frame = { at, turn: bowed(pecks ? 58 : 2) };
  const feet = pairOf((i, side) => {
    const { ahead, up, rolls } =
      step === undefined ? { ahead: 0, up: 0, rolls: 0 } : treads(step / 4 + i * 0.5, 11, 5, 0.6);
    return {
      foot: [side * 3.6, 1 + up, 1.5 + ahead] as Vec,
      up,
      rolls,
      hip: from(body, [side * 3.8, -4, -0.5]),
    };
  });
  const plump = on(
    body,
    melt(
      4,
      egg([0, 0, 0], [8.4, 8.2, 11.6]),
      egg([0, 1, 6], [7.2, 7.4, 7]),
      cone([0, 3, -8], [0, 7, -14], 5.4, 3),
    ),
  );
  const parts: DollPart[] = [
    {
      id: 'body',
      colour: look.body,
      folds: 3,
      solid: melt(3, plump, cone(throat, at, 6, 3.1), egg(at, [3.1, 3.2, 3.5])),
      frame: head,
      drawn: (x, y, z) =>
        Math.abs(x) > 1.5 && z > 0 && Math.hypot(z - 1.4, y - 0.6) < 0.95
          ? Math.hypot(z - 1.5, y - 0.6) < 0.5
            ? '#20140e'
            : (look.eyes ?? '#e0a030')
          : undefined,
    },
    {
      id: 'tail',
      colour: look.wings,
      folds: 0.5,
      solid: on(
        body,
        joined(
          ...[-1, 0, 1].flatMap((side) => [
            cone([side * 1.6, 5, -11], [side * 3.4, 17 - Math.abs(side) * 2, -17], 2.8, 1.8),
            cone([side * 1.4, 4, -11], [side * 2.6, 12, -21], 2.6, 1.6),
          ]),
        ),
      ),
    },
    {
      id: 'wings',
      colour: look.wings,
      folds: 1,
      solid: on(
        body,
        mirrored(melt(1.2, egg([7.4, 0.8, -1], [2.4, 5, 8.6]), cone([7, -0.5, -7], [5.6, 1.4, -13], 2.4, 1))),
      ),
    },
    { id: 'beak', colour: look.legs, solid: on(head, cone([0, -0.3, 3], [0, -1.1, 6.2], 1.4, 0.3)) },
    {
      id: 'comb',
      colour: look.comb,
      solid: on(
        head,
        joined(
          egg([0, 3.7, 1.6], [0.9, 1.7, 1.2]),
          egg([0, 4.3, -0.2], [0.9, 2, 1.3]),
          egg([0, 3.6, -2], [0.9, 1.8, 1.3]),
        ),
      ),
    },
    { id: 'wattle', colour: look.comb, solid: on(head, egg([0, -3.6, 3], [1, 1.9, 1.1])) },
  ];
  feet.forEach(({ foot, up, hip }, i) => {
    const leg = SIDES[i as 0 | 1];
    const ankle = plus(foot, [0, 1.6, -0.8]);
    const [heel] = bent(hip, ankle, 6.4, 7.6, [0, 0, -1]);
    const curl = up > 0.5 ? -2.4 : 0;
    const toe = (x: number, z: number): Solid =>
      cone(foot, plus(foot, [x, (curl * Math.abs(z)) / 5, z]), 0.95, 0.6);
    parts.push({
      id: `${leg}-thigh`,
      one: 'feathers',
      leg,
      colour: look.body,
      solid: cone(hip, heel, 4.2, 1.9),
    });
    parts.push({
      id: `${leg}-foot`,
      leg,
      colour: look.legs,
      solid: joined(
        cone(heel, ankle, 1.15, 1),
        cone(ankle, foot, 1, 1),
        toe(0, 5.4),
        toe(2.6, 4.4),
        toe(-2.6, 4.4),
        toe(0, -2.8),
      ),
    });
  });
  return beastly(parts, body);
}
