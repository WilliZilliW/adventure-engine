import type { Bones, Build, DollPart } from './doll';
import { pairOf } from './doll';
import { onHead } from './doll-character';
import type { Mouth } from './doll-wear';
import type { Feeling } from './person';
import {
  cross,
  dot,
  egg,
  type Frame,
  gem,
  joined,
  melt,
  minus,
  mirrored,
  on,
  plus,
  prism,
  type Solid,
  scaled,
  shared,
  times,
  unit,
  type Vec,
} from './solid';

/**
 * People as if somebody had cut them out of coloured paper with a sharp knife: a large head with flat sides, a nose like a
 * wedge through the middle of the face, small dark eyes under short thick brows, a thin neck, and short legs that grow
 * thinner down to small pointed shoes. A grown-up is three heads tall and not seven, and a third of that is legs: this was
 * measured in pictures of games in that manner, and a guess from memory (five heads, large eyes) was wrong. Nobody is built as
 * in life. Who somebody is, is told by what is too large, too long or too thin in them, and everybody has something else.
 *
 * The clothes for them are in `doll-suit.ts` and `doll-clothes.ts`, with `sides`. Heads are measured as in
 * `doll-character.ts`, from the joint of the neck and for a head of 24 centimetres, so that its hats fit on them.
 */

/** A build out of what one sees: how tall, how large the head is (1 is 24 centimetres), and how long the legs are. */
export function shapedBuild({
  tall,
  head,
  legs,
  shoulders,
  hips = 7.4,
  throat = 10,
  arms = 1,
}: {
  tall: number;
  head: number;
  /** How high the hips are, in centimetres. */
  legs: number;
  /** Half of the breadth from one joint of the arms to the other, and of the legs. */
  shoulders: number;
  hips?: number;
  /** So far the joints of the arms are under the chin. */
  throat?: number;
  /** How long the arms are: 1 reaches to the middle of the thigh. */
  arms?: number;
}): Build {
  const neck = tall - 24.6 * head;
  const shoulder = neck - throat;
  const reach = (shoulder - legs * 0.82) * arms;
  return {
    tall,
    hip: legs,
    knee: legs * 0.53,
    ankle: 8.4,
    hips,
    shoulder,
    shoulders,
    neck,
    upper: reach * 0.52,
    fore: reach * 0.45,
  };
}

export interface CutLook {
  skin: string;
  /** The neck, the lids, and all of the skin where it is in the shade. */
  shade: string;
  /** The nose, which is a little redder than the rest in most people. */
  nose?: string;
  lips: string;
  brows: string;
  blush?: string;
  ink?: string;
  /** Lines under the eyes and beside the mouth of somebody who is older. */
  lines?: string;
  size?: number;
  /** Half of the breadth of the skull, of the cheeks, of the jaw and of the chin. */
  skull?: number;
  cheeks?: number;
  jaw?: number;
  chin?: number;
  /** So many centimetres longer the lower half is, and how far the chin comes forward. */
  long?: number;
  juts?: number;
  /** A bald head is smooth. */
  bald?: true;
  /** How far the nose comes out, how far its tip hangs down, and how wide it is there. A `ball` is round at its end. */
  snout?: { out?: number; hangs?: number; thick?: number; ball?: number; bridge?: number };
  /** Half of the breadth and of the height of an eye, and how far it is from the middle. */
  eye?: { w?: number; h?: number; apart?: number; high?: number; pupil?: number };
  /** How far the lids are open: 1 is wide open, 0.2 tired. */
  lid?: number;
  /** Lashes at the outer end of each eye. */
  lashes?: true;
  /** How thick the brows are, how kind they look in degrees, and how much higher the left one is. */
  brow?: number;
  kind?: number;
  askew?: number;
  ears?: number;
  /** So much wider the mouth is. */
  mouth?: number;
  neck?: number;
}

const threeOf = (colour: string) => [1, 3, 5].map((i) => Number.parseInt(colour.slice(i, i + 2), 16));
const colourOf = (three: readonly number[]) =>
  `#${three
    .map((one) =>
      Math.round(Math.min(Math.max(one, 0), 255))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
/** Skin where no light falls on it: darker and warmer. Under a blue shade it would look dead. */
const inShade = (skin: string) =>
  colourOf(threeOf(skin).map((one, i) => one * ([0.83, 0.72, 0.68][i] as number)));
/** As much darker than `red` as `dark` is than `skin`. */
const mixedOf = (red: string, skin: string, dark: string) => {
  const [a, b, c] = [threeOf(red), threeOf(skin), threeOf(dark)];
  return colourOf(a.map((one, i) => (one * (c[i] as number)) / Math.max(b[i] as number, 1)));
};

type Row = readonly [y: number, half: number, front: number, flat: number];

/** The neck and the head with its face, in parts: skin, nose, eyes, lids and brows. */
export function cutFace({ body, head, build }: Bones, look: CutLook, now: Feeling = {}): DollPart[] {
  const { skin, shade, nose: red = skin, lips, brows, blush, lines, ink = '#241a24', size = 1, bald } = look;
  const { skull = 8, cheeks = 7.4, jaw = 5.6, chin = 2.8, long = 0, juts = 0 } = look;
  const { snout = {}, eye = {}, lid: lids = 0.62, lashes, brow: heavy = 1, kind = 0, askew = 0 } = look;
  const { ears: ear = 1, mouth: broad = 1, neck: thick = 0.8 } = look;
  const { out = 4, hangs = 0, thick: tip = 2, ball = 0, bridge = 0.9 } = snout;
  const { w = 1.3, h = 1.5, apart = 3.3, high = 12.3, pupil = 1.1 } = eye;
  const lower = (y: number) => (y > 9 ? y : 9 - (9 - y) * (1 + long / 8.4));
  const rows: Row[] = [
    [lower(0.6), chin, 8 + juts, chin * 0.82],
    [lower(4.2), jaw, 7.9 + juts * 0.4, jaw * 0.66],
    [9.4, cheeks, 8.9, cheeks * 0.66],
    [15, skull, 9.1, skull * 0.7],
    [22, skull * 0.7, 6.6, skull * 0.46],
  ];
  const [bottom, corner] = [(rows[0] as Row)[0], (rows[1] as Row)[0]];
  /** Half of the breadth, the front and half of its flat part, at a height. */
  const at = (y: number): [number, number, number] => {
    let i = 0;
    while (i < rows.length - 2 && y > (rows[i + 1] as Row)[0]) i++;
    const [a, b] = [rows[i] as Row, rows[i + 1] as Row];
    const t = Math.min(Math.max((y - a[0]) / (b[0] - a[0]), 0), 1);
    return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t];
  };
  const SIDE = 1.6;
  const under = unit([0, -(6 + juts + 1), -(corner - bottom)]);
  const mask: Solid = (x, y, z) => {
    const across = Math.abs(x);
    const [half, front, flat] = at(y);
    const [nx, nz] = [front - SIDE, half - flat];
    const cheek = ((across - half) * nx + (z - SIDE) * nz) / Math.hypot(nx, nz);
    return (
      Math.max(
        across - half,
        z - front,
        cheek,
        -3.4 - z,
        y - 22,
        bottom - y,
        // From the chin back to the corner of the jaw.
        (y - corner) * under[1] + (z + 1) * under[2],
      ) * 0.78
    );
  };
  const round = (bald ? egg : gem)([0, 15, -0.6], [skull, 9.3, 9.2]);
  const earing = mirrored(gem([skull + 0.3, 10.9, -0.8], [1.3 * ear, 3.2 * ear, 2.2 * ear]));
  const whole = melt(0.4, mask, round);

  // The nose: a wedge from between the eyes, or one with a ball at its end.
  const [root, end] = [14.2, 8.3 - hangs];
  const wedge: Solid = (x, y, z) => {
    const t = Math.min(Math.max((root - y) / (root - end), 0), 1.2);
    const face = at(y)[1] - 0.6;
    const [half, ahead] = [bridge + (tip - bridge) * t, 0.9 + (out + 0.6 - 0.9) * t];
    // A flat back and two sides, so that one of them is light and the other dark.
    const back = half * 0.42;
    const side = ((Math.abs(x) - half) * ahead + (z - face) * (half - back)) / Math.hypot(ahead, half - back);
    return (
      Math.max(side, z - face - ahead, y - root, end - y + (face + ahead - z) * -0.28, face - 1.4 - z) * 0.8
    );
  };
  const nose = ball
    ? joined(wedge, gem([0, end + ball * 0.5, at(end)[1] + out * 0.62], [ball, ball * 0.9, ball]))
    : wedge;

  const { brows: up = 0, slant = 0, eyes: sees, turned = 0 } = now;
  /** Both eyes look to where the head looks, also when it is seen partly from the side: so there is white behind both pupils. */
  const gaze = Math.sin((turned * Math.PI) / 180);
  const pupilAt = (x: number) => (x < 0 ? -1 : 1) * (apart - 0.5 * (1 - Math.abs(gaze))) + gaze * 0.66;
  const wider = sees === 'wide' ? 1.16 : 1;
  const ahead = at(high)[1] - 0.25;
  const ball3 = (more: number): Solid =>
    mirrored(egg([apart, high, ahead], [w * wider + more, h * wider + more, 1.15 + more]));
  const open =
    sees === 'shut' ? -2 : sees === 'half' ? Math.min(0.12, lids - 0.15) : sees === 'wide' ? 2 : lids;
  const tilt = Math.tan(((slant * 1.1 - kind * 0.7) * Math.PI) / 180);
  /** How far a point is over the edge of the lid. */
  const overLid = (x: number, y: number) => y - high - open * h - (Math.abs(x) - apart) * tilt * 0.8;
  const raised = up * (up > 0 ? 2.1 : 1.1);
  const slanted = Math.tan(((slant * 1.7 - kind) * Math.PI) / 180);
  const line = high + h + 1.3 + raised;
  /** How far forward the face is beside the middle, where its flat front has ended. */
  const skinAt = (across: number, y: number): number => {
    const [half, front, flat] = at(y);
    return across <= flat ? front : front - ((front - SIDE) * (across - flat)) / (half - flat);
  };
  const [inner, outer] = [1.5, skull * 0.66];
  const end3 = (across: number, up: number): Vec => [across, up, skinAt(across, 14.5) + 0.55];
  const middle = (inner + outer) / 2;
  const brow = joined(
    prism(end3(inner, line - slanted * 2), end3(middle, line + 0.3), 0.78 * heavy, 0.7 * heavy, 4, [0, 1, 1]),
    prism(end3(middle, line + 0.3), end3(outer, line + slanted * 2.4), 0.7 * heavy, 0.3, 4, [0, 1, 1]),
  );
  const brows3: Solid = (x, y, z) => brow(Math.abs(x), y - (x > 0 ? askew : 0), z);
  const said = SAID[now.mouth ?? 'plain'] ?? (SAID.plain as Mouth);
  const mouthAt = lower(4.6);
  const down = build.neck - build.hip;
  const part = (id: string, colour: string, solid: Solid, more: Partial<DollPart> = {}): DollPart => ({
    id,
    head: true,
    colour,
    solid: on(head, scaled(size, solid)),
    frame: head,
    ...more,
  });
  const scaledTo =
    (drawn: (x: number, y: number, z: number) => string | undefined) => (x: number, y: number, z: number) =>
      drawn(x / size, y / size, z / size);
  return [
    {
      id: 'neck',
      colour: shade,
      shaded: inShade(shade),
      solid: on(body, prism([0, down - 9, -1.6], [0, down + 5, -1.4], 5.2 * thick, 4.8 * thick, 6)),
    },
    part('head', skin, whole, {
      one: 'face',
      shaded: shade,
      folds: 2.4,
      drawn: scaledTo((x, y, z) => {
        const across = Math.abs(x);
        if (z < 2.6) return undefined;
        const word = z > 4 ? said(across / broad, y - mouthAt) : undefined;
        if (word === 'lips') return lips;
        if (word) return word;
        if (lines) {
          // Only on the front of the face: on the side of it the same line would go back to the ear.
          const onFront = z > at(y)[1] - 1.3;
          if (
            onFront &&
            Math.abs(across - tip - 1.1 - (end - y) * 0.34) < 0.2 &&
            y < end + 0.4 &&
            y > mouthAt - 0.6
          )
            return lines;
          const bag = high - h * wider - 0.9 + 0.1 * (across - apart) ** 2;
          if (Math.abs(y - bag) < 0.24 && Math.abs(across - apart) < w * 0.9) return lines;
        }
        if (blush && Math.abs(across - 5.4) + Math.abs(y - 8) * 1.1 < 2.1) return blush;
        return undefined;
      }),
    }),
    part('ears', skin, earing, {
      one: 'face',
      shaded: shade,
      drawn: scaledTo((_x, y, z) =>
        Math.hypot((y - 10.9) / 1.9, (z + 0.6) / 1.2) < ear ? shade : undefined,
      ),
    }),
    part('nose', red, nose, { one: 'face', folds: 9, shaded: mixedOf(red, skin, shade) }),
    part('eyes', '#fffdf6', ball3(0), {
      folds: 9,
      drawn: scaledTo((x, y) =>
        Math.hypot(x - pupilAt(x), (y - high + 0.15) * 0.9) < pupil ? '#1b1520' : undefined,
      ),
    }),
    ...(open < 1.5
      ? [
          part(
            'lids',
            shade,
            shared(ball3(0.42), (x, y) => -overLid(x, y)),
            {
              folds: 9,
              one: 'face',
              drawn: scaledTo((x, y) => {
                if (sees === 'shut')
                  return Math.abs(y - high + h * 0.42 - 0.16 * (Math.abs(x) - apart) ** 2) < 0.36
                    ? ink
                    : undefined;
                return overLid(x, y) < 0.62 ? ink : undefined;
              }),
            },
          ),
        ]
      : []),
    ...(lashes
      ? [
          part(
            'lashes',
            ink,
            mirrored(
              joined(
                ...[0.95, 0.25].map((up) =>
                  prism(
                    end3(apart + w * 0.75, high + h * (up - 0.3)),
                    end3(apart + w * 1.5, high + h * up),
                    0.34,
                    0.08,
                    4,
                  ),
                ),
              ),
            ),
            { folds: 9 },
          ),
        ]
      : []),
    part('brows', brows, brows3, { folds: 9 }),
  ];
}

const bar =
  (wide: number, curve: number, thick = 0.3): Mouth =>
  (across, up) =>
    Math.abs(up - curve * across ** 2) < thick * (1.15 - 0.5 * (across / wide) ** 2) && across < wide
      ? 'lips'
      : undefined;
/** An open mouth with a straight edge above, the upper teeth and a tongue. */
const gapes =
  (wide: number, high: number, teeth = true): Mouth =>
  (across, up) => {
    const top = 0.9;
    const low = top - high * Math.sqrt(Math.max(1 - (across / wide) ** 2, 0));
    if (across > wide + 0.3 || up > top + 0.3 || up < low - 0.32) return undefined;
    if (across > wide || up > top || up < low) return 'lips';
    if (teeth && up > top - 0.75) return '#fffdf6';
    return up < low + high * 0.36 ? '#c8584e' : '#5a1f28';
  };
const SAID: Record<string, Mouth> = {
  plain: bar(2.9, 0.02),
  smile: bar(3.5, 0.14),
  frown: bar(3, -0.15),
  small: bar(1.7, 0.02, 0.36),
  grin: gapes(3.6, 2.6),
  a: gapes(2.7, 3.2),
  o: (across, up) => {
    const far = Math.hypot(across / 1.5, (up + 0.4) / 1.9);
    return far < 0.84 ? '#5a1f28' : far < 1.08 ? 'lips' : undefined;
  },
  e: gapes(3, 1.7),
};

/** Pieces of hair, each from its root to a point. */
export const locks = (
  bones: Bones,
  {
    colour,
    size = 1,
    at,
    id = 'locks',
  }: {
    colour: string;
    size?: number;
    id?: string;
    at: readonly (readonly [root: Vec, tip: Vec, thick: number])[];
  },
): DollPart =>
  onHead(
    bones,
    size,
    id,
    colour,
    joined(...at.map(([a, b, thick]) => prism(a, b, thick, 0.15, 4, [0, 1, 1]))),
    { folds: 1.4, one: 'hair' },
  );

/** A moustache in two pieces with sharp ends. `up` turns them up, and less than 0 lets them hang. */
export const cutMoustache = (
  bones: Bones,
  {
    colour,
    size = 1,
    wide = 5,
    up = 0,
    thick = 1.6,
    at = [6.6, 10],
  }: {
    colour: string;
    size?: number;
    wide?: number;
    up?: number;
    thick?: number;
    at?: readonly [high: number, ahead: number];
  },
): DollPart => {
  const [high, ahead] = at;
  const middle: Vec = [wide * 0.5, high - 0.6 + Math.min(up, 0) * 0.3, ahead - 0.9];
  return onHead(
    bones,
    size,
    'moustache',
    colour,
    mirrored(
      joined(
        prism([0, high + 0.2, ahead], middle, thick * 0.8, thick, 4, [0, 1, 1]),
        prism(middle, [wide, high + up, ahead - 2.4 - wide * 0.14], thick, 0.15, 4, [0, 1, 1]),
      ),
    ),
    { folds: 2 },
  );
};

/** Large hands with three fingers and a thumb, in flat pieces. `points` is the arm whose hand has one finger out and the others shut. */
export function cutHands(
  { arms }: Bones,
  {
    colour,
    shade = inShade(colour),
    size = 1.2,
    points,
  }: { colour: string; shade?: string; size?: number; points?: 0 | 1 },
): DollPart[] {
  const finger = (across: number, far: number): Solid =>
    joined(
      prism([0, 5.4, across], [0.8, 9.4 + far, across * 1.06], 1.34, 1.24, 4, [1, 0, 1]),
      prism([0.8, 9.4 + far, across * 1.06], [2.2, 12 + far, across], 1.24, 0.8, 4, [1, 0, 1]),
    );
  const hand = joined(
    gem([0, 3.4, 0], [1.9, 4.6, 3.5]),
    finger(2.2, 0),
    finger(-0.1, 0.8),
    finger(-2.3, -0.3),
    prism([0.2, 1.4, 2.6], [1, 5.6, 5.6], 1.5, 1.3, 4, [1, 0, 1]),
    prism([1, 5.6, 5.6], [1.6, 8.6, 5.4], 1.3, 0.8, 4, [1, 0, 1]),
  );
  /** A finger that is shut: its knuckle stands out, and its end lies in the palm. */
  const shut = (across: number): Solid =>
    joined(
      prism([0, 5, across], [-0.6, 8, across], 1.4, 1.35, 4, [1, 0, 1]),
      prism([-0.6, 8, across], [2.8, 6.4, across], 1.3, 1.1, 4, [1, 0, 1]),
    );
  const pointing = joined(
    gem([0, 3.4, 0], [1.9, 4.6, 3.5]),
    finger(2.2, 1.6),
    shut(-0.1),
    shut(-2.3),
    prism([0.8, 1.6, 2.4], [3, 5.4, 2.2], 1.5, 1.1, 4, [1, 0, 1]),
  );
  return pairOf((i, side, name): DollPart => {
    const { bend, end, hand: way, palm } = arms[i];
    const flat = unit(minus(palm, times(way, dot(palm, way))));
    const frame: Frame = {
      at: plus(end, unit(minus(end, bend)), 1.6),
      turn: [flat, way, times(cross(way, flat), -side)],
    };
    return {
      id: `${name}-hand`,
      one: `${name}-skin`,
      colour,
      shaded: shade,
      solid: on(frame, scaled(size, i === points ? pointing : hand)),
      frame,
      folds: 1.1,
    };
  }) as unknown as DollPart[];
}
