import { describe, expect, it } from 'vitest';
import { bent, bonesOf, CHILD, posed, sitsOnTheGround, stands, WALK, walks } from '../core/doll';
import { type Looked, lookedAt, PARTLY, type Picture, roomFor } from '../core/doll-look';
import { long, minus, type Vec } from '../core/solid';
import { tiler } from './room/doll';

const STEPS = Array.from({ length: WALK }, (_, i) => walks(CHILD, i));
const ALL = { stands: stands(CHILD), sits: sitsOnTheGround(CHILD) };
const far = (a: Vec, b: Vec) => long(minus(a, b));

describe('the bones of a doll', () => {
  const positions = Object.entries({
    ...ALL,
    ...Object.fromEntries(STEPS.map((step, i) => [`walk-${i + 1}`, step])),
  });

  it.each(positions)('keep their length: %s', (_, stance) => {
    const { legs, arms } = bonesOf(CHILD, stance);
    for (const { from, bend, end } of legs) {
      expect(far(from, bend)).toBeCloseTo(CHILD.hip - CHILD.knee, 1);
      expect(far(bend, end)).toBeCloseTo(CHILD.knee - CHILD.ankle, 1);
    }
    for (const { from, bend, end } of arms) {
      expect(far(from, bend)).toBeCloseTo(CHILD.upper, 1);
      expect(far(bend, end)).toBeCloseTo(CHILD.fore, 1);
    }
  });

  it('reach as far as they can, and no further, to what is too far away', () => {
    const [bend, end] = bent([0, 0, 0], [0, 0, 100], 20, 20, [0, 1, 0]);
    expect(far([0, 0, 0], end)).toBeCloseTo(39.95, 1);
    expect(far(bend, end)).toBeCloseTo(20, 1);
  });

  it('bend the knees to the front and the elbows to the back in every step', () => {
    for (const step of STEPS)
      for (const { from, bend, end } of bonesOf(CHILD, step).legs) {
        const straight = from[2] + ((end[2] - from[2]) * (from[1] - bend[1])) / (from[1] - end[1]);
        expect(bend[2]).toBeGreaterThan(straight - 0.01);
      }
  });
});

describe('the walk of a doll', () => {
  const legsIn = (i: number) => bonesOf(CHILD, STEPS[i] as (typeof STEPS)[number]).legs;

  it('takes its second half with the other side', () => {
    for (let i = 0; i < 4; i++) {
      const [right] = legsIn(i);
      const [, left] = legsIn(i + 4);
      expect(left.end[2]).toBeCloseTo(right.end[2], 5);
      expect(left.end[0]).toBeCloseTo(-right.end[0], 5);
    }
  });

  it('draws the foot on the ground back by the same way in every step, so that nobody slides', () => {
    // From the heel to the toes: where the sole is flat, the ankle tells where the foot is.
    const ways = [1, 2].map((i) => legsIn(i)[0].end[2] - legsIn(i + 1)[0].end[2]);
    expect(ways[0]).toBeGreaterThan(8);
    expect(Math.abs((ways[0] as number) - (ways[1] as number))).toBeLessThan(1);
  });

  it('keeps every sole over the ground, and one of them on it', () => {
    for (let i = 0; i < WALK; i++) {
      const lowest = legsIn(i).map(({ foot }) =>
        Math.min(...[-5, 8].map((z) => foot.at[1] - CHILD.ankle * foot.turn[1][1] + z * foot.turn[2][1])),
      );
      expect(Math.min(...lowest)).toBeGreaterThan(-0.6);
      expect(Math.min(...lowest)).toBeLessThan(0.6);
    }
  });

  // A painter takes the boot that is lower on the page for the nearer one. Where they overlap, the legs change places.
  it.each([4, 8])('has the lifted boot apart from the other one in step %i', (step) => {
    const doll = posed(tiler(), STEPS[step - 1] as (typeof STEPS)[number]);
    const amount = (parts: typeof doll.parts, turned: number, id: string): number => {
      const reach = { left: 60, right: 60, up: 30, down: 14 };
      const picture = lookedAt({ ...doll, parts }, { turned, scale: 3, reach }).parts.get(id);
      return picture ? picture.data.filter((value, i) => i % 4 === 3 && value > 0).length : 0;
    };
    for (const turned of [PARTLY, -PARTLY])
      for (const leg of ['left', 'right'] as const) {
        const alone = doll.parts.filter((part) => !part.leg || part.leg === leg);
        const all = amount(alone, turned, `${leg}-boot`);
        expect(all).toBeGreaterThan(200);
        expect(amount(doll.parts, turned, `${leg}-boot`) / all).toBeGreaterThan(0.99);
      }
  });
});

describe('a doll that is looked at', () => {
  const look = (stance: Parameters<typeof posed>[1], turned: number): Looked =>
    lookedAt(posed(tiler(), stance), { turned, scale: 0.8, reach: roomFor(CHILD.tall) });
  /** The middle of a part, in centimetres to the right of the ground between the feet. */
  const middle = ({ parts, ground }: Looked, id: string): number | undefined => {
    const picture = parts.get(id);
    if (!picture) return undefined;
    let [sum, count] = [0, 0];
    for (let i = 0; i < picture.w * picture.h; i++)
      if (picture.data[i * 4 + 3]) [sum, count] = [sum + (i % picture.w), count + 1];
    return count > 3 ? (sum / count - ground[0]) / 0.8 : undefined;
  };

  it('has what is on its right hip there from every side, and nowhere from behind', () => {
    const [front, side, other, back] = [0, PARTLY, -PARTLY, 180].map((turned) =>
      look(ALL.stands, turned),
    ) as [Looked, Looked, Looked, Looked];
    // Its right is on our left when it looks at us.
    expect(middle(front, 'tile')).toBeLessThan(-2);
    expect(middle(front, 'tile') as number).toBeLessThan(middle(side, 'tile') as number);
    expect(middle(other, 'tile') as number).toBeLessThan(middle(front, 'tile') as number);
    expect(middle(back, 'tile')).toBeUndefined();
  });

  it('keeps it there while it walks and sits', () => {
    for (const stance of [...STEPS, ALL.sits])
      for (const turned of [PARTLY, -PARTLY]) expect(middle(look(stance, turned), 'tile')).toBeDefined();
  }, 30_000);

  it('is as high from every side', () => {
    const highs = [0, PARTLY, -PARTLY, 180].map((turned) => {
      const { parts, ground } = look(ALL.stands, turned);
      const hair = parts.get('hair') as Picture;
      const top = hair.data.findIndex((value, i) => i % 4 === 3 && value > 0);
      return (ground[1] - Math.floor(top / 4 / hair.w)) / 0.8;
    });
    expect(Math.max(...highs) - Math.min(...highs)).toBeLessThan(3);
  });
});

describe('what a doll wears', () => {
  const WIDE = 3;
  /** Some of its parts alone, so that nothing is before them. */
  const only = (stance: Parameters<typeof posed>[1], turned: number, ids: RegExp) => {
    const doll = posed(tiler(), stance);
    const parts = doll.parts.filter(({ id }) => ids.test(id));
    return lookedAt({ ...doll, parts }, { turned, scale: WIDE, reach: roomFor(CHILD.tall) }).parts;
  };
  /** How many centimetres of a part are seen in each of its rows. */
  const rows = (picture: Picture | undefined): number[] => {
    if (!picture) return [];
    const { w, h, data } = picture;
    return Array.from({ length: h }, (_, y) =>
      Array.from({ length: w }, (_, x) => Number((data[(y * w + x) * 4 + 3] as number) > 128)),
    )
      .map((row) => row.reduce((sum, one) => sum + one, 0) / WIDE)
      .filter((wide) => wide > 0);
  };

  // A hand of which only the edge is seen is painted as one long finger.
  it.each([
    ['right', PARTLY],
    ['left', PARTLY],
    ['right', -PARTLY],
    ['left', -PARTLY],
    ['right', 0],
    ['left', 180],
  ])('shows the breadth of a hanging %s hand, seen from %i', (side, turned) => {
    const hand = rows(only(ALL.stands, turned, new RegExp(`^${side}-hand$`)).get(`${side}-hand`));
    expect(hand.length / WIDE).toBeGreaterThan(8);
    expect(Math.max(...hand)).toBeGreaterThan(4);
  });

  it('has a pocket of the same shape in every step', () => {
    for (const turned of [PARTLY, -PARTLY]) {
      const all = [ALL.stands, ...STEPS].map((stance) => {
        // Whatever is thinner is a line at the edge of the cloth.
        const wide = rows(only(stance, turned, /^(smock|pocket)$/).get('pocket')).filter((one) => one > 1);
        return wide.sort((x, y) => x - y)[Math.floor(wide.length / 2)] ?? 0;
      });
      expect(Math.min(...all)).toBeGreaterThan(Math.max(...all) * 0.8);
    }
  }, 60_000);

  // On the farther hip a flat pocket stands out past the edge of the cloth, and is painted as a bag in the air.
  it('has a pocket that lies on the cloth from every side', () => {
    for (const turned of [PARTLY, -PARTLY, 0])
      for (const stance of [ALL.stands, ...STEPS]) {
        const cloth = only(stance, turned, /^smock$/).get('smock') as Picture;
        const pocket = only(stance, turned, /^(smock|pocket)$/).get('pocket');
        const past = rows(
          pocket && {
            ...pocket,
            data: pocket.data.map((one, i) => (i % 4 === 3 && (cloth.data[i] as number) > 128 ? 0 : one)),
          },
        );
        expect(Math.max(0, ...past)).toBeLessThan(2);
      }
  }, 60_000);
});
