/** The shadow on the ground under somebody. Only numbers here, no screen. */

import type { Spot } from './walk';

/** How the light of a place throws shadows. */
export interface Shadow {
  /** How dark it is right under a foot, 0 to 1. 0.45 without this. */
  strong?: number;
  /** A dark one that fits the ground looks better than black. Dark violet without this. */
  colour?: number;
  /**
   * How far it falls to the right, in shares of the height of the figure: 0.2 at noon, 0.8 with a low sun on the left. To the
   * left with less than 0. Without this it lies right under the feet, as in a room with light from all sides.
   */
  falls?: number;
}

export const STRONG = 0.45;
export const SHADE = 0x241c30;

/** A soft dark spot, measured from the ground between the feet. */
export interface Shade {
  x: number;
  y: number;
  w: number;
  h: number;
  strong: number;
}

/** What is higher over the ground than this, in shares of the height, does not touch it. A step lifts the foot out of it. */
const TOUCHES = 0.09;
/** Two feet are two when there is more room between them than this, in shares of the height. */
const APART = 0.05;

/**
 * Spots under whatever touches the ground, and one faint wide one for the whole body. `soles` are the lowest points of the
 * figure all along its width, with 0 at the ground and up negative.
 */
export function shadesOf(
  soles: readonly Spot[],
  tall: number,
  { strong = STRONG, falls = 0 }: Shadow = {},
): Shade[] {
  const reach = tall * TOUCHES;
  const low = soles.filter(({ y }) => y > -reach).sort((a, b) => a.x - b.x);
  const [first, last] = [low[0], low.at(-1)];
  if (!first || !last) return [];
  const feet: Spot[][] = [];
  for (const spot of low) {
    const foot = feet.at(-1);
    if (foot && spot.x - (foot.at(-1) as Spot).x <= tall * APART) foot.push(spot);
    else feet.push([spot]);
  }
  const under = feet.map((foot): Shade => {
    const [from, to] = [(foot[0] as Spot).x, (foot.at(-1) as Spot).x];
    const y = Math.max(...foot.map((spot) => spot.y));
    // The spots of a round sole that are a little higher are still a part of it.
    const w = (to - from) * 1.2 + tall * 0.05;
    return {
      x: (from + to) / 2 + falls * tall * 0.03,
      y: Math.min(y, 0) - tall * 0.006,
      w,
      h: Math.min(w * 0.3, tall * 0.07),
      strong: strong * Math.min(Math.max(1 + Math.min(y, 0) / reach, 0), 1),
    };
  });
  const long = Math.abs(falls) * tall;
  const w = last.x - first.x + tall * 0.16 + long;
  const body: Shade = {
    x: (first.x + last.x) / 2 + (falls * tall) / 2,
    y: -tall * 0.012 - long * 0.03,
    w,
    h: Math.min(w * 0.24, tall * 0.12),
    strong: strong * 0.7,
  };
  return [body, ...under];
}

/**
 * The lowest point that is not empty in each of a few columns of a drawing, from the left: how much of the drawing is above
 * it, 0 to 1. Nothing for an empty column.
 */
export function lowestOf(
  opaque: (x: number, y: number) => boolean,
  w: number,
  h: number,
): (number | undefined)[] {
  return Array.from({ length: w }, (_, x) => {
    for (let y = h - 1; y >= 0; y--) if (opaque(x, y)) return (y + 1) / h;
    return undefined;
  });
}
