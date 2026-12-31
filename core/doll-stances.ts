/**
 * How people sit and stand who are only looking on. `by` is how large somebody is against a grown-up of 172 centimetres.
 * `sitsOnTheGround` in `doll.ts` is for somebody who leans back in the grass and does something.
 */
import type { Build, Stance } from './doll';
import type { Vec } from './solid';

/** Knees up, and both arms round them. */
export const hugsTheKnees = (by: number): Stance => ({
  hips: [0, 10 * by, -14 * by],
  lean: 10,
  nod: -6,
  look: -10,
  ankles: [
    [-10 * by, 8 * by, 30 * by],
    [10 * by, 8 * by, 32 * by],
  ],
  knees: [
    [-0.25, 1, 0.1],
    [0.25, 1, 0.1],
  ],
  arms: [
    { wrist: [-8 * by, 36 * by, 32 * by], elbow: [-1, -0.4, 0] },
    { wrist: [8 * by, 33 * by, 33 * by], elbow: [1, -0.4, 0] },
  ],
  cloth: 1,
});
/** Legs stretched out ahead under a wide skirt, and the hands in the lap. `hand` puts the right one somewhere else. */
export const sitsInSkirts = (by: number, hand?: Vec): Stance => ({
  hips: [0, 11 * by, -16 * by],
  lean: -2,
  nod: 0,
  look: -10,
  ankles: [
    [-7 * by, 7 * by, 46 * by],
    [9 * by, 7 * by, 50 * by],
  ],
  toes: [55, 60],
  knees: [
    [-0.1, 1, 0],
    [0.1, 1, 0],
  ],
  arms: [
    { wrist: hand ?? [-5 * by, 33 * by, 14 * by], elbow: [-1, -0.7, -0.4] },
    { wrist: [7 * by, 32 * by, 17 * by], elbow: [1, -0.7, -0.4] },
  ],
  cloth: 1,
});
/** On their feet: with both arms in the air, clapping, or with a fist before the chest. */
export type Glad = 'both' | 'one' | 'claps' | 'fist';
const UP: Vec = [0, 1, 0];
export const cheers = (build: Build, how: Glad): Stance => {
  const by = build.tall / 172;
  const at = (x: number, y: number, z: number): Vec => [x * by, y * by, z * by];
  const raised = (side: -1 | 1, wide: number, high: number) => ({
    wrist: at(side * wide, high, 9),
    elbow: [side, -0.2, 0.2] as Vec,
    hand: [
      [side * 0.2, 1, 0],
      [side * -0.2, 0, 1],
    ] as [Vec, Vec],
  });
  const arms: Record<Glad, Stance['arms']> = {
    both: [raised(-1, 28, 186), raised(1, 25, 190)],
    one: [raised(-1, 26, 188), [6, 24, 9]],
    claps: [
      {
        wrist: at(-5, 122, 25),
        elbow: [-1, -0.8, 0],
        hand: [
          [0.25, 0.9, 0.35],
          [1, 0, 0],
        ],
      },
      {
        wrist: at(6, 119, 26),
        elbow: [1, -0.8, 0],
        hand: [
          [-0.25, 0.9, 0.35],
          [-1, 0, 0],
        ],
      },
    ],
    fist: [{ wrist: at(-17, 132, 27), elbow: [-0.7, -1, 0], hand: [UP, [1, 0, 0]] }, [10, 34, 10]],
  };
  return {
    ankles: [
      [-9 * by, build.ankle, 0],
      [9 * by, build.ankle, 2],
    ],
    outwards: [-10, 10],
    lean: -3,
    nod: -8,
    look: -10,
    arms: arms[how],
  };
};
