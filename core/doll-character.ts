import type { Bones, DollPart } from './doll';
import { type FaceLook, lined, type Mouth, open } from './doll-wear';
import type { Feeling } from './person';
import {
  cone,
  cutRound,
  egg,
  gem,
  joined,
  melt,
  mirrored,
  on,
  prism,
  type Solid,
  scaled,
  shared,
  sided,
  type Vec,
} from './solid';

/**
 * Heads for a picture-book: one face that can be drawn out, as a cartoonist does. A long jaw, a small chin, a large nose that
 * hangs, round cheeks: who somebody is, is seen from far away. The plain faces are in `doll-grown.ts`. What grows on a head and
 * what sits on it is here as well: moustaches, hair that is pinned up, spectacles and hats for a town.
 *
 * Everything is measured from the joint of the neck, for a head 24 centimetres high.
 */

export interface CharacterLook extends FaceLook {
  /** How wide the skull is, 1 without a word. */
  wide?: number;
  /** So many centimetres longer the lower half of the face is. Less than 0 is shorter. */
  long?: number;
  /** Half of the breadth of the jaw, and of the chin. */
  jaw?: number;
  chin?: number;
  /** How far the chin comes forward. Less than 0 goes back. */
  juts?: number;
  nose?: string;
  /** The nose: how far it comes out, how far its tip hangs down, and how thick that is. Less than 0 turns it up. */
  snout?: { out?: number; hangs?: number; thick?: number; bridge?: number };
  /** Round cheeks and a second chin. */
  plump?: number;
  /** How thick the neck is. */
  neck?: number;
  /** Lines of somebody who is older. */
  lines?: string;
  /** How thick the brows are, and how kind they look, in degrees. */
  brow?: number;
  kind?: number;
  /** So low the lids hang: 1 is wide open, and 0.3 tired. */
  lid?: number;
  /** How large the ears are. */
  ears?: number;
  /** So much wider the mouth is. */
  mouth?: number;
}

/** So far down the mouth and the chin go in a longer face. */
const lowered = (long: number): number => long * 0.62;

export function characterFace(
  { body, head, build }: Bones,
  look: CharacterLook,
  now: Feeling = {},
): DollPart[] {
  const { skin, eyes, brows, lips, blush, shade, lines, ink = '#3a2a2a', size = 1, open: large = 1.2 } = look;
  const { wide = 1, long = 0, jaw = 5.9, chin = 2.6, juts = 0, plump = 0, neck: thick = 1 } = look;
  const { brow: heavy = 1, kind = 0, lid: lids = 0.66, ears: ear = 1, mouth: broad = 1, snout = {} } = look;
  const { out = 1.6, hangs = 0, thick: tip = 1.25, bridge = 0.75 } = snout;
  const low = lowered(long);
  const shape = melt(
    0.5,
    melt(
      2.8,
      egg([0, 14.8, 0.2], [7.9 * wide, 9.6, 9.6]),
      egg([0, 7 - long * 0.45, 3.1], [jaw + plump * 1.2, 5.9 + long * 0.55, 6.1]),
      egg([0, 2.4 - long, 6.4 + juts], [chin + plump * 0.3, 2.1, 2.3]),
    ),
    // The nose is a wedge: narrow between the eyes, and as thick at its end as is told.
    joined(
      cone([0, 13, 8.9], [0, 9.2 - hangs, 9.6 + out], bridge, tip),
      mirrored(egg([tip * 0.72, 8.9 - hangs * 0.8, 9 + out * 0.5], [tip * 0.62, tip * 0.62, 1.1])),
    ),
    ...(plump
      ? [
          mirrored(egg([4.1, 7.3, 3.6], [2.9 + plump, 2.8 + plump * 0.6, 3.3 + plump * 0.6])),
          egg([0, 0.3 - long, 2.8], [5.4 + plump * 1.2, 2.7 + plump * 0.6, 4.8 + plump * 0.6]),
        ]
      : []),
  );
  const earing = mirrored(egg([8.1 * wide, 10.8, -0.6], [1.15 * ear, 3.1 * ear, 1.95 * ear]));
  const { brows: high = 0, slant = 0 } = now;
  const raised = high * (high > 0 ? 1.7 : 0.8);
  const slanted = Math.tan(((slant * 1.8 - kind) * Math.PI) / 180);
  const mouth = MOUTH[now.mouth ?? 'plain'] ?? (MOUTH.plain as Mouth);
  const down = build.neck - build.hip;
  const whole = on(head, scaled(size, joined(shape, earing)));
  const neck: DollPart = {
    id: 'neck',
    colour: shade ?? skin,
    solid: on(body, cone([0, down - 7, -1.6], [0, down + 4, -2], 5.1 * thick, 4.8 * thick)),
  };
  const apart = 3.35 * (1 + (large - 1) * 0.28);
  const made: DollPart = {
    id: 'head',
    head: true,
    colour: skin,
    solid: whole,
    frame: head,
    folds: 1.2,
    drawn: (px, py, pz) => {
      const [x, y, z] = [px / size, py / size, pz / size];
      if (z < 2.2) return undefined;
      const across = Math.abs(x);
      const said = z > 5 ? mouth(across / broad, (y - 5 + low) / 1) : undefined;
      if (said) return said === 'lips' ? lips : said;
      if (lines) {
        // From the nose round the mouth, and under the eyes.
        if (Math.abs(across - 3 - (8.4 - y) * 0.34) < 0.13 && y > 5.4 - low * 0.6 && y < 8.4) return lines;
        if (Math.abs(y - 10.2 + 0.13 * (across - 3.4) ** 2 * -1) < 0.12 && Math.abs(across - 3.5) < 1.5)
          return lines;
      }
      const brow = 15.5 + raised + (across - 3.4) * slanted - 0.1 * (across - 3.4) ** 2;
      const taper = 0.42 * heavy * (1 - 0.28 * Math.max(across - 3.4, 0));
      if (Math.abs(y - brow) < taper && Math.abs(across - 3.5) < 2.3) return brows;
      const [aside, up] = [(across - apart) / (1.5 * large), (y - 12.5) / large];
      if (now.eyes === 'shut') {
        if (Math.abs(up + 0.35 - 0.4 * aside * aside) < 0.17 && Math.abs(aside) < 1.02) return ink;
      } else {
        const lid = now.eyes === 'half' ? Math.min(0.28, lids) : now.eyes === 'wide' ? 2 : lids;
        const eye = Math.hypot(aside, up / (now.eyes === 'wide' ? 1.25 : 1));
        const iris = Math.hypot((across - apart) / large, up);
        if (
          (Math.abs(eye - 1.06) < 0.15 && up > 0.02 && up < lid) ||
          (eye < 1.08 && Math.abs(up - lid) < 0.17)
        )
          return ink;
        if (eye < 1 && up < lid) return iris < 0.46 ? '#1c1216' : iris < 0.82 ? eyes : '#fffcf4';
      }
      if (blush && Math.hypot((across - 5) / 1.9, (y - 8.3) / 1.4) < 1) return blush;
      return undefined;
    },
  };
  return [neck, made];
}

const MOUTH: Record<string, Mouth> = {
  plain: lined(2.3, 0.05),
  smile: lined(3, 0.13),
  frown: lined(2.3, -0.14),
  small: lined(1.3, 0.02),
  grin: (across, up) => {
    const [upper, lower] = [0.1 * across ** 2, 0.34 * across ** 2 - 1.7];
    if (across > 2.8 || up > upper + 0.18 || up < lower - 0.18) return undefined;
    return up > upper - 0.18 || up < lower + 0.18 ? 'lips' : '#fffcf4';
  },
  a: open(2.3, 1.6),
  o: open(1.15, 1.35),
  e: open(2.1, 0.85),
};

/** Something on a head, told for a head of 24 centimetres. */
export const onHead = (
  { head }: Bones,
  size: number,
  id: string,
  colour: string,
  solid: Solid,
  more: Partial<DollPart> = {},
): DollPart => ({ id, head: true, colour, solid: on(head, scaled(size, solid)), frame: head, ...more });

/** A moustache from under the nose out to both sides. `up` turns its ends up, and less than 0 lets them hang. */
export const moustache = (
  bones: Bones,
  {
    colour,
    size = 1,
    wide = 4,
    up = 0,
    thick = 1,
    at = [7.1, 9.7],
  }: {
    colour: string;
    size?: number;
    wide?: number;
    up?: number;
    thick?: number;
    /** How high it begins, and how far ahead. */
    at?: readonly [high: number, ahead: number];
  },
): DollPart => {
  const [high, ahead] = at;
  const bend: Vec = [wide * 0.55, high - 0.9 + Math.min(up, 0) * 0.4, ahead - 0.7];
  const end: Vec = [wide, high - 0.6 + up, ahead - 2.1 - wide * 0.12];
  return onHead(
    bones,
    size,
    'moustache',
    colour,
    mirrored(
      joined(cone([0.3, high, ahead], bend, 0.95 * thick, 0.95 * thick), cone(bend, end, 0.95 * thick, 0.25)),
    ),
    { folds: 1 },
  );
};

/** Two round glasses on the nose, with wires to the ears if there is no cord. */
export const glasses = (
  bones: Bones,
  {
    colour,
    size = 1,
    round = 2.5,
    wires = true,
    low = 0,
    apart = 3.6,
  }: { colour: string; size?: number; round?: number; wires?: boolean; low?: number; apart?: number },
): DollPart => {
  const [x0, y0, z0] = [apart, 12.3 - low, 10.6];
  const ring: Solid = (x, y, z) =>
    Math.max(
      Math.abs(Math.hypot(Math.abs(x) - x0, y - y0) - round) - 0.26,
      Math.abs(z - z0 + (Math.abs(x) - 1) * 0.16) - 0.3,
    );
  const bridge = cone([-1.1, y0 + 0.4, z0 + 0.2], [1.1, y0 + 0.4, z0 + 0.2], 0.26);
  const wire = mirrored(cone([x0 + round, y0 + 0.4, z0 - 0.8], [8.6, y0 + 0.2, 0.4], 0.24));
  return onHead(bones, size, 'glasses', colour, wires ? joined(ring, bridge, wire) : joined(ring, bridge));
};

const strandsOf = (strands: string | undefined, many: number, tilt: number, top: number) =>
  strands
    ? (x: number, y: number, z: number): string | undefined => {
        const way = Math.atan2(x, z + 2) * many + tilt * y;
        return Math.abs((((way % 1) + 1) % 1) - 0.5) < 0.035 && y < top ? strands : undefined;
      }
    : undefined;
const withStrands = (
  strands: string | undefined,
  size: number,
  many = 2.4,
  tilt = 0.03,
): Partial<DollPart> => {
  const drawn = strandsOf(strands, many, tilt, 23 * size);
  return drawn ? { drawn } : {};
};

/**
 * Short hair of a man, combed from a parting. `back` is how far the line of the hair has gone back: 0 is a boy, and 5 a high
 * forehead. `rises` lets it stand up in front, and `wild` pushes tufts out of it.
 */
export function combedHair(
  bones: Bones,
  {
    colour,
    strands,
    size = 1,
    back = 1,
    rises = 0,
    parted,
    tufts = [],
    sides = 4.6,
    wide = 1,
    cut: knife,
    full,
  }: {
    colour: string;
    strands?: string;
    size?: number;
    back?: number;
    rises?: number;
    parted?: string;
    tufts?: readonly (readonly [root: Vec, tip: Vec, thick?: number])[];
    /** How far down it goes at the nape. */
    sides?: number;
    wide?: number;
    /** With flat sides, for the heads of `doll-cut.ts`. */
    cut?: true;
    /** Thicker over the forehead, whose corners come through thin hair when they are flat. Not under a hat. */
    full?: true;
  },
): DollPart {
  const body = knife ? gem : egg;
  const cap = melt(
    knife ? 0.5 : 2,
    body([0, 15.4, -0.8], [8.95 * wide, 9.9, 10.3]),
    body([0, 8.4, -3.9], [6.7 * wide, 4.9, 5.8]),
    ...(rises ? [body([0.8, 21.5, 4.6], [6.6, 2.6 + rises, 4.4])] : []),
    ...(full ? [prism([-5.6 * wide, 20.5, 4.5], [5.6 * wide, 20.5, 4.5], 2.7, 2.7, 4, [0, 1, 0.5])] : []),
  );
  const ears = mirrored(egg([9.4 * wide, 10.6, 0.2], [3, 3.7, 2.7]));
  const cut: Solid = (x, y, z) => {
    const across = Math.abs(x);
    const line = 20.2 + back * 0.55 - 0.035 * (x + 1) ** 2 + 0.16 * back * Math.min(across, 4);
    const face = Math.max(1.6 - back * 0.25 - z + Math.max(y - 13, 0) * 0.4, y - line);
    // Short at the nape, and shorter towards the ears.
    return Math.max(cap(x, y, z), -face, -ears(x, y, z), sides + Math.max(z + 7, 0) * 0.5 - y);
  };
  const all =
    tufts.length > 0
      ? melt(knife ? 0.3 : 1, cut, ...tufts.map(([a, b, thick = 1.6]) => cone(a, b, thick, 0.25)))
      : cut;
  const more = withStrands(strands, size, 2.6);
  return onHead(bones, size, 'hair', colour, (x, y, z) => all(x, y, z) * 0.85, {
    drawn: (x, y, z) =>
      parted && Math.abs(x - 3.4 * size) < 0.2 && y > 20 * size && z > -6 * size
        ? parted
        : more.drawn?.(x, y, z),
  });
}

/** Hair only round the back of a bald head, from ear to ear, and a little over the ears. */
export function hairRound(
  bones: Bones,
  {
    colour,
    strands,
    size = 1,
    high = 15.5,
    full = 0,
    cut,
  }: { colour: string; strands?: string; size?: number; high?: number; full?: number; cut?: true },
): DollPart {
  const body = cut ? gem : egg;
  const cap = melt(
    cut ? 0.5 : 1.5,
    body([0, 13.4, -0.9], [8.7 + full, 7.4, 10]),
    body([0, 7.6, -3.8], [7.4 + full, 5.2, 6.4 + full]),
  );
  const ears = mirrored(egg([9.6, 9.8, 0.6], [3.2, 3.4, 2.4]));
  return onHead(
    bones,
    size,
    'hair',
    colour,
    (x, y, z) =>
      Math.max(
        cap(x, y, z),
        z - 2.6 - (y - 10) * 0.1,
        y - high - Math.max(-z, 0) * 0.12,
        -ears(x, y, z),
        3.4 - y,
      ) * 0.85,
    withStrands(strands, size, 2.8),
  );
}

/** Long hair that is pinned up, as all women wore it about 1910: full round the head, with a knot on top of it or behind. */
export function pinnedHair(
  bones: Bones,
  {
    colour,
    strands,
    size = 1,
    full = 1.4,
    knot = 'top',
    large = 1,
    cut,
  }: {
    colour: string;
    strands?: string;
    size?: number;
    full?: number;
    knot?: 'top' | 'nape';
    large?: number;
    cut?: true;
  },
): DollPart[] {
  const body = cut ? gem : egg;
  const cap = melt(
    cut ? 0.5 : 2.4,
    body([0, 15.6, -1], [8.9 + full, 9.8 + full * 0.7, 10.2 + full * 0.7]),
    body([0, 9, -3.8], [7.6 + full * 0.6, 5.6, 6.6 + full * 0.5]),
  );
  const hair: Solid = (x, y, z) => {
    const across = Math.abs(x);
    const line = 19.6 - 0.07 * across ** 2;
    const face = Math.max(1.4 - z + Math.max(y - 12, 0) * 0.34, y - line);
    const ears = Math.max(-1.2 - z, y - 9.6, 6.6 - across);
    return Math.max(cap(x, y, z), -face, -ears, 3.6 - y + Math.max(z, 0) * 1.5);
  };
  const more = withStrands(strands, size, 2.2, 0.02);
  const at: Vec = knot === 'top' ? [0, 25.6 + full * 0.5, -3.4] : [0, 11.4, -11.6 - full * 0.5];
  const shape = body(
    at,
    knot === 'top' ? [4.9 * large, 3.3 * large, 4.9 * large] : [4.6 * large, 4.4 * large, 3.6 * large],
  );
  return [
    onHead(bones, size, 'hair', colour, (x, y, z) => hair(x, y, z) * 0.85, more),
    onHead(bones, size, 'knot', colour, shape, {
      ...(strands && {
        drawn: (x, y, z) => {
          const way = Math.hypot(x - at[0] * size, y - at[1] * size, (z - at[2] * size) * 0.4) * 0.5;
          return Math.abs((way % 1) - 0.5) < 0.05 ? strands : undefined;
        },
      }),
    }),
  ];
}

/** A hard round hat with a narrow brim that is rolled up at the sides. */
export const bowler = (
  bones: Bones,
  {
    colour,
    band,
    size = 1,
    high = 1,
    cut,
  }: { colour: string; band: string; size?: number; high?: number; cut?: true },
): DollPart[] => {
  const line = 19.4;
  const eight = sided(8);
  const flat: Solid = (x, y, z) =>
    Math.max(eight(x / 13.4, (z + 0.6) / 14.4) * 13.4 - 13.4, Math.abs(y - line) - 0.7);
  const dome = egg([0, line, -0.6], [9.9, 9.4 * high, 11]);
  const crown = cut ? cutRound(10, dome) : dome;
  return [
    onHead(bones, size, 'crown', colour, (x, y, z) => Math.max(crown(x, y, z), line - y)),
    onHead(bones, size, 'brim', colour, (x, y, z) => {
      const curl = Math.max(Math.abs(x) - 9.6, 0) ** 1.6 * 0.32;
      return (cut ? flat : egg([0, line, -0.6], [13.4, 0.95, 14.4]))(x, y - curl, z) * 0.8;
    }),
    onHead(bones, size, 'hatband', band, (x, y, z) =>
      Math.max(crown(x, y, z) - 0.35, Math.abs(y - line - 1.5) - 1.1),
    ),
  ];
};

/** A soft felt hat with a dent along the crown, and a brim. */
export const softHat = (
  bones: Bones,
  {
    colour,
    band,
    size = 1,
    brim = 14.6,
    low = 0,
    cut,
  }: { colour: string; band: string; size?: number; brim?: number; low?: number; cut?: true },
): DollPart[] => {
  const line = 19 - low;
  const crown: Solid = (x, y, z) => {
    const body = (cut ? gem : egg)([0, line, -0.8], [9.9, 11.4, 11])(x, y, z);
    const dent = egg([0, line + 12.4, -0.8], [3.4, 3.4, 11])(x, y, z);
    return Math.max(body, -dent, y - line - 9.6);
  };
  return [
    onHead(bones, size, 'crown', colour, (x, y, z) => Math.max(crown(x, y, z), line - y) * 0.9),
    onHead(bones, size, 'brim', colour, (x, y, z) => {
      // It goes up at the back, and down a little in front.
      const curl =
        Math.max(-z - 6, 0) * 0.22 - Math.max(z - 8, 0) * 0.14 + Math.max(Math.abs(x) - 10, 0) * 0.16;
      return egg([0, line, -0.8], [brim, 0.95, brim + 1.2])(x, y - curl, z) * 0.85;
    }),
    onHead(bones, size, 'hatband', band, (x, y, z) =>
      Math.max(crown(x, y, z) - 0.4, Math.abs(y - line - 1.7) - 1.5),
    ),
  ];
};

/** A small white cap of a maid, pinned on top of the hair. */
export const maidsCap = (
  bones: Bones,
  { colour, size = 1, high = 22.5, cut }: { colour: string; size?: number; high?: number; cut?: true },
): DollPart =>
  onHead(
    bones,
    size,
    'cap',
    colour,
    shared(
      (cut ? gem : egg)([0, high, 0.4], [8.6, 5.6, 8.4]),
      (x, y, z) => high - 1.2 + 0.5 * Math.sin(Math.atan2(x, z) * 16) - y,
    ),
    { folds: 1 },
  );

/** Something long and thin in a mouth: a cigar, a pipe. */
export const inTheMouth = (
  bones: Bones,
  {
    id,
    colour,
    tip,
    size = 1,
    long = 7,
    low = 0,
    thick = 1,
  }: { id: string; colour: string; tip?: string; size?: number; long?: number; low?: number; thick?: number },
): DollPart => {
  const [a, b]: [Vec, Vec] = [
    [-1.2, 5 - low, 8.6],
    [-0.6, 5.4 - low, 8.6 + long],
  ];
  return onHead(bones, size, id, colour, cone(a, b, 0.72 * thick, 0.95 * thick), {
    ...(tip && { drawn: (_x, _y, z) => (z / size > b[2] - 1.2 ? tip : undefined) }),
  });
};
