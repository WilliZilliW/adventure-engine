import type { Feeling } from './person';
import {
  both,
  bowed,
  cross,
  dot,
  type Frame,
  from,
  long,
  minus,
  out,
  plus,
  type Solid,
  swung,
  type Turn,
  times,
  unit,
  type Vec,
} from './solid';

/**
 * A doll with a body, which shows a painter every position of somebody. All the pictures come out of the same doll, so a
 * pocket stays on its hip and a leg keeps its length, whatever the doll does and from wherever it is looked at. Drawings
 * that are put together out of flat parts do not do that: see `docs/art.md`.
 *
 * Here are its bones and how it stands, walks and sits. What it wears is in `doll-wear.ts`, and `doll-look.ts` looks at it.
 * Everything is told in centimetres: x to its left, y up, and z to where it looks. The ground is at 0.
 */

/** How somebody is built. Heights are measured while standing, and widths from the middle. */
export interface Build {
  tall: number;
  hip: number;
  knee: number;
  ankle: number;
  /** How far apart the legs are. */
  hips: number;
  shoulder: number;
  shoulders: number;
  /** Where the head turns on the neck. */
  neck: number;
  /** From the shoulder to the elbow, and from there to the wrist. */
  upper: number;
  fore: number;
}

/** A child of about ten years, slim and with long legs. Measured on a finished painting. */
export const CHILD: Build = {
  tall: 140,
  hip: 71,
  knee: 40,
  ankle: 7,
  hips: 7,
  shoulder: 104.6,
  shoulders: 10,
  neck: 114,
  upper: 21.5,
  fore: 18,
};

/** One for each side, the right one first: most people do things with that one. */
export type Pair<One> = readonly [right: One, left: One];
export const SIDES = ['right', 'left'] as const;
/** One thing for each side: the name of the part gets `right` or `left` before it, and `side` is where that is across. */
export const pairOf = <One>(of: (i: 0 | 1, side: -1 | 1, name: 'right' | 'left') => One): Pair<One> => [
  of(0, -1, SIDES[0]),
  of(1, 1, SIDES[1]),
];

/** An arm that hangs or swings: how far the two halves of it go ahead, in degrees, and how far it stands away from the body. */
export type Swing = readonly [upper: number, fore: number, wide: number];
/** A hand that is put somewhere: where the wrist is, and to where the elbow points. */
export interface Put {
  wrist: Vec;
  elbow: Vec;
  /** To where the fingers point, and to where the palm looks. As the arm goes without this. */
  hand?: Pair<Vec>;
}

/** One position. */
export interface Stance {
  /** Where the middle of the hips is. Over the middle of the ground, as high as it stands, without this. */
  hips?: Vec;
  /** How far the body leans forward, in degrees. */
  lean?: number;
  /** How far the head is turned to its left, and how far it is bowed. */
  look?: number;
  nod?: number;
  ankles: Pair<Vec>;
  /** How far the toes are turned up, and how far outwards. */
  toes?: Pair<number>;
  outwards?: Pair<number>;
  /** To where the knees point. Ahead without this. */
  knees?: Pair<Vec>;
  arms: Pair<Swing | Put>;
  /** How far a skirt or a smock follows the thighs, 0 to 1. The rest of it hangs down. */
  cloth?: number;
}

/** The bones of one limb: where it begins, bends and ends, and how the foot or the hand is turned. */
export interface Limb {
  from: Vec;
  bend: Vec;
  end: Vec;
}
export interface Leg extends Limb {
  foot: Frame;
}
export interface Arm extends Limb {
  /** To where the fingers point, and to where the palm looks. */
  hand: Vec;
  palm: Vec;
}

export interface Bones {
  build: Build;
  stance: Stance;
  /** The body, with its hips where the frame is. */
  body: Frame;
  /** The head, with the joint of the neck where the frame is. */
  head: Frame;
  legs: Pair<Leg>;
  arms: Pair<Arm>;
  /** Whether the thighs lie, so that a skirt lies on them. */
  sits: boolean;
}

/** The knee or the elbow between two points. It goes to where `pole` points, and the end comes as near as the limb is long. */
export function bent(a: Vec, b: Vec, one: number, two: number, pole: Vec): [bend: Vec, end: Vec] {
  const most = one + two - 0.05;
  const way = minus(b, a);
  const end = long(way) > most ? plus(a, unit(way), most) : b;
  const [far, along] = [long(minus(end, a)), unit(way)];
  const ahead = (one * one - two * two + far * far) / (2 * far);
  const aside = Math.sqrt(Math.max(one * one - ahead * ahead, 0));
  const side = unit(minus(pole, times(along, dot(pole, along))));
  return [plus(plus(a, along, ahead), side, aside), end];
}

const each = <From, To>(
  [right, left]: Pair<From>,
  change: (one: From, side: -1 | 1, i: 0 | 1) => To,
): Pair<To> => [change(right, -1, 0), change(left, 1, 1)];
const isPut = (arm: Swing | Put): arm is Put => 'wrist' in arm;

/** Where every bone is in a position. */
export function bonesOf(build: Build, stance: Stance): Bones {
  const { hips = [0, build.hip, 0], lean = 0, look = 0, nod = 0, toes = [0, 0], outwards = [0, 0] } = stance;
  const { knees = [AHEAD, AHEAD] } = stance;
  const [thigh, shin] = [build.hip - build.knee, build.knee - build.ankle];
  const body: Frame = { at: hips, turn: bowed(lean) };
  const legs = each(stance.ankles, (ankle, side, i): Leg => {
    const hip = plus(hips, [side * build.hips, 0, 0]);
    const [bend, end] = bent(hip, ankle, thigh, shin, knees[i]);
    return { from: hip, bend, end, foot: { at: end, turn: both(swung(outwards[i]), bowed(-toes[i])) } };
  });
  const arms = each(stance.arms, (arm, side): Arm => {
    const shoulder = from(body, [side * build.shoulders, build.shoulder - build.hip, -0.5]);
    /**
     * The thumb of an arm that hangs looks ahead and a little inwards. If it looked straight ahead, whoever is turned partly
     * to us would show us only the edge of the farther hand, and that is painted as one long finger.
     */
    const inwards: Vec = [side * -0.15, 0, -0.99];
    if (isPut(arm)) {
      const [bend, end] = bent(shoulder, arm.wrist, build.upper, build.fore, arm.elbow);
      const [hand, palm] = arm.hand ?? [minus(end, bend), inwards];
      return { from: shoulder, bend, end, hand: unit(hand), palm };
    }
    const [upper, fore, wide] = arm.map((degrees) => (degrees * Math.PI) / 180) as [number, number, number];
    const towards = (angle: number): Vec => [side * Math.sin(wide), -Math.cos(angle), Math.sin(angle)];
    const bend = plus(shoulder, unit(towards(upper)), build.upper);
    const end = plus(bend, unit(minus(towards(fore), [side * 0.07, 0, 0])), build.fore);
    return { from: shoulder, bend, end, hand: unit(minus(end, bend)), palm: inwards };
  });
  return {
    build,
    stance,
    body,
    head: {
      at: from(body, [0, build.neck - build.hip, -0.5]),
      turn: both(body.turn, both(swung(look), bowed(nod))),
    },
    legs,
    arms,
    sits: unit(minus(legs[0].bend, legs[0].from))[1] > -0.3,
  };
}
const AHEAD: Vec = [0, 0, 1];

/** Something with a colour that a doll is made of. */
export interface DollPart {
  id: string;
  /** `#c4a165` */
  colour: string;
  solid: Solid;
  /** What is drawn on it, such as buttons and a seam. A colour for a point, as seen from `frame`, or nothing. */
  drawn?: (x: number, y: number, z: number) => string | undefined;
  frame?: Frame;
  /** It turns with the head. */
  head?: true;
  /** Which leg it is on. Seen from the side the farther one is drawn darker: two legs of one colour do not tell which is in front. */
  leg?: 'right' | 'left';
  /** An edge is drawn inside of it where one place lies so much farther away than the next. */
  folds?: number;
  /** The part that it is sewn on. Where a fold of that comes before it only a narrow strip would be left, and that goes to the cloth. */
  sewnOn?: string;
  /** Parts with the same word here are one skin or one cloth: no line is drawn where they meet. */
  one?: string;
  /** Its colour in the shade, where `shade` of the looking is not enough: skin in a blue shade looks dead. */
  shaded?: string;
}

/** A doll in one position. */
export interface Doll {
  bones: Bones;
  parts: DollPart[];
}

/** Somebody: how they are built, and what they are made of in any position. */
export interface DollOf {
  build: Build;
  /** So many degrees more the arms stand away from the body, for whoever wears a wide skirt or is broad. */
  arms?: number;
  /** How long the steps are: 1 without a word, and less in a long skirt. */
  steps?: number;
  dressed: (bones: Bones, face: Feeling) => DollPart[];
}

export const posed = ({ build, arms = 0, dressed }: DollOf, stance: Stance, face: Feeling = {}): Doll => {
  // A hand that is put somewhere stays there.
  const away = (arm: Swing | Put): Swing | Put => (isPut(arm) ? arm : [arm[0], arm[1], arm[2] + arms]);
  const bones = bonesOf(build, { ...stance, arms: [away(stance.arms[0]), away(stance.arms[1])] });
  return { bones, parts: dressed(bones, face) };
};

/** Standing with both arms down. */
export const stands = ({ hips, ankle }: Build): Stance => ({
  ankles: [
    [-hips * 0.94, ankle, 0],
    [hips * 0.94, ankle, 0],
  ],
  arms: [
    [2, 8, 7.5],
    [2, 8, 7.5],
  ],
  outwards: [-6, 6],
});

/** One foot in a step: how far ahead, how far the toes are turned down, and how high. */
type Foot = readonly [ahead: number, down: number, up: number];
/**
 * The first half of a walk, in four steps: the right foot, the left one, the right arm and the left one, and how much lower
 * the hips are. In the other half the sides change. Told for legs of 64 centimetres.
 */
const STEPS: [right: Foot, left: Foot, arm: [number, number], other: [number, number], low: number][] = [
  [[22, -16, 0], [-14, 24, 0], [-22, -14], [18, 40], 2.7],
  [[12, 0, 0], [-18.5, 40, 1.5], [-18, -12], [12, 34], 1.7],
  [[2.5, 0, 0], [-4.5, 14, 5], [-4, 6], [-2, 14], 0.7],
  [[-7.5, 0, 0], [18.5, -15, 3], [12, 28], [-15, -5], 0.3],
];
/** How many positions a walk has. */
export const WALK = 8;

/**
 * One of the eight positions of a walk, from 0. It begins with the right foot ahead. `longer` is how much longer the step is
 * than it would be seen from the side: whoever is turned towards us goes partly towards us, and that looks shorter.
 */
export function walks(build: Build, step: number, { longer = 1.25, wide = 3.2 } = {}): Stance {
  const at = ((step % WALK) + WALK) % WALK;
  const [one, other, arm, otherArm, low] = STEPS[at % 4] as (typeof STEPS)[number];
  const swap = at >= 4;
  const size = (build.hip - build.ankle) / 64;
  const foot = (side: -1 | 1, [ahead, down, up]: Foot): Vec => {
    // It rolls over the ball of the foot, or over the heel.
    const pivot: Vec = [0, -build.ankle, (down > 0 ? 8 : -5) * size];
    const ground: Vec = [side * wide * size, up * size, ahead * longer * size];
    return minus(plus(plus(ground, [0, build.ankle, 0]), pivot), out(bowed(down), pivot));
  };
  const steps = swap ? ([other, one] as const) : ([one, other] as const);
  const arms = swap ? ([otherArm, arm] as const) : ([arm, otherArm] as const);
  const ankles = each(steps, (mine, side) => foot(side, mine));
  const reach = build.hip - build.ankle - 0.5;
  // As high as both legs reach.
  const high = Math.min(
    build.hip - low * size,
    ...each(ankles, ([x, y, z], side) => y + Math.sqrt(reach ** 2 - z ** 2 - (x - side * build.hips) ** 2)),
  );
  return {
    ankles,
    toes: each(steps, ([, down]) => -down),
    arms: each(arms, ([upper, fore]): Swing => [upper, fore, 9]),
    hips: [0, high, 0],
    lean: 2.5,
    nod: -2,
    cloth: 0.4,
    outwards: [-4, 4],
  };
}

/**
 * Sitting in the grass: leaning back on the left hand, the left leg stretched out, the right knee up, and the right arm
 * resting on it. Told for somebody of 140 centimetres. Both sides of the body are seen, also what is on the hip.
 */
export function sitsOnTheGround({ tall }: Build): Stance {
  const by = tall / 140;
  const at = (x: number, y: number, z: number): Vec => [x * by, y * by, z * by];
  return {
    hips: at(0, 9.5, -12),
    lean: -16,
    nod: 12,
    ankles: [at(-9, 7, 37), at(20, 6, 48)],
    toes: [0, 55],
    outwards: [-8, 12],
    knees: [
      [-0.12, 1, 0],
      [0.15, 1, 0],
    ],
    arms: [
      { wrist: at(-12, 38, 13.5), elbow: [-1, -0.15, -0.2], hand: [[0.15, -0.65, 0.75], DOWN] },
      { wrist: at(11, 4.6, -36), elbow: [0.5, 0, -1], hand: [[0.05, -0.08, -1], DOWN] },
    ],
    cloth: 1,
  };
}
const DOWN: Vec = [0, -1, 0];

/** The turn of something that lies on a line from one point to another, and looks to where `towards` points. */
export function lying(top: Vec, end: Vec, towards: Vec): Turn {
  const y = unit(minus(top, end));
  const z = unit(minus(towards, times(y, dot(towards, y))));
  return [cross(y, z), y, z];
}
