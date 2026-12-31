import { describe, expect, it } from 'vitest';
import { lowestOf, STRONG, shadesOf } from '../core/shade';

/** The soles of two feet, from the left: eight points each. */
const foot = (from: number, y = 0) => Array.from({ length: 8 }, (_, i) => ({ x: from + i * 5, y }));

describe('the shadow under somebody', () => {
  it('has a spot under each foot and one for the whole body', () => {
    const [body, left, right, ...more] = shadesOf([...foot(-60), ...foot(20)], 300);
    expect(more).toEqual([]);
    expect(left?.x).toBeCloseTo(-42.5);
    expect(right?.x).toBeCloseTo(37.5);
    expect(left?.strong).toBeCloseTo(STRONG);
    expect(body?.w).toBeGreaterThan(115);
    expect(body?.strong).toBeLessThan(STRONG);
  });

  it('gets fainter under a foot that is lifted, and then there is none', () => {
    const strongOf = (up: number) => shadesOf([...foot(-60), ...foot(20, -up)], 300)[2]?.strong ?? 0;
    expect(strongOf(10)).toBeLessThan(strongOf(0));
    expect(strongOf(10)).toBeGreaterThan(0);
    expect(strongOf(60)).toBe(0);
    expect(shadesOf([...foot(-60, -80), ...foot(20, -80)], 300)).toEqual([]);
  });

  it('falls away from a low sun, and still begins at the feet', () => {
    const [even] = shadesOf(foot(0), 300);
    const [right] = shadesOf(foot(0), 300, { falls: 0.8 });
    const [left] = shadesOf(foot(0), 300, { falls: -0.8 });
    expect(right?.x).toBeGreaterThan(even?.x ?? 0);
    expect(left?.x).toBeLessThan(even?.x ?? 0);
    expect((right?.x ?? 0) - (right?.w ?? 0) / 2).toBeLessThanOrEqual(0);
  });

  it('is as large as the figure', () => {
    const wide = (by: number) =>
      shadesOf(
        foot(0).map(({ x, y }) => ({ x: x * by, y })),
        300 * by,
      )[0]?.w ?? 0;
    expect(wide(2)).toBeCloseTo(wide(1) * 2);
  });

  it('finds the lowest point in each column of a drawing', () => {
    const picture = ['.##.', '.#..', '.#..', '....'];
    expect(lowestOf((x, y) => picture[y]?.[x] === '#', 4, 4)).toEqual([undefined, 0.75, 0.25, undefined]);
  });
});
