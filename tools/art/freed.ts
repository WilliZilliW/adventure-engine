import { apartFrom, toLab } from '../../core/colour';

/** What looks no more different than this from the ground is the ground, painted once more by somebody else. */
const SAME = 8;
/** Where nothing was drawn a painter changes more: a blade of grass, a light. It has to be so much more different to count. */
const BESIDE = 10;
/** So much more different still, and nothing of the ground is seen through it. Thin smoke takes longer to become thick. */
const SURE = 16;
const THIN = 20;

const at = (pixels: Uint8ClampedArray, i: number) => pixels[i] as number;
const labOf = (pixels: Uint8ClampedArray, i: number) =>
  toLab(at(pixels, i), at(pixels, i + 1), at(pixels, i + 2));
const smooth = (t: number): number => {
  const part = Math.min(Math.max(t, 0), 1);
  return part * part * (3 - 2 * part);
};

/**
 * Something that was painted into its place, without the place. All three pictures are of the same spot: what was painted,
 * the place without it, and the drawing with nothing round it. Laid on the place it looks as it was painted. What is round it
 * goes, but for its shadow. If somebody can be seen `behind` it, whatever is like the place goes within it as well, and thin
 * smoke keeps only its own colour. If not, it is left as it is: grey smoke before a grey wall would have holes.
 */
export function freed(
  painted: Uint8ClampedArray,
  place: Uint8ClampedArray,
  drawn: Uint8ClampedArray,
  width: number,
  behind = false,
): Uint8ClampedArray<ArrayBuffer> {
  const count = painted.length / 4;
  const thick = new Float32Array(count);
  for (let n = 0; n < count; n++) {
    const i = n * 4;
    const [now, before] = [labOf(painted, i), labOf(place, i)];
    const by = apartFrom(now, before);
    // A shadow is the same ground, only darker. It counts from the first, and what is lighter or of another hue does not.
    const shadow = smooth((before[0] - now[0]) / Math.max(by, 1) / 0.8 - 0.25);
    const bare = 1 - at(drawn, i + 3) / 255;
    thick[n] = smooth((by - SAME - BESIDE * bare * (1 - shadow)) / (SURE + THIN * bare));
    // Fern on grass is like the grass, and it was drawn so. White smoke that is as green as the grass is not there.
    const meant = !behind
      ? smooth(at(drawn, i + 3) / 128)
      : at(drawn, i + 3) > 250
        ? 1 - smooth((apartFrom(labOf(drawn, i), before) - 12) / 20)
        : 0;
    thick[n] = Math.max(thick[n] as number, meant);
  }
  const calm = withoutSpecks(thick, width);
  // What hangs on nothing that was drawn is a blade of grass that the painter has moved.
  const itself = reached(
    width,
    calm.length,
    (n) => (calm[n] as number) > 0.01,
    (reach) => {
      for (let n = 0; n < count; n++) if (at(drawn, n * 4 + 3) > 128 && (calm[n] as number) > 0.5) reach(n);
    },
  );
  // A spot in the middle that happens to have the colour of the ground is no hole, if it was drawn as solid as the rest.
  const open = reached(
    width,
    calm.length,
    (n) => (calm[n] as number) < 0.5,
    (reach) => {
      for (let n = 0; n < count; n++) {
        const [x, last] = [n % width, count - width];
        if (x === 0 || x === width - 1 || n < width || n >= last) reach(n);
      }
    },
  );
  const free = new Uint8ClampedArray(painted.length);
  for (let n = 0; n < count; n++) {
    const i = n * 4;
    let part = itself[n] ? (calm[n] as number) : 0;
    const solid = !open[n] && at(drawn, i + 3) > 230;
    if (solid) part = 1;
    if (part === 0) continue;
    // No colour is lighter than white or darker than black: so much of it there has to be at least.
    for (const c of [0, 1, 2]) {
      const [now, before] = [at(painted, i + c), at(place, i + c)];
      part = Math.max(
        part,
        now > before ? (now - before) / (255 - before) : (before - now) / Math.max(before, 1),
      );
    }
    for (const c of [0, 1, 2])
      free[i + c] = at(place, i + c) + (at(painted, i + c) - at(place, i + c)) / part;
    // What is hardly there fades away, so that no edge is seen where the ground begins.
    free[i + 3] = part * (solid ? 1 : smooth((calm[n] as number) * 5)) * 255;
  }
  return free;
}

/** Each point as thick as the middle one of the nine round it. A single point goes, and an edge stays where it is. */
function withoutSpecks(thick: Float32Array, width: number): Float32Array {
  const calm = thick.slice();
  const nine = new Float32Array(9);
  for (let n = width; n < thick.length - width; n++) {
    if (n % width === 0 || n % width === width - 1) continue;
    for (let k = 0; k < 9; k++) nine[k] = thick[n + (Math.floor(k / 3) - 1) * width + (k % 3) - 1] as number;
    calm[n] = nine.sort()[4] as number;
  }
  return calm;
}

/** All points that one gets to from where `begin` starts, from neighbour to neighbour, if `goes` through each of them. */
function reached(
  width: number,
  count: number,
  goes: (n: number) => boolean,
  begin: (reach: (n: number) => void) => void,
): Uint8Array {
  const found = new Uint8Array(count);
  const next: number[] = [];
  const reach = (n: number) => {
    if (found[n] || !goes(n)) return;
    found[n] = 1;
    next.push(n);
  };
  begin(reach);
  while (next.length > 0) {
    const n = next.pop() as number;
    const x = n % width;
    if (x > 0) reach(n - 1);
    if (x < width - 1) reach(n + 1);
    if (n >= width) reach(n - width);
    if (n < count - width) reach(n + width);
  }
  return found;
}
