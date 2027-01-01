import { describe, expect, it } from 'vitest';
import { type DollPart, posed, stands, walks } from '../core/doll';
import { shapedBuild } from '../core/doll-cut';
import { lookedAt, type Picture } from '../core/doll-look';
import { cone, cutRound, gem, prism, type Solid, sided, type Vec } from '../core/solid';
import { broker } from './room/doll';

const REACH = { left: 90, right: 90, up: 190, down: 14 };
const inkOf = ({ data }: Picture) => data.filter((value, i) => i % 4 === 3 && value > 128).length;
/** How much a solid lies about how near it is: a ray that trusts it must never go through. */
const tooFar = (solid: Solid): number => {
  let worst = 0;
  const near: Vec = [0.4, 0.3, -0.5];
  for (let x = -12; x <= 12; x += 2)
    for (let y = -12; y <= 12; y += 2)
      for (let z = -12; z <= 12; z += 2)
        worst = Math.max(
          worst,
          Math.abs(solid(x + near[0], y + near[1], z + near[2]) - solid(x, y, z)) / Math.hypot(...near),
        );
  return worst;
};

describe('solids cut with a knife', () => {
  it('have flat sides and sharp edges', () => {
    const eight = sided(8);
    expect(eight(0, 5)).toBeCloseTo(5);
    // Between two sides the edge is farther out than the side.
    const [across, ahead] = [Math.sin(Math.PI / 8) * 5, Math.cos(Math.PI / 8) * 5];
    expect(eight(across, ahead)).toBeLessThan(5);
    expect(eight(across, ahead)).toBeCloseTo(5 * Math.cos(Math.PI / 8));
  });

  it('are as large as they are told, and filled', () => {
    const stone = gem([0, 0, 0], [6, 9, 4]);
    expect(stone(0, 0, 0)).toBeLessThan(0);
    for (const at of [
      [6, 0, 0],
      [0, 9, 0],
      [0, 0, 4],
    ] as Vec[])
      expect(stone(...at)).toBeCloseTo(0);
    const limb = prism([0, 0, 0], [0, 20, 0], 4, 2, 4);
    expect(limb(0, 10, 2.9)).toBeLessThan(0);
    expect(limb(0, 10, 3.1)).toBeGreaterThan(0);
    expect(limb(0, 10, -3.1)).toBeGreaterThan(0);
  });

  it('never tell that they are farther away than they are', () => {
    for (const solid of [
      gem([0, 0, 0], [6, 9, 4]),
      prism([0, -8, 0], [2, 8, 1], 4, 3, 5),
      cutRound(8, cone([0, -8, 0], [0, 8, 0], 6, 4)),
    ])
      expect(tooFar(solid)).toBeLessThan(1.35);
  });
});

describe('somebody cut out of paper', () => {
  const { build } = broker;
  it('has the height, the legs and the head that were asked for', () => {
    const made = shapedBuild({ tall: 170, head: 2, legs: 60, shoulders: 13 });
    expect(made.tall).toBe(170);
    expect(made.hip).toBe(60);
    expect(made.tall - made.neck).toBeCloseTo(2 * 24.6);
    expect(made.knee).toBeLessThan(made.hip);
    expect(made.shoulder).toBeLessThan(made.neck);
    // With both arms down the hands are above the knees and below the hips.
    const hand = made.shoulder - made.upper - made.fore;
    expect(hand).toBeLessThan(made.hip + 8);
    expect(hand).toBeGreaterThan(made.knee);
  });

  it('has every part once, and all of them are seen while he stands and walks', () => {
    for (const stance of [stands(build), walks(build, 2)]) {
      const { parts } = posed(broker, stance);
      const names = parts.map(({ id }: DollPart) => id);
      expect(new Set(names).size).toBe(names.length);
      const { parts: seen } = lookedAt(posed(broker, stance), { turned: 40, scale: 1.6, reach: REACH });
      const missing = ['nose', 'eyes', 'brows', 'moustache', 'crown'].filter(
        (id) => ![...names].includes(id) || ![...seen.keys()].includes(id),
      );
      expect(missing, names.join()).toEqual([]);
      expect(inkOf([...seen.values()][0] as Picture)).toBeGreaterThan(0);
    }
    // A doll is drawn for it, as in `doll.test.ts`, and that takes long on a computer that has other work.
  }, 30_000);

  it('gets darker where it looks away from the light, and nothing else changes', () => {
    const doll = posed(broker, stands(build));
    const how = { turned: 40, scale: 1.2, reach: REACH };
    const [even, lit] = [lookedAt(doll, how), lookedAt(doll, { ...how, shade: { from: [-0.6, 0.5, 0.6] } })];
    let [darker, lighter, other] = [0, 0, 0];
    for (const [id, one] of even.parts) {
      const two = lit.parts.get(id) as Picture;
      expect(inkOf(two)).toBe(inkOf(one));
      for (let i = 0; i < one.data.length; i += 4) {
        const by = (two.data[i] as number) - (one.data[i] as number);
        if (by < -3) darker++;
        else if (by > 3) lighter++;
        else if (one.data[i + 3]) other++;
      }
    }
    expect(darker).toBeGreaterThan(300);
    expect(other).toBeGreaterThan(darker / 2);
    expect(lighter).toBeLessThan(darker / 50);
  });

  it('has the light on the side to which he looks, whichever side that is', () => {
    const shade = { from: [0.6, 0.5, 0.6], turns: true, spots: 80 } as const;
    const [right, left] = [40, -40].map((turned) => {
      const doll = posed(broker, stands(build));
      const how = { turned, scale: 0.7, reach: REACH };
      const [even, lit] = [lookedAt(doll, how), lookedAt(doll, { ...how, shade })];
      // How many pixels are in the shade on each half of his face.
      const [flat, two] = [even.parts.get('head') as Picture, lit.parts.get('head') as Picture];
      const dark = [0, 0];
      for (let i = 0; i < flat.data.length; i += 4)
        if ((two.data[i] as number) - (flat.data[i] as number) < -3) {
          const x = (i / 4) % flat.w;
          dark[x < flat.w / 2 ? 0 : 1] = (dark[x < flat.w / 2 ? 0 : 1] as number) + 1;
        }
      return dark as [number, number];
    }) as [[number, number], [number, number]];
    expect(right[0]).toBeGreaterThan(right[1]);
    expect(left[1]).toBeGreaterThan(left[0]);
  });
});
