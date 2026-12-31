import { type Bones, type DollPart, lying, pairOf } from './doll';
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
  on,
  plus,
  type Solid,
  shared,
  times,
  unit,
  type Vec,
} from './solid';

/** Plain steel for a rider or a soldier, what is worn over it, and what a closed hand holds. */

export interface Steel {
  steel: string;
  darker: string;
  leather: string;
  /** Leather boots to the ankle, instead of shoes of steel. */
  boots?: string;
}

/** Arms in plain steel: a cap on the shoulder, a round plate on the elbow, and a leather cuff over the wrist. */
export function steelArms({ arms, body }: Bones, { steel, leather }: Steel): DollPart[] {
  return pairOf((i, side, name): DollPart[] => {
    const { from: shoulder, bend, end } = arms[i];
    const [one, two] = [unit(minus(bend, shoulder)), unit(minus(end, bend))];
    const cap = melt(1.5, egg([0, 0, 0], [7.2, 7, 7.4]), egg([side * 1.4, -4.4, 0], [6.6, 5, 6.8]));
    // The plate on the shoulder goes along with an arm that is lifted, and stays over it.
    const hung = lying(shoulder, plus(shoulder, unit(plus(times(body.turn[1], -0.12), one))), body.turn[2]);
    const outwards = unit(plus([side, 0, 0], times(one, -dot([side, 0, 0], one))));
    const elbow = lying(plus(bend, one, -1), plus(bend, one), outwards);
    const back = plus(end, two, -6.5);
    return [
      {
        id: `${name}-arm`,
        colour: steel,
        solid: joined(cone(shoulder, bend, 5.2, 4.7), cone(bend, back, 4.8, 4.3)),
      },
      { id: `${name}-shoulder`, colour: steel, solid: on({ at: shoulder, turn: hung }, cap) },
      {
        id: `${name}-elbow`,
        colour: steel,
        solid: on({ at: plus(bend, outwards, 2.6), turn: elbow }, egg([0, 0, 0], [5.2, 5.2, 3.6])),
      },
      {
        id: `${name}-cuff`,
        colour: leather,
        solid: shared(
          cone(plus(end, two, -12), plus(end, two, 6), 5, 3.9),
          behind(plus(end, two, 1.6), two),
          behind(plus(end, two, -6.8), times(two, -1)),
        ),
      },
    ];
  }).flat();
}

/** Legs in plain steel with a round plate on each knee, in shoes of steel or in boots. */
export function steelLegs(
  { build: { ankle: sole }, legs }: Bones,
  { steel, darker, boots }: Steel,
): DollPart[] {
  return pairOf((i, _, leg): DollPart[] => {
    const { from: hip, bend: knee, end: ankle, foot } = legs[i];
    const [thigh, down] = [unit(minus(knee, hip)), unit(minus(ankle, knee))];
    const back = times(foot.turn[2], -1);
    const ahead = unit(minus(times(back, -1), times(down, dot(times(back, -1), down))));
    const plate = lying(plus(knee, thigh, -1), plus(knee, down), ahead);
    const calf = plus(plus(knee, down, 15), back, 1.1);
    const shaft = cone(plus(ankle, back, 0.8), plus(plus(ankle, back, 0.8), down, -10), 4.9, 5.4);
    const shoe = melt(
      2.6,
      shared(shaft, behind(plus(ankle, down, -7), times(down, -1))),
      on(foot, cone([0, -4.2, -1.6], [0, -5.2, 12.6], 5, 4.4)),
    );
    return [
      { id: `${leg}-thigh`, leg, colour: steel, solid: cone(plus(hip, thigh, 2), knee, 8.1, 6.1) },
      {
        id: `${leg}-shin`,
        leg,
        colour: steel,
        solid: joined(cone(knee, calf, 5.7, 5.9), cone(calf, plus(ankle, back, 0.6), 5.9, 4.3)),
      },
      {
        id: `${leg}-knee`,
        leg,
        colour: steel,
        solid: on({ at: plus(knee, ahead, 4), turn: plate }, egg([0, 0, 0], [6, 6.2, 3.8])),
      },
      {
        id: `${leg}-boot`,
        leg,
        colour: boots ?? darker,
        solid: shared(
          shoe,
          on(foot, (_x, y) => -(y + sole)),
        ),
      },
    ];
  }).flat();
}

export interface Tabard {
  colour: string;
  reach?: number;
  half?: number;
  belt: string;
  buckle: string;
  list?: { colour: string; ink: string };
  /** A line down the middle of it, in this colour. */
  seam?: string;
}

/** A steel coat, and a plain tabard over it that is open at the sides and held by a belt. */
export function tabard(
  { build, body, legs, stance, sits }: Bones,
  { steel, darker }: Steel,
  look: Tabard,
): DollPart[] {
  const { reach = 24, half = 10.7 } = look;
  const [neck, shoulder] = [build.neck - build.hip, build.shoulder - build.hip];
  const flat = 0.72;
  const sloping = cone([0, neck - 6.6, -1], [build.shoulders - 2, shoulder - 0.6, -0.6], 6, 5.4);
  const chest = cone([0, 38, 0.8], [0, 19, 0], 13.6, 12.2);
  const belly = cone([0, 19, 0], [0, 0, 0], 12.2, 13.4);
  const trunk: Solid = (x, y, z) =>
    melted(Math.min(chest(x, y, z / flat), belly(x, y, z / flat)) * flat, sloping(Math.abs(x), y, z), 3);
  const coat = on(body, trunk);
  const follows = stance.cloth ?? 0.5;
  const falls: Vec = sits ? times(body.turn[1], -1) : [0, -1, 0];
  const thighs = pairOf((i) => unit(minus(legs[i].bend, legs[i].from)));
  const ways = pairOf((i) => (sits ? thighs[i] : unit(plus(times(thighs[i], follows), falls, 1 - follows))));
  const hips = pairOf((i) => legs[i].from);
  const hems = pairOf((i) => plus(hips[i], ways[i], reach));
  const skirt: Solid[] = [];
  for (const t of [0.1, 0.4, 0.7, 1, 1.3])
    for (const i of [0, 1] as const)
      skirt.push(
        cone(
          between(hips[i], hems[i], t),
          plus(hips[i], thighs[i], reach * Math.min(t, 1.15)),
          8.8 + 1.2 * t,
          8.9,
        ),
      );
  for (const t of [0.1, 0.35, 0.6, 0.85, 1.1, 1.3])
    skirt.push(cone(between(hips[0], hems[0], t), between(hips[1], hems[1], t), 8.8 + 1.2 * t));
  const whole = melt(2.5, (x, y, z) => coat(x, y, z) - 0.8, ...skirt);
  const end: Solid = (x, y, z) => {
    const w = Math.min(Math.max((x - body.at[0] + 10) / 20, 0), 1);
    const at = between(hems[0], hems[1], w);
    const way = unit(between(ways[0], ways[1], w));
    return (x - at[0]) * way[0] + (y - at[1]) * way[1] + (z - at[2]) * way[2];
  };
  const inBody = (test: Solid): Solid => on(body, test);
  const cloth: Solid = (x, y, z) => {
    const far = whole(x, y, z);
    if (!sits) return Math.max(far, -(far + 1.1), end(x, y, z));
    // The end of it is in the lap: nothing is cut from it above the belt.
    return dot(minus([x, y, z], body.at), body.turn[1]) > 11 ? far : Math.max(far, z - body.at[2] - 21);
  };
  // Whoever sits has it over both thighs, and sits on the other half of it.
  const open: Solid = sits
    ? joined(
        inBody((x, y, z) => Math.max(Math.abs(x) - half, 5 - y, trunk(x, y, z) - 1)),
        (x, y, z) => {
          // In the lap it lies on the thighs and between them, down to the middle of their sides.
          const w = Math.min(Math.max((x - body.at[0] + 10) / 20, 0), 1);
          const [a, b] = [between(hips[0], hips[1], w), between(hems[0], hems[1], w)];
          const t = Math.min(Math.max((z - a[2]) / Math.max(b[2] - a[2], 1), 0), 1.4);
          return Math.max(
            (a[1] + (b[1] - a[1]) * t - 2.5 - y) * 0.8,
            dot(minus([x, y, z], body.at), body.turn[1]) - 10.4,
            x - half,
            -2 - x,
            (y - legs[1].from[1] - 14 + Math.max(z - body.at[2] - 5, 0) ** 2 * 0.045) * 0.75,
          );
        },
      )
    : inBody((x, y) => Math.abs(x) - half - Math.max(-y, 0) * 0.05);
  const panels = shared(
    cloth,
    open,
    inBody((x, y, z) => 4.4 - Math.hypot(x / 1.5, y - neck + 2, Math.max(4 - z, 0))),
  );
  const HIGH = 13;
  const ring = shared(
    (x, y, z) => coat(x, y, z) - 1.35,
    inBody((_x, y) => Math.abs(y - HIGH) - 2.2),
  );
  /** The place on the cloth in front of a point of the body, and so far out of it. */
  const before = (x: number, y: number, more: number): Vec => {
    for (let z = 4; z < 40; z += 0.2) if (trunk(x, y, z) - 0.8 > more) return [x, y, z];
    return [x, y, 14];
  };
  const hung = (x: number, y: number, more: number): Frame => {
    const [a, b, c] = [before(x, y, more), before(x + 1.5, y, more), before(x - 1.5, y, more)];
    const left = unit(minus(b, c));
    const turn = [left, [0, 1, 0], cross(left, [0, 1, 0])] as const;
    return {
      at: from(body, a),
      turn: turn.map((way) => minus(from(body, way as Vec), body.at)) as unknown as Frame['turn'],
    };
  };
  const buckle = hung(0, HIGH, 1);
  const paper = hung(-6.4, HIGH + 7.2, 0.2);
  return [
    {
      id: 'coat',
      colour: darker,
      solid: shared(
        coat,
        inBody((_x, y) => (sits ? 1 : -5) - y),
      ),
    },
    {
      id: 'tabard',
      colour: look.colour,
      solid: panels,
      folds: sits ? 7 : 99,
      frame: body,
      drawn: (x, _y, z) => (z > 0 && Math.abs(x) < 0.25 ? look.seam : undefined),
    },
    { id: 'belt', colour: look.belt, solid: ring },
    {
      id: 'buckle',
      colour: look.buckle,
      solid: on(buckle, block([2.9, 3, 0.7], 0.3)),
      frame: buckle,
      drawn: (x, y) => (Math.abs(x) < 1.5 && Math.abs(y) < 1.6 ? look.belt : undefined),
    },
    ...(look.list
      ? [
          {
            id: 'list',
            colour: look.list.colour,
            solid: on(paper, block([3.1, 5.2, 0.3], 0.1)),
            frame: paper,
            drawn: (x: number, y: number) =>
              Math.abs(x) < 2.1 && [3.4, 2, 0.6].some((at) => Math.abs(y - at) < 0.16)
                ? look.list?.ink
                : undefined,
          } satisfies DollPart,
        ]
      : []),
    {
      id: 'gorget',
      colour: steel,
      solid: inBody(
        shared(
          cone([0, neck - 9, -1.4], [0, neck + 4, -0.8], 8.6, 6),
          (_x, y) => y - neck + 1.2,
          (_x, y) => neck - 7.5 - y,
        ),
      ),
    },
  ];
}

/** A closed hand round something: `grip` is the way along what it holds. */
export function fist(
  { arms }: Bones,
  side: 0 | 1,
  grip: Vec,
  { colour, size = 1, lines = '#4a3a30' }: { colour: string; size?: number; lines?: string },
): { part: DollPart; at: Vec } {
  const { bend, end } = arms[side];
  const ahead = unit(minus(end, bend));
  const y = unit(grip);
  const z = unit(minus(ahead, times(y, dot(ahead, y))));
  const x = cross(y, z);
  const at = plus(end, ahead, 5.4 * size);
  const frame: Frame = { at, turn: [x, y, z] };
  const inner = side === 0 ? 1 : -1;
  const hand = melt(
    1,
    block([2.7, 4.3, 3.6], 2.2),
    cone([0, 0, -5], [0, 0, -1], 2.6, 3),
    cone([inner * 2.6, 3.4, -2], [inner * 0.4, 4.2, 3], 1.25, 1.05),
  );
  return {
    at,
    part: {
      id: `${side ? 'left' : 'right'}-hand`,
      colour,
      frame,
      solid: on(frame, (px, py, pz) => size * hand(px / size, py / size, pz / size)),
      // The fingers lie next to each other round it.
      drawn: (_x, py, pz) =>
        pz > -0.6 * size && [-2.1, 0, 2.1].some((line) => Math.abs(py / size - line) < 0.13)
          ? lines
          : undefined,
    },
  };
}

/** A long spear with a steel point and a small pennant, held at `at`. */
export function spear(
  at: Vec,
  way: Vec,
  {
    wood,
    steel,
    flag,
    behind = 72,
    before = 128,
  }: { wood: string; steel: string; flag: string; behind?: number; before?: number },
): DollPart[] {
  const y = unit(way);
  // The pennant hangs from the shaft, away from where the horse goes.
  const back = unit(minus([0, -0.25, -1], times(y, dot([0, -0.25, -1], y))));
  const x = cross(y, back);
  const tip: Frame = { at: plus(at, y, before), turn: [x, y, back] };
  const cloth: Solid = shared(
    (px) => Math.abs(px) - 0.5,
    (_x, py, pz) => (Math.abs(py + 9) - 7 + pz * 0.3) * 0.9,
    (_x, _y, pz) => -pz,
    (_x, _y, pz) => pz - 21,
  );
  return [
    { id: 'spear', colour: wood, solid: cone(plus(at, y, -behind), plus(at, y, before), 1.7) },
    { id: 'pennant', colour: flag, solid: on(tip, cloth) },
    {
      id: 'point',
      colour: steel,
      solid: on(tip, joined(egg([0, 10, 0], [3, 11, 1.3]), cone([0, -1, 0], [0, 4, 0], 2.1, 1.6))),
    },
  ];
}
