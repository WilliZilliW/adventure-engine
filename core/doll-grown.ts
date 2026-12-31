import { type Bones, type Build, type DollPart, pairOf } from './doll';
import { bow } from './doll-clothes';
import { type FaceLook, lined, type Mouth, open, underTheJaw } from './doll-wear';
import type { Feeling } from './person';
import {
  between,
  cone,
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
  shared,
  times,
  unit,
  type Vec,
} from './solid';

/**
 * Grown-ups as dolls: their build, their heads and their hair. A child has large eyes low in a round head, and somebody
 * grown up has them in the middle of its height, a longer chin and a longer nose. Clothes are in `doll-clothes.ts`.
 */

/** A slim grown-up of 183 centimetres, seven and a half heads high. */
export const GROWN: Build = {
  tall: 183,
  hip: 95,
  knee: 51,
  ankle: 9,
  hips: 8.6,
  shoulder: 147,
  shoulders: 16.5,
  neck: 157.5,
  upper: 28.5,
  fore: 25,
};

/** A build, taller or shorter. */
export const sized = (build: Build, tall: number, wider = 1): Build => {
  const by = tall / build.tall;
  const all = Object.fromEntries(
    Object.entries(build).map(([key, value]) => [key, value * by]),
  ) as unknown as Build;
  return { ...all, shoulders: all.shoulders * wider, hips: all.hips * wider };
};

/** The head of a grown-up: the eyes are in the middle of its height, the chin and the nose are longer than those of a child. */
export function grownFace(
  { body, head, build }: Bones,
  look: FaceLook & { plump?: true; lines?: string; kind?: number },
  now: Feeling = {},
): DollPart {
  const {
    skin,
    eyes,
    brows,
    lips,
    blush,
    ink = '#4a3a30',
    size = 1,
    plump,
    lines,
    shade,
    nose,
    kind = 0,
  } = look;
  const shape = melt(
    0.7,
    melt(
      3.5,
      egg([0, 14.8, 0.2], [7.9, 9.6, 9.6]),
      plump ? egg([0, 7.4, 2.2], [7.6, 6.4, 6.6]) : egg([0, 6.8, 3.2], [6, 6.1, 6.1]),
      plump ? egg([0, 2.7, 7], [2.9, 2.3, 2.7]) : egg([0, 2.2, 6.6], [2.6, 2, 2.2]),
    ),
    plump
      ? joined(egg([0, 9.3, 12], [2.3, 2, 2.4]), cone([0, 13, 9], [0, 10, 11.4], 0.8, 1.8))
      : cone([0, 12.4, 9], [0, 8.9, 10.9], 0.75, 1.15),
    // Round cheeks, and a second chin under the first one.
    ...(plump ? [mirrored(egg([3.9, 7.4, 3.4], [3.6, 3.4, 3.8])), egg([0, 0.2, 2.8], [6.6, 3.3, 5.4])] : []),
  );
  const ears = mirrored(egg([8, 10.8, -0.6], [1.1, 3.1, 1.9]));
  const { brows: high = 0, slant = 0 } = now;
  const raised = high * (high > 0 ? 1.2 : 0.6);
  const slanted = Math.tan(((slant * 1.7 - kind) * Math.PI) / 180);
  const mouth = MOUTH[now.mouth ?? 'plain'] ?? (MOUTH.plain as Mouth);
  const down = build.neck - build.hip;
  const neck = cone([0, down - 6, -1.6], [0, down + 5, -2], 5.1, 4.8);
  const thick = plump ? cone([0, down - 6, -1.4], [0, down + 3, -1.6], 6.6, 5.6) : neck;
  const whole = on(head, (x, y, z) => size * joined(shape, ears)(x / size, y / size, z / size));
  const holds = on(body, (x, y, z) => size * thick(x / size, (y - down) / size + down, z / size));
  const below = underTheJaw(whole, holds, shade, ink);
  return {
    id: 'head',
    head: true,
    colour: skin,
    solid: melt(0.3, whole, holds),
    frame: head,
    drawn: (px, py, pz) => {
      const under = below(from(head, [px, py, pz]));
      if (under) return under;
      const [x, y, z] = [px / size, py / size, pz / size];
      if (z < 2.5) return undefined;
      const across = Math.abs(x);
      if (nose && Math.abs(y - 8 - 0.2 * across ** 2) < 0.15 && across < 1.2) return nose;
      // The first of two chins ends in a fold.
      if (plump && z > 4 && Math.abs(y - 1.5 - 0.09 * across ** 2) < 0.14 && across < 3.2) return ink;
      const said = mouth(across, y - 5.4);
      if (said) return said === 'lips' ? lips : said;
      if (
        lines &&
        ((Math.abs(y - 17.9 - 0.02 * x * x) < 0.12 && across < 3.6) ||
          (Math.abs(across - 3.1 - (8.6 - y) * 0.3) < 0.13 && y > 6.4 && y < 8.8))
      )
        return lines;
      const brow = 14.9 + raised + (across - 3.4) * slanted - 0.09 * (across - 3.4) ** 2;
      if (Math.abs(y - brow) < 0.3 && Math.abs(across - 3.4) < 2) return brows;
      const [aside, up] = [(across - 3.3) / 1.5, y - 12.6];
      if (now.eyes === 'shut') {
        if (Math.abs(up + 0.35 - 0.35 * aside * aside) < 0.16 && Math.abs(aside) < 1) return ink;
      } else {
        const lid = now.eyes === 'half' ? 0.34 : now.eyes === 'wide' ? 2 : 0.62;
        const eye = Math.hypot(aside, up / (now.eyes === 'wide' ? 1.1 : 0.8));
        const iris = Math.hypot(across - 3.3, up);
        if ((Math.abs(eye - 1.05) < 0.14 && up > 0.05 && up < lid) || (eye < 1 && Math.abs(up - lid) < 0.14))
          return ink;
        if (eye < 1 && up < lid) return iris < 0.36 ? '#20140e' : iris < 0.74 ? eyes : '#fffcf4';
      }
      if (blush && Math.hypot((across - 4.7) / 1.6, (y - 8.2) / 1.2) < 1) return blush;
      return undefined;
    },
  };
}

const MOUTH: Record<string, Mouth> = {
  plain: lined(2.2, 0.045),
  smile: lined(2.7, 0.13),
  frown: lined(2.1, -0.13),
  small: lined(1.3, 0.02),
  grin: lined(2.8, 0.16),
  a: open(2.3, 1.45),
  o: open(1.05, 1.15),
  e: open(2, 0.8),
};

const headPart = (
  head: Frame,
  size: number,
  id: string,
  colour: string,
  solid: Solid,
  more: Partial<DollPart> = {},
): DollPart => ({ id, head: true, colour, solid: on(head, scaled(size, solid)), frame: head, ...more });

/** Smooth hair that is combed back from the forehead and falls down to the collar behind the ears. */
export function fallingHair(
  { head }: Bones,
  { colour, strands }: { colour: string; strands: string },
): DollPart {
  const cap = egg([0, 15.6, -0.7], [9.1, 9.9, 10.3]);
  const falls = cone([0, 11, -3.4], [0, 1.2, -4.6], 8.3, 7.4);
  const ears = mirrored(egg([9.4, 10.6, 0.4], [3.2, 3.9, 3]));
  const hair: Solid = (x, y, z) => {
    // The line of the hair: high over the forehead, down before the ears, and behind them to the collar.
    const line = 20.6 - 0.035 * x ** 2;
    const face = Math.max(1.2 - z + Math.max(y - 13, 0) * 0.45, y - line);
    const beside = Math.max(-2.2 - z, y - 13);
    return Math.max(
      melted(cap(x, y, z), falls(x, y, z), 2),
      -face,
      -beside,
      -ears(x, y, z),
      -1.2 + 0.05 * Math.abs(x) - y,
    );
  };
  return {
    id: 'hair',
    head: true,
    colour,
    solid: on(head, (x, y, z) => hair(x, y, z) * 0.85),
    frame: head,
    drawn: (x, y, z) => {
      const way = Math.atan2(x, z + 2) * 2.3 + 0.02 * y;
      return Math.abs((((way % 1) + 1) % 1) - 0.5) < 0.035 && y < 23 ? strands : undefined;
    },
  };
}

/** Short hair that has gone back at the temples. */
export function croppedHair(
  { head }: Bones,
  { colour, strands, size = 1 }: { colour: string; strands: string; size?: number },
): DollPart {
  const cap = melt(2, egg([0, 15.4, -0.8], [8.9, 9.8, 10.3]), egg([0, 7.6, -3.8], [7.4, 5.4, 6.4]));
  const ears = mirrored(egg([9.4, 10.6, 0.2], [3, 3.7, 2.7]));
  const hair: Solid = (x, y, z) => {
    const across = Math.abs(x);
    const line = 20.8 + 0.5 * Math.min(across, 4) - 0.05 * Math.max(across - 4, 0) ** 2;
    const face = Math.max(1.6 - z + Math.max(y - 13, 0) * 0.4, y - line);
    return Math.max(cap(x, y, z), -face, -ears(x, y, z), 3.4 - y);
  };
  return headPart(head, size, 'hair', colour, (x, y, z) => hair(x, y, z) * 0.85, {
    drawn: (x, y, z) => {
      const way = Math.atan2(x, z + 2) * 2.6 + 0.03 * y;
      return Math.abs((((way % 1) + 1) % 1) - 0.5) < 0.035 && y < 23 * size ? strands : undefined;
    },
  });
}

/** A bald head with one ring of curls round the back of it, from ear to ear. */
export function ringOfCurls(
  { head }: Bones,
  { colour, size = 1 }: { colour: string; size?: number },
): DollPart {
  const curls: Solid[] = [];
  for (const [row, high] of [13.6, 10.2, 7].entries())
    for (let at = 101 + (row % 2) * 9; at <= 180; at += 22) {
      if (row === 2 && at < 110) continue;
      const a = (at * Math.PI) / 180;
      curls.push(
        mirrored(
          egg(
            [Math.sin(a) * (8.4 - row * 0.5), high, Math.cos(a) * (9.4 - row * 0.7) - 0.4],
            [2.5, 2.5, 2.5],
          ),
        ),
      );
    }
  const under = shared(egg([0, 10.4, -1], [8.7, 5.4, 9]), (_x, _y, z) => z + 2.6);
  return headPart(head, size, 'hair', colour, joined(under, ...curls), { folds: 0.7 });
}

/** A short full beard with a moustache, open round the mouth. */
export function beard(
  { head }: Bones,
  { colour, size = 1 }: { colour: string; size?: number },
  now: Feeling = {},
): DollPart {
  const jaw = melt(2.5, egg([0, 6.8, 3.2], [6.8, 6.9, 6.9]), egg([0, 1.4, 6.2], [4.2, 3.6, 3.6]));
  const talks = now.mouth !== undefined && ['a', 'o', 'e'].includes(now.mouth);
  const [middle, tall] = talks ? [4.8, 2.4] : [5.35, 0.8];
  const hair: Solid = (x, y, z) => {
    const across = Math.abs(x);
    // Up to under the nose, lower on the cheek, and up again before the ear.
    const top =
      across < 2.4 ? 8.1 - across * 0.3 : 7.4 + (across - 2.4) * 0.35 + Math.max(across - 5.8, 0) * 2;
    const lips = (1 - Math.hypot(across / 2.7, (y - middle) / tall)) * tall;
    return Math.max(jaw(x, y, z), (y - Math.min(top, 12.5)) * 0.6, z > 4 ? lips : -9, -1.6 - z);
  };
  return headPart(head, size, 'beard', colour, (x, y, z) => hair(x, y, z) * 0.8, { folds: 1.4 });
}

/** Smooth hair with a parting in the middle, combed back over the ears to where the plaits begin. */
export function smoothHair(
  { head }: Bones,
  { colour, strands, size = 1 }: { colour: string; strands: string; size?: number },
): DollPart[] {
  const cap = melt(2, egg([0, 14.7, -0.7], [9.7, 10.6, 10.6]), egg([0, 7.6, -3.6], [8.6, 6.6, 7]));
  const hair: Solid = (x, y, z) => {
    const across = Math.abs(x);
    // From the parting it falls to both sides over the forehead, and before the ears it goes back.
    const line = 20.4 - 0.16 * across - 0.045 * across ** 2;
    const face = Math.max(0.6 - z + Math.max(y - 12, 0) * 0.2, y - line);
    const beside = Math.max(-1.4 - z, y - 9.4);
    return Math.max(cap(x, y, z), -face, -beside, 1.6 - y);
  };
  return [
    {
      id: 'hair',
      head: true,
      colour,
      solid: on(
        head,
        scaled(size, (x, y, z) => hair(x, y, z) * 0.85),
      ),
      frame: head,
      drawn: (x, y, z) => {
        if (Math.abs(x) < 0.16 && y > 15) return strands;
        const way = (y + z * 0.35) * 0.2 + Math.abs(x) * 0.12;
        return Math.abs((((way % 1) + 1) % 1) - 0.5) < 0.03 && Math.abs(x) > 3 && y < 19.5 * size
          ? strands
          : undefined;
      },
    },
  ];
}

/** Two long plaits from behind the ears down over the front of the shoulders, each with a bow at its end. */
export function plaits(
  { head, body, build }: Bones,
  { colour, bows, long = 34, size = 1 }: { colour: string; bows: string; long?: number; size?: number },
): DollPart[] {
  const neck = build.neck - build.hip;
  return pairOf((_, side, name): DollPart[] => {
    const start = from(head, times([side * 7.6, 7, -4.4], size));
    const mid = from(body, [side * (build.shoulders - 1.6), neck - 10, 4.6]);
    const down: Vec = [0, -1, 0];
    const front = from(body, [side * (build.shoulders - 1.8), neck - 15, 8.4]);
    const end = plus(front, unit(plus(down, body.turn[1], -0.3)), long - 16);
    const beads: Solid[] = [];
    const path = [start, mid, front, end];
    const lengths = path.slice(1).map((point, i) => Math.hypot(...minus(point, path[i] as Vec)));
    const all = lengths.reduce((a, b) => a + b, 0);
    const count = Math.round(all / 3.5);
    for (let n = 0; n <= count; n++) {
      let at = (all * n) / count;
      let i = 0;
      while (i < lengths.length - 1 && at > (lengths[i] as number)) at -= lengths[i++] as number;
      const [a, b] = [path[i] as Vec, path[i + 1] as Vec];
      const point = between(a, b, Math.min(at / (lengths[i] as number), 1));
      beads.push(egg(point, [2.5 - 0.7 * (n / count), 2.2, 2.3 - 0.6 * (n / count)]));
    }
    return [
      { id: `${name}-plait`, colour, solid: joined(...beads), folds: 0.6 },
      ...bow(`${name}-bow`, plus(end, body.turn[2], 1.6), body.turn[0], body.turn[2], bows, { size: 0.95 }),
      { id: `${name}-tip`, colour, solid: cone(end, plus(end, down, 4.6), 1.2, 1.7) },
    ];
  }).flat();
}

/** A linen cap that covers the ears and is tied in a knot at the nape, with a little hair at the forehead. */
export function linenCap(
  { head }: Bones,
  { colour, hair, size = 1 }: { colour: string; hair: string; size?: number },
): DollPart[] {
  const crown = melt(3, egg([0, 15.4, -1.4], [10.1, 10.4, 11.2]), egg([0, 8.4, -3.4], [10, 8, 7.8]));
  /** The edge of it round the face: over the forehead, before the ears and back under the jaw. */
  const round: Solid = (_x, y, z) => {
    const edge = 1.4 + Math.max(y - 13, 0) * 0.62 - Math.max(5.5 - y, 0) * 0.7;
    return z - edge;
  };
  const rim = shared(
    (x, y, z) => crown(x, y, z) - 0.5,
    (x, y, z) => Math.abs(round(x, y, z) + 0.9) - 0.9,
  );
  const knot = joined(
    egg([0, 3.4, -11.2], [1.9, 1.7, 1.6]),
    cone([0, 3.2, -11.4], [-3.6, -0.6, -12.6], 0.9, 1.6),
    cone([0, 3.2, -11.4], [3.4, -1, -12.4], 0.9, 1.6),
  );
  const fringe = shared(
    egg([0, 15.2, -0.6], [9, 9.9, 10.4]),
    (x, y) => 19.4 - 0.075 * x * x - y,
    (_x, _y, z) => -z,
  );
  const part = (id: string, colour: string, solid: Solid): DollPart => ({
    id,
    head: true,
    colour,
    solid: on(head, scaled(size, solid)),
    frame: head,
  });
  return [
    part('hair', hair, fringe),
    part('cap', colour, joined(shared(crown, round), rim)),
    part('knot', colour, knot),
  ];
}
