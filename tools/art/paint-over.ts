import { apartFrom, fromLab, type Lab, relit, toLab } from '../../core/colour';

/** What is done to a painting before it is cut: pixels in, pixels out. */

export type Ctx = CanvasRenderingContext2D;

export function canvasOf(w: number, h: number, draw?: (ctx: Ctx) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w);
  canvas.height = Math.round(h);
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) as Ctx;
  ctx.imageSmoothingQuality = 'high';
  draw?.(ctx);
  return canvas;
}

export const pixelsOf = (canvas: HTMLCanvasElement): Uint8ClampedArray =>
  (canvas.getContext('2d') as Ctx).getImageData(0, 0, canvas.width, canvas.height).data;

export const inSize = (image: CanvasImageSource, w: number, h: number): HTMLCanvasElement =>
  canvasOf(w, h, (ctx) => ctx.drawImage(image, 0, 0, w, h));

/** A picture on a larger sheet. Round it, it goes on as in a mirror. */
export function onLargerSheet(picture: HTMLCanvasElement, [x, y]: [number, number]): HTMLCanvasElement {
  const { width: w, height: h } = picture;
  return canvasOf(w + 2 * x, h + 2 * y, (ctx) => {
    for (const across of [-1, 1, 0])
      for (const down of [-1, 1, 0]) {
        ctx.setTransform(
          across ? -1 : 1,
          0,
          0,
          down ? -1 : 1,
          x + (across > 0 ? 2 * w : 0),
          y + (down > 0 ? 2 * h : 0),
        );
        ctx.drawImage(picture, 0, 0);
      }
  });
}

/**
 * The picture on its larger sheet, without what is round it. One that was painted in the size `w` x `h` is whole already.
 * `moved` is how many pixels of the sheet it was painted beside its place.
 */
export function offLargerSheet(
  sheet: HTMLCanvasElement,
  [w, h]: [number, number],
  [x, y]: [number, number],
  [across, down]: [number, number] = [0, 0],
): HTMLCanvasElement {
  const { width, height } = sheet;
  const isWhole = Math.abs(width / w - height / h) < 0.002;
  if (isWhole && !across && !down) return sheet;
  const by = isWhole ? width / w : width / (w + 2 * x);
  const [left, top] = isWhole ? [0, 0] : [x * by, y * by];
  return canvasOf(w * by, h * by, (ctx) => {
    // Without anything round it, what is missing at one edge after it has been moved stays as it was.
    if (isWhole) ctx.drawImage(sheet, 0, 0);
    ctx.drawImage(sheet, -left - across, -top - down);
  });
}

/** Where a picture has edges, and how strong they are: that is what a drawing and its painting have in common. */
function edgesOf(image: HTMLCanvasElement, w: number, h: number): Float32Array {
  const pixels = pixelsOf(
    canvasOf(w, h, (ctx) => ctx.drawImage(blurred(image, image.width / w), 0, 0, w, h)),
  );
  const light = (i: number) =>
    0.3 * (pixels[i * 4] as number) +
    0.59 * (pixels[i * 4 + 1] as number) +
    0.11 * (pixels[i * 4 + 2] as number);
  const edges = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      // A few black lines must not outweigh all the rest.
      edges[i] = Math.min(Math.hypot(light(i + 1) - light(i - 1), light(i + w) - light(i - w)), 28);
    }
  return edges;
}

/**
 * How many pixels a whole painting lies beside what it was painted over, up to `far`. A painter of whole pictures moves
 * everything a little, always about the same way: four pixels to the left and six down in the first places. That is enough for
 * a lamp to stand over its table when something new is drawn into the painting. Nothing if it lies as well where it is.
 */
export function besideBy(
  painted: HTMLCanvasElement,
  under: HTMLCanvasElement,
  far: number,
): [across: number, down: number] {
  const search = (by: number, around: [number, number], reach: number) => {
    const [w, h] = [Math.round(painted.width * by), Math.round(painted.height * by)];
    const [one, two] = [edgesOf(under, w, h), edgesOf(painted, w, h)];
    const rim = Math.ceil(far * by) + 2;
    /** How much alike they are, from -1 to 1. */
    const alike = (dx: number, dy: number) => {
      let [n, a, b, aa, bb, ab] = [0, 0, 0, 0, 0, 0];
      for (let y = rim; y < h - rim; y++)
        for (let x = rim; x < w - rim; x++) {
          const [p, q] = [one[y * w + x] as number, two[(y + dy) * w + x + dx] as number];
          n++;
          a += p;
          b += q;
          aa += p * p;
          bb += q * q;
          ab += p * q;
        }
      return (n * ab - a * b) / Math.sqrt((n * aa - a * a) * (n * bb - b * b) + 1e-6);
    };
    const middle = around.map((at) => Math.round(at * by)) as [number, number];
    const still = alike(0, 0);
    let [best, most] = [middle, alike(...middle)];
    for (let dy = middle[1] - reach; dy <= middle[1] + reach; dy++)
      for (let dx = middle[0] - reach; dx <= middle[0] + reach; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) > rim - 1) continue;
        const sum = alike(dx, dy);
        if (sum > most) [best, most] = [[dx, dy], sum];
      }
    return { best: best.map((at) => at / by) as [number, number], better: most > still + 0.01 };
  };
  const rough = Math.min(1, 480 / painted.width);
  const first = search(rough, [0, 0], Math.ceil(far * rough));
  if (!first.better) return [0, 0];
  const { best, better } = search(1, first.best, Math.ceil(0.6 / rough));
  return better ? best : [0, 0];
}

/** Only what is inside the outline. What is not there has no weight when it is blurred. */
export const inside = (image: HTMLCanvasElement, mask: HTMLCanvasElement): HTMLCanvasElement =>
  canvasOf(image.width, image.height, (ctx) => {
    ctx.drawImage(mask, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.drawImage(image, 0, 0);
  });

export const blurred = (image: HTMLCanvasElement, by: number): HTMLCanvasElement =>
  canvasOf(image.width, image.height, (ctx) => {
    ctx.filter = `blur(${by}px)`;
    // Without this the edge of the picture would grow dark.
    ctx.drawImage(image, 0, 0);
  });

export const labAt = (pixels: Uint8ClampedArray, i: number): Lab =>
  toLab(pixels[i] as number, pixels[i + 1] as number, pixels[i + 2] as number);

/**
 * Painters have favourite colours. In broad strokes the colours go back to those of the drawing, by `keep` of the way,
 * and everything finer than `spread` stays as it was painted.
 */
export function recoloured(
  painting: HTMLCanvasElement,
  drawing: HTMLCanvasElement,
  spread: number,
  keep: number,
): HTMLCanvasElement {
  const { width, height } = painting;
  return canvasOf(width, height, (ctx) => {
    ctx.drawImage(painting, 0, 0);
    const data = ctx.getImageData(0, 0, width, height);
    const [broad, goal] = [painting, drawing].map((one) => pixelsOf(blurred(one, spread))) as [
      Uint8ClampedArray,
      Uint8ClampedArray,
    ];
    for (let i = 0; i < data.data.length; i += 4) {
      // Where nothing is painted there is nothing to do, and far from what is drawn no colour is known.
      if (data.data[i + 3] === 0 || goal[i + 3] === 0) continue;
      const [now, there, wanted] = [labAt(data.data, i), labAt(broad, i), labAt(goal, i)];
      const by = [keep * 0.65, keep, keep];
      const [r, g, b] = fromLab(
        now.map((c, n) => c + ((wanted[n] ?? 0) - (there[n] ?? 0)) * (by[n] ?? 0)) as Lab,
      );
      data.data[i] = r;
      data.data[i + 1] = g;
      data.data[i + 2] = b;
    }
    ctx.putImageData(data, 0, 0);
  });
}

/** The outline a little further in and softer, so that no paper is left round what is cut out. */
export function edged(mask: HTMLCanvasElement, by = 1): HTMLCanvasElement {
  const { width, height } = mask;
  const soft = pixelsOf(blurred(mask, by));
  return canvasOf(width, height, (ctx) => {
    const data = ctx.createImageData(width, height);
    for (let i = 3; i < data.data.length; i += 4)
      data.data[i] = Math.min(Math.max(((soft[i] as number) / 255 - 0.45) / 0.5, 0), 1) * 255;
    ctx.putImageData(data, 0, 0);
  });
}

/** The smallest box round everything that is drawn. */
export function boundsOf(canvas: HTMLCanvasElement): [number, number, number, number] | undefined {
  const pixels = pixelsOf(canvas);
  const { width, height } = canvas;
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if ((pixels[(y * width + x) * 4 + 3] as number) > 5) {
        left = Math.min(left, x);
        right = Math.max(right, x);
        top = Math.min(top, y);
        bottom = y;
      }
  return right < 0 ? undefined : [left, top, right - left + 1, bottom - top + 1];
}

/** To the size at which it is shown. What gets soft on the way is sharpened a little. */
export function larger(image: HTMLCanvasElement, w: number, h: number, sharpen = 0.6): HTMLCanvasElement {
  const big = inSize(image, w, h);
  return w > image.width ? sharper(big, sharpen) : big;
}

/** The fine lines a little clearer. */
export function sharper(image: HTMLCanvasElement, sharpen: number): HTMLCanvasElement {
  const soft = pixelsOf(blurred(image, 1.6));
  return canvasOf(image.width, image.height, (ctx) => {
    ctx.drawImage(image, 0, 0);
    const data = ctx.getImageData(0, 0, image.width, image.height);
    // The outermost pixels have nothing beside them to be compared with.
    for (let i = 0; i < data.data.length; i++)
      if (i % 4 !== 3 && soft[i - (i % 4) + 3] === 255)
        data.data[i] = (data.data[i] as number) + ((data.data[i] as number) - (soft[i] as number)) * sharpen;
    ctx.putImageData(data, 0, 0);
  });
}

export interface PartLook {
  /** The colour on the average, in the drawing and in the painting. */
  drawn: Lab;
  painted: Lab;
  /** The part of it that is still bare paper, and how much of what is just outside has been painted. */
  bare: number;
  spilt: number;
}

/** Compares one part of a sheet with what was asked for. */
export function lookAt(
  box: { x: number; y: number; w: number; h: number },
  painting: HTMLCanvasElement,
  drawing: HTMLCanvasElement,
  mask: HTMLCanvasElement,
  paper: Lab,
): PartLook {
  // A little more than the part itself, to see what is round it.
  const edge = 6;
  const [x, y] = [Math.max(box.x - edge, 0), Math.max(box.y - edge, 0)];
  const [w, h] = [box.w + 2 * edge, box.h + 2 * edge];
  const take = (canvas: HTMLCanvasElement) => (canvas.getContext('2d') as Ctx).getImageData(x, y, w, h).data;
  const [was, is, there] = [take(drawing), take(painting), take(mask)];
  const near = pixelsOf(
    blurred(
      canvasOf(w, h, (ctx) => ctx.drawImage(mask, -x, -y)),
      2,
    ),
  );
  const [drawn, painted]: [Lab, Lab] = [
    [0, 0, 0],
    [0, 0, 0],
  ];
  let [count, bare, around, spilt] = [0, 0, 0, 0];
  for (let i = 0; i < is.length; i += 4) {
    const solid = there[i + 3] as number;
    if (solid > 230) {
      const [a, b] = [labAt(was, i), labAt(is, i)];
      for (const n of [0, 1, 2] as const) {
        drawn[n] += a[n];
        painted[n] += b[n];
      }
      count++;
      if (apartFrom(b, paper) < 7 && apartFrom(a, paper) > 14) bare++;
    } else if (solid === 0 && (near[i + 3] as number) > 4 && (near[i + 3] as number) < 60) {
      around++;
      if (apartFrom(labAt(is, i), paper) > 20) spilt++;
    }
  }
  const mean = (sum: Lab): Lab => sum.map((c) => c / Math.max(count, 1)) as Lab;
  return {
    drawn: mean(drawn),
    painted: mean(painted),
    bare: bare / Math.max(count, 1),
    spilt: spilt / Math.max(around, 1),
  };
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** The colour of the bare paper round something, as it came out. Painters do not keep to the exact one. */
function paperRound(pixels: Uint8ClampedArray, mask: Uint8ClampedArray): Lab {
  const found: Lab[] = [];
  for (let i = 0; i < pixels.length; i += 4 * 7)
    if ((mask[i + 3] as number) === 0) found.push(labAt(pixels, i));
  const middle = (n: 0 | 1 | 2): number => {
    const sorted = found.map((c) => c[n]).sort((a, b) => a - b);
    return sorted[Math.floor(sorted.length / 2)] ?? 0;
  };
  return [middle(0), middle(1), middle(2)];
}

/** All pixels that hang together with one of `from` and are `like` it. */
export function flood(
  w: number,
  h: number,
  from: Iterable<number>,
  like: (i: number) => boolean,
): Uint8Array {
  const reached = new Uint8Array(w * h);
  const next: number[] = [];
  const visit = (i: number) => {
    if (reached[i] || !like(i)) return;
    reached[i] = 1;
    next.push(i);
  };
  for (const i of from) visit(i);
  for (let i = next.pop(); i !== undefined; i = next.pop()) {
    const x = i % w;
    if (x > 0) visit(i - 1);
    if (x < w - 1) visit(i + 1);
    if (i >= w) visit(i - w);
    if (i < w * (h - 1)) visit(i + w);
  }
  return reached;
}

/**
 * One spot: the pixels that hang together with this one and are `like` it. They are marked in `seen`, and what is marked
 * there already does not belong to it. There are thousands of small ones in a painting, so nothing here may look at the
 * whole picture.
 */
function spotAt(
  w: number,
  h: number,
  from: number,
  seen: Uint8Array,
  like: (i: number) => boolean,
): number[] {
  const spot: number[] = [];
  const visit = (i: number) => {
    if (seen[i] || !like(i)) return;
    seen[i] = 1;
    spot.push(i);
  };
  visit(from);
  for (let n = 0; n < spot.length; n++) {
    const i = spot[n] as number;
    const x = i % w;
    if (x > 0) visit(i - 1);
    if (x < w - 1) visit(i + 1);
    if (i >= w) visit(i - w);
    if (i < w * (h - 1)) visit(i + w);
  }
  return spot;
}

export interface CutOut {
  canvas: HTMLCanvasElement;
  /** The lowest and the highest row with something in it, in the painting and in the drawing. */
  painted: [top: number, bottom: number];
  drawn: [top: number, bottom: number];
  /** How much of the drawing has something painted on it. Little: it was painted over another drawing. */
  covered: number;
}

/**
 * How far something was moved on its paper, in pixels. Loose figures are painted a little beside where they were drawn, and
 * one that is cut out there loses an arm and jumps in the game. Nothing if it lies as well where it was drawn. `far` is how
 * far it is looked for: not as far as the next one.
 */
export function movedBy(
  painting: HTMLCanvasElement,
  mask: HTMLCanvasElement,
  { x, y, w, h }: Box,
  far: number,
): [across: number, down: number] {
  /** How well the drawing lies on the painting, both made `by` times as large, for every way to move it. */
  const search = (by: number, around: [number, number], reach: [across: number, down: number]) => {
    const [wide, high] = [Math.round(painting.width * by), Math.round(painting.height * by)];
    const small = (of: HTMLCanvasElement) =>
      pixelsOf(canvasOf(wide, high, (ctx) => ctx.drawImage(of, 0, 0, wide, high)));
    const [pixels, drawn] = [small(painting), small(mask)];
    const paper = paperRound(pixels, drawn);
    const inked = Uint8Array.from({ length: wide * high }, (_, i) =>
      Number(apartFrom(labAt(pixels, i * 4), paper) > 13),
    );
    // The room round it can reach over the edge of the paper. What was drawn can not.
    let [left, top, right, bottom] = [wide, high, 0, 0];
    for (let row = Math.max(Math.round(y * by), 0); row < Math.min(Math.round((y + h) * by), high); row++)
      for (let at = Math.max(Math.round(x * by), 0); at < Math.min(Math.round((x + w) * by), wide); at++)
        if ((drawn[(row * wide + at) * 4 + 3] as number) > 128) {
          [left, top] = [Math.min(left, at), Math.min(top, row)];
          [right, bottom] = [Math.max(right, at + 1), Math.max(bottom, row + 1)];
        }
    // What is painted beside the drawing counts too, so a little more than the drawing is looked at.
    const round = Math.ceil(12 * by);
    // What is painted where something was drawn counts, and what is painted beside it counts against it.
    const fits = (dx: number, dy: number) => {
      let sum = 0;
      for (let row = Math.max(top - round, 0, -dy); row < Math.min(bottom + round, high, high - dy); row++)
        for (
          let column = Math.max(left - round, 0, -dx);
          column < Math.min(right + round, wide, wide - dx);
          column++
        )
          if (inked[(row + dy) * wide + column + dx])
            sum += (drawn[(row * wide + column) * 4 + 3] as number) > 128 ? 1 : -0.5;
      return sum;
    };
    const still = fits(0, 0);
    const middle = around.map((at) => Math.round(at * by)) as [number, number];
    const [across, down] = reach.map((at) => Math.ceil(at * by)) as [number, number];
    let [best, most] = [middle, fits(...middle)];
    for (let dy = middle[1] - down; dy <= middle[1] + down; dy++)
      for (let dx = middle[0] - across; dx <= middle[0] + across; dx++) {
        if (left + dx < 0 || right + dx > wide || top + dy < 0 || bottom + dy > high) continue;
        const sum = fits(dx, dy);
        if (sum > most) [best, most] = [[dx, dy], sum];
      }
    return { best: best.map((at) => at / by) as [number, number], better: most > still * 1.02 + 4 };
  };
  const rough = Math.min(1, 120 / Math.max(w, h));
  const first = search(rough, [0, 0], [far, far / 3]);
  if (!first.better) return [0, 0];
  const near = 1.5 / rough;
  const { best, better } = search(1, first.best, [near, near]);
  return better ? best : [0, 0];
}

/** The width of a brush that finds its way round a figure, but not into it through a gap in the outline. In pixels, halved. */
const BRUSH = 4;
/** So much darker than what is on both sides of it a line of the pen is. */
const FINE = 12;

/** Every place of a disc round a pixel. */
export function discOf(radius: number): [number, number][] {
  const disc: [number, number][] = [];
  for (let y = -radius; y <= radius; y++)
    for (let x = -radius; x <= radius; x++) if (x * x + y * y <= radius * radius) disc.push([x, y]);
  return disc;
}

/** What is not `outside` from the pixel `from` on, and too thin for a small disc: lines of a pen, and not a shoe. */
function thinIn(w: number, h: number, outside: Uint8Array, from: number): number[] {
  const disc = discOf(3);
  const start = Math.max(from - 8 * w, 0);
  const thick = new Uint8Array(w * h);
  for (let i = start; i < w * h; i++) {
    if (outside[i]) continue;
    const [x, y] = [i % w, Math.floor(i / w)];
    const at = disc.map(([dx, dy]) => [x + dx, y + dy] as const);
    if (at.some(([nx, ny]) => nx < 0 || ny < 0 || nx >= w || ny >= h || outside[ny * w + nx])) continue;
    for (const [nx, ny] of at) thick[ny * w + nx] = 1;
  }
  const found: number[] = [];
  for (let i = from; i < w * h; i++) if (!outside[i] && !thick[i]) found.push(i);
  return found;
}

/**
 * What has been taken for paper and is not: a shining forehead has the colour of the paper, and a gap of a pixel in the
 * outline lets it run out. So wherever there is room for a brush, but no way for the brush to get there, and something was
 * drawn, that is part of the figure.
 */
function leaks(w: number, h: number, outside: Uint8Array, drawn: (i: number) => boolean): number[] {
  const disc = discOf(BRUSH);
  const round = (i: number, each: (n: number) => boolean) => {
    const [x, y] = [i % w, Math.floor(i / w)];
    return disc.every(([dx, dy]) => {
      const [nx, ny] = [x + dx, y + dy];
      return nx < 0 || ny < 0 || nx >= w || ny >= h || each(ny * w + nx);
    });
  };
  const room = Uint8Array.from(outside, (is, i) => Number(is === 1 && round(i, (n) => outside[n] === 1)));
  const edge = Array.from({ length: w * h }, (_, i) => i).filter(
    (i) => i % w === 0 || i % w === w - 1 || i < w || i >= w * (h - 1),
  );
  const seen = flood(w, h, edge, (i) => room[i] === 1);
  const found: number[] = [];
  for (let i = 0; i < room.length; i++) {
    if (!room[i] || seen[i]) continue;
    const pocket = spotAt(w, h, i, seen, (n) => room[n] === 1);
    // A window between an arm and the body has a narrow way in too, but there nothing was drawn.
    if (pocket.filter(drawn).length < pocket.length * 0.8) continue;
    const whole = new Set<number>();
    for (const n of pocket)
      round(n, (at) => {
        whole.add(at);
        return true;
      });
    found.push(...whole);
  }
  return found;
}

/**
 * What was taken for paper in the middle of a head. There is a gap between two legs and beside an arm, but none in a head:
 * grey hair and the light on a nose are as pale as the paper, and even, and have a line round them as well. Whatever was drawn
 * there and does not open to the paper round the head is a part of it.
 */
function headHoles(
  w: number,
  h: number,
  outside: Uint8Array,
  drawn: (i: number) => boolean,
  { x, y, r }: Round,
): number[] {
  const disc = discOf(1);
  const each = (i: number, is: (n: number) => boolean) => {
    const [cx, cy] = [i % w, Math.floor(i / w)];
    return disc.every(([dx, dy]) => {
      const [nx, ny] = [cx + dx, cy + dy];
      return nx < 0 || ny < 0 || nx >= w || ny >= h || is(ny * w + nx);
    });
  };
  // A gap of one or two pixels in the outline is no way in.
  const room = Uint8Array.from(outside, (is, i) => Number(is === 1 && each(i, (n) => outside[n] === 1)));
  const edge = Array.from({ length: w * h }, (_, i) => i).filter(
    (i) => i % w === 0 || i % w === w - 1 || i < w || i >= w * (h - 1),
  );
  const middle = flood(w, h, edge, (i) => room[i] === 1);
  const around = Uint8Array.from(middle, (_, i) => Number(!each(i, (n) => !middle[n])));
  const seen = Uint8Array.from(outside, (is, i) =>
    Number(is === 0 || around[i] === 1 || Math.hypot((i % w) - x, Math.floor(i / w) - y) > r),
  );
  const found: number[] = [];
  for (let i = 0; i < seen.length; i++) {
    if (seen[i]) continue;
    const hole = spotAt(w, h, i, seen, () => true);
    // Along hair that was painted a little narrower than it was drawn there is paper, and it is open on its whole length.
    const open = hole.filter((n) => !each(n, (at) => !around[at])).length;
    // The loop of a lock is paper too, where nothing was drawn. A few points are the light on a nose, painted a little beside it.
    const isMeant = hole.length < 24 || hole.filter(drawn).length >= hole.length / 2;
    if (open < hole.length * 0.25 && isMeant) found.push(...hole);
  }
  return found;
}

/** A spot on what is cut out, in its pixels. */
export interface Round {
  x: number;
  y: number;
  r: number;
}

/**
 * Cuts a whole figure out of its paper. Its outline is that of the painting and not that of the drawing: hair, folds and
 * coats go their own way. Whatever does not hang together with it, such as the hand of the next one, stays behind.
 *
 * `ground` is for somebody with feet, or who sits: how high above the lowest point there can be a shadow, in pixels. Painters
 * like to put a grey one there, whatever they are told, and in the game the figure has a shadow of its own.
 *
 * `head` is where the head is, if there is one. Nothing is seen through that.
 *
 * `onGreen` is for whoever is as white as paper, and stands on the green of the drawing instead: `pale` in the plan.
 */
export function cutOut(
  painting: HTMLCanvasElement,
  mask: HTMLCanvasElement,
  { x, y, w, h }: Box,
  ground = 0,
  head?: Round,
  onGreen = false,
): CutOut {
  const take = (from: HTMLCanvasElement) => (from.getContext('2d') as Ctx).getImageData(x, y, w, h).data;
  const [pixels, drawing] = [take(painting), take(mask)];
  const near = pixelsOf(
    blurred(
      canvasOf(w, h, (ctx) => ctx.drawImage(mask, -x, -y)),
      6,
    ),
  );
  const paper = paperRound(pixels, near);
  const far = new Float32Array(w * h);
  for (let i = 0; i < far.length; i++) far[i] = apartFrom(labAt(pixels, i * 4), paper);
  const distance = (i: number): number => far[i] as number;
  const edge = Array.from({ length: w * h }, (_, i) => i).filter(
    (i) => i % w === 0 || i % w === w - 1 || i < w || i >= w * (h - 1),
  );
  // The white of an eye is nearly paper. Well inside the drawing only what is paper for certain counts as such.
  const deep = pixelsOf(
    blurred(
      canvasOf(w, h, (ctx) => ctx.drawImage(mask, -x, -y)),
      2,
    ),
  );
  /**
   * Something was drawn here, but it looks quite different from `seen`. A painted leg is often thinner than the drawn one,
   * and then there is paper, or a shadow, where a dark boot was drawn.
   */
  const other = (i: number, seen: Lab, by = 32) =>
    (drawing[i * 4 + 3] as number) > 128 && apartFrom(labAt(drawing, i * 4), seen) > by;
  /**
   * Bare paper is even, and a light on somebody is not, even where it is as pale. So what counts as paper is only as uneven
   * as this one came out, and its soft edge is taken along afterwards.
   */
  const bare = far.filter((_, i) => (near[i * 4 + 3] as number) === 0).sort();
  const even = Math.min(Math.max((bare[Math.floor(bare.length * 0.9)] ?? 0) * 1.8, 3), 9);
  const kept = (i: number) => (deep[i * 4 + 3] as number) > 200 && !other(i, paper);
  const isFree = (i: number) => (drawing[i * 4 + 3] as number) <= 128;
  const hueApart = (one: Lab, two: Lab) => Math.hypot(one[1] - two[1], one[2] - two[2]);
  /** Where white cloth was drawn on coloured paper, the hue tells what is there, also where the grain is coarse. */
  const isBare = (i: number) =>
    distance(i) < even &&
    hueApart(labAt(pixels, i * 4), paper) < 3 &&
    hueApart(labAt(drawing, i * 4), paper) > 6;
  const isPaper = (i: number) => (kept(i) ? distance(i) < 3 || isBare(i) : distance(i) < even);
  const middleOf = (all: number[]) => [...all].sort((a, b) => a - b)[Math.floor(all.length / 2)] ?? 0;
  /** A painter who gave a white horse pale paper all the same is not asked for its hue. */
  const isGreen = onGreen && paper[0] < 88 && paper[1] < -2.5;
  /** How much of its hue the green has here, when it is in the shade: 1 is all of it, and grey has none. */
  const hueLeft = ([light, a, b]: Lab): number =>
    isGreen ? (a * paper[1] + b * paper[2]) / (paper[1] ** 2 + paper[2] ** 2) / (light / paper[0]) : 1;
  /**
   * Whatever has the hue of such a paper where another one was drawn, or nothing, is paper, however small it is and whatever
   * is round it.
   */
  const isGround = (i: number) => {
    // Such a paper came out very even, and a shade on a white breast has a little of its green.
    if (!isGreen || distance(i) > 4) return false;
    const seen = labAt(pixels, i * 4);
    if (hueLeft(seen) < 0.65) return false;
    const drawn = labAt(drawing, i * 4);
    return isFree(i) || hueApart(drawn, paper) > 4.5 || Math.abs(drawn[0] - paper[0]) > 20;
  };
  const outside = flood(w, h, edge, isPaper);
  for (const i of leaks(w, h, outside, (at) => (drawing[at * 4 + 3] as number) > 128))
    if (!isGround(i)) outside[i] = 0;
  /** How wide and how high a spot is. */
  const sizeOf = (spot: number[]): [number, number] => {
    let [left, right, top, bottom] = [w, -1, h, -1];
    for (const n of spot) {
      const [x, y] = [n % w, Math.floor(n / w)];
      [left, right, top, bottom] = [
        Math.min(left, x),
        Math.max(right, x),
        Math.min(top, y),
        Math.max(bottom, y),
      ];
    }
    return [right - left + 1, bottom - top + 1];
  };
  /**
   * Paper between two legs or beside an arm runs up and down. What lies across, where something was drawn, are the white pages
   * of a book in a pocket, or a light on the cuff of a boot, also when they open to the paper.
   */
  const liesAcross = (spot: number[]) => {
    const [wide, high] = sizeOf(spot);
    return wide > high && spot.filter(isFree).length < spot.length / 2;
  };
  /**
   * A white cap is nearly as pale as the paper, and in one corner of it the difference is lost. That corner has no line where
   * the cap goes on, and there something white was drawn, much larger than the corner. Paper between two legs has a line all
   * round it, or dark cloth, and where it lies beside white stockings it is as large as they are.
   */
  const isClothToo = (spot: number[]) => {
    const own = new Set(spot);
    const all = spotAt(w, h, spot[0] as number, new Uint8Array(outside), (n) => distance(n) < 14);
    return all.filter((n) => !own.has(n) && kept(n)).length > spot.length * 3;
  };
  // Between the legs and under an arm there is paper as well, but not where the drawing has something.
  const seen = new Uint8Array(outside);
  for (let i = 0; i < seen.length; i++) {
    if (seen[i] || distance(i) >= 6) continue;
    const hole = spotAt(w, h, i, seen, isPaper);
    const free = hole.filter((n) => (drawing[n * 4 + 3] as number) <= 128).length;
    const covered = hole.filter((n) => (drawing[n * 4 + 3] as number) > 128 && !other(n, paper)).length;
    if (hole.length > 14 && isClothToo(hole)) continue;
    if (hole.length > 40 && free > hole.length * 0.1 && covered < hole.length * 0.5)
      for (const n of hole) outside[n] = 1;
    // Painted legs are often thinner than the drawn ones, and then the paper between them lies where dark cloth was drawn.
    // A light on that cloth is never as even, and has the cloth round it and no line. One on the cuff of a boot lies across,
    // and one on a forehead is broad.
    else if (hole.length > 14 && hole.every((n) => other(n, paper, 30))) {
      const own = new Set(hole);
      const round = hole
        .flatMap((n) => [n - 3, n + 3, n - 3 * w, n + 3 * w])
        .filter((n) => n >= 0 && n < w * h);
      const line = middleOf(round.filter((n) => !own.has(n)).map(distance));
      const hue = middleOf(hole.map((n) => hueApart(labAt(pixels, n * 4), paper)));
      const isNarrow = hole.length < sizeOf(hole)[1] * 10;
      if (line > 20 && hue < 3 && isNarrow && !liesAcross(hole)) for (const n of hole) outside[n] = 1;
    }
  }
  if (isGreen) {
    const known = new Uint8Array(outside);
    for (let i = 0; i < known.length; i++) {
      if (known[i] || !isGround(i)) continue;
      const spot = spotAt(w, h, i, known, isGround);
      if (spot.length > 3) for (const n of spot) outside[n] = 1;
    }
  }
  const beside = (i: number) => {
    const x = i % w;
    return [...(x > 0 ? [i - 1] : []), ...(x < w - 1 ? [i + 1] : []), i - w, i + w];
  };
  /** How fast the colour changes. */
  const slope = (i: number) => {
    const [left, right, up, down] = [i - 1, i + 1, i - w, i + w].map((n) => labAt(pixels, n * 4)) as [
      Lab,
      Lab,
      Lab,
      Lab,
    ];
    return Math.hypot(apartFrom(left, right), apartFrom(up, down)) / 2;
  };
  /** Beside the paper it is still paper, a little darker, when that is much nearer than what was drawn: a nape, or hair. */
  const isShaded = (i: number) => {
    const drawn = labAt(drawing, i * 4);
    return (
      distance(i) < 8 &&
      apartFrom(drawn, paper) > 15 &&
      distance(i) * 2 < apartFrom(labAt(pixels, i * 4), drawn)
    );
  };
  const grow = () => {
    for (let turn = 0; turn < 3; turn++) {
      const next: number[] = [];
      for (let i = 0; i < w * h; i++) {
        if (outside[i] || distance(i) >= (other(i, paper) ? 18 : 13)) continue;
        if (kept(i) && !isShaded(i)) continue;
        // From the paper to the figure the colour goes further and further from that of the paper. Where it comes nearer again a
        // line has been crossed, and what lies behind the thin outline of a white collar is the collar.
        if (!beside(i).some((n) => outside[n] === 1 && distance(n) <= distance(i) + 1)) continue;
        // An edge goes over from one colour into the other. What is nearly white and even is a stocking.
        if (distance(i) < even + 2 || slope(i) > 2) next.push(i);
      }
      for (const i of next) outside[i] = 1;
    }
  };
  grow();
  // Between two curls and high up between two legs it has a shade of its own, but it is smooth, and what is round it is
  // something quite different. A light on scales is not smooth, and round a stripe of white wool there is more wool.
  const about = discOf(6);
  /** Whether something of this colour was drawn close by. */
  const isDrawnNear = (i: number, colour: Lab) => {
    const [x, y] = [i % w, Math.floor(i / w)];
    return about.some(([dx, dy]) => {
      const [nx, ny] = [x + dx, y + dy];
      const at = ny * w + nx;
      return nx >= 0 && ny >= 0 && nx < w && ny < h && !isFree(at) && !other(at, colour, 18);
    });
  };
  // Others lay a breath of warm colour on the paper round somebody. It is as light as the paper and broad, no line is between
  // them, and nothing like it was drawn there. The pages of a book at the edge of a coat are narrow.
  const isWash = (i: number) => {
    if (!isFree(i) || distance(i) >= 14) return false;
    const seen = labAt(pixels, i * 4);
    if (isGreen) return distance(i) < 7 && hueLeft(seen) > 0.65;
    return seen[0] > paper[0] - 10 && !isDrawnNear(i, seen);
  };
  const bared = Array.from({ length: w * h }, (_, i) => i).filter((i) => outside[i]);
  const washed = Uint8Array.from({ length: w * h }, (_, i) => (outside[i] || isWash(i) ? 1 : 0));
  const broadly = discOf(2);
  const inWash = new Uint8Array(outside);
  for (let y = 2; y < h - 2; y++)
    for (let x = 2; x < w - 2; x++) {
      const i = y * w + x;
      if (!washed[i] || outside[i] || !broadly.every(([dx, dy]) => washed[i + dx + dy * w])) continue;
      for (const [dx, dy] of broadly) inWash[i + dx + dy * w] = 1;
    }
  flood(w, h, bared, (i) => inWash[i] === 1).forEach((is, i) => {
    if (is) outside[i] = 1;
  });
  // Some painters leave the paper in the loop of a bow brighter than it is anywhere else.
  const isBright = (i: number) => {
    const seen = labAt(pixels, i * 4);
    return isFree(i) && seen[0] > paper[0] && hueApart(seen, paper) < 6 && !isDrawnNear(i, seen);
  };
  const pale = (i: number) => distance(i) < 10 || isBright(i);
  /**
   * A white claw is as light as the paper, and is often painted longer than it was drawn. What has a line all round it, and
   * was drawn like that in a part of it, belongs to somebody as a whole.
   */
  const isDrawnSo = (spot: number[]) =>
    spot.filter((n) => !isFree(n) && !other(n, labAt(pixels, n * 4), 25)).length >= spot.length / 4;
  const met = new Uint8Array(outside);
  for (let i = 0; i < met.length; i++) {
    if (met[i] || !pale(i)) continue;
    const loop = spotAt(w, h, i, met, pale);
    const mine = new Set(loop);
    const round = loop
      .flatMap((n) => [n - 3, n + 3, n - 3 * w, n + 3 * w])
      .filter((n) => n >= 0 && n < w * h && !mine.has(n) && !outside[n])
      .map(distance)
      .sort((a, b) => a - b);
    const line = round[Math.floor(round.length / 2)] ?? 0;
    // With a line all round it, and nothing drawn there: the loop of a bow, or what is seen between an arm and a book.
    if (loop.length > 3 && line > 24 && loop.filter(isFree).length > loop.length * 0.4) {
      // The tip of a white collar has a line round it as well, but another hue.
      const isSame = middleOf(loop.map((n) => hueApart(labAt(pixels, n * 4), paper))) < 5;
      // A white cuff that was painted beside the drawn one is bright too, but much larger.
      const isSmall = loop.length < 30 && loop.filter(isBright).length > loop.length / 2;
      const isPlain = middleOf(loop.map(distance)) < 8 || isSmall;
      if (isSame && isPlain && !isDrawnSo(loop)) for (const n of loop) outside[n] = 1;
      continue;
    }
    if (loop.filter(kept).length > loop.length * 0.15) continue;
    if (!loop.some((n) => [-4, 4, -4 * w, 4 * w].some((by) => outside[n + by] === 1))) continue;
    // A few points in the loop of a lock are paper when they have the hue of it and nothing else.
    if (loop.length < 16) {
      if (loop.every((n) => other(n, paper, 20) && hueApart(labAt(pixels, n * 4), paper) < 5))
        for (const n of loop) outside[n] = 1;
      continue;
    }
    // A shining forehead is smooth too, but it is broad.
    if (
      loop.some((n) =>
        [-7, 7, -7 * w, 7 * w, 5 * w + 5, 5 * w - 5, -5 * w + 5, -5 * w - 5].every((by) => mine.has(n + by)),
      )
    )
      continue;
    if (line < 35 || liesAcross(loop)) continue;
    const inner = loop.filter(
      (n) => beside(n).length === 4 && beside(n).every((at) => at >= 0 && at < w * h && pale(at)),
    );
    const slopes = inner.map(slope).sort((a, b) => a - b);
    if ((slopes[Math.floor(slopes.length / 2)] ?? 9) < 2.6) for (const n of loop) outside[n] = 1;
  }
  // Two trouser legs touch below and leave a slit above, one or two points wide. It is no stripe: nothing like it was drawn,
  // what is beside it is dark, and in its own direction the paper goes on.
  // The same slit is between a sleeve and a coat. Where the coat was drawn wider, only the hue tells it from a light on the
  // cloth, and that it opens to the paper.
  const isTinted = (i: number) =>
    distance(i) < 13 &&
    hueApart(labAt(pixels, i * 4), paper) < 5 &&
    distance(i) * 2 < apartFrom(labAt(pixels, i * 4), labAt(drawing, i * 4));
  const faint = (i: number) => distance(i) < 22 && (!kept(i) || isTinted(i));
  const slits = (): boolean => {
    let found = false;
    const known = new Uint8Array(outside);
    for (let i = 0; i < known.length; i++) {
      if (known[i] || !faint(i)) continue;
      const slit = spotAt(w, h, i, known, faint);
      if (slit.length < 8) continue;
      const [columns, rows] = [slit.map((n) => n % w), slit.map((n) => Math.floor(n / w))];
      const [wide, high] = [columns, rows].map((all) => Math.max(...all) - Math.min(...all) + 1) as [
        number,
        number,
      ];
      const long = Math.max(wide, high);
      if (long < 10 || slit.length > long * 4) continue;
      const along = high >= wide ? rows : columns;
      const [first, last] = [Math.min(...along), Math.max(...along)].map((at) => {
        const n = slit[along.indexOf(at)] as number;
        return [n % w, Math.floor(n / w)];
      }) as [[number, number], [number, number]];
      const step = [(last[0] - first[0]) / long, (last[1] - first[1]) / long] as const;
      const across = high >= wide ? 1 : w;
      const beside = slit
        .flatMap((n) => [n - 4 * across, n + 4 * across])
        .filter((n) => n >= 0 && n < w * h && !outside[n])
        .map(distance)
        .sort((a, b) => a - b);
      const isOpen = slit.some((n) => [n - 1, n + 1, n - w, n + w].some((at) => outside[at] === 1));
      // A slit that opens to the paper has the hue of it in its middle, where no line beside it is mixed in.
      const middle = [...slit].sort((a, b) => distance(a) - distance(b)).slice(0, Math.ceil(slit.length / 4));
      const hue = middle.reduce((sum, n) => sum + hueApart(labAt(pixels, n * 4), paper), 0) / middle.length;
      const isSame = isOpen && !liesAcross(slit) && hue < 6.5 && distance(middle.at(-1) as number) < 12;
      // A gap has a dark line on either side, all along. A light on a cloth has the cloth.
      const mineOf = new Map<number, [number, number]>();
      for (const n of slit) {
        const [on, at] = high >= wide ? [Math.floor(n / w), n % w] : [n % w, Math.floor(n / w)];
        const [low, top] = mineOf.get(on) ?? [at, at];
        mineOf.set(on, [Math.min(low, at), Math.max(top, at)]);
      }
      const darkest = (on: number, from: number, way: number) =>
        Math.max(
          ...[1, 2, 3, 4, 5].map((by) => {
            const at = from + by * way;
            return distance(high >= wide ? on * w + at : at * w + on) || 0;
          }),
        );
      const lines = [...mineOf]
        .map(([on, [low, top]]) => Math.min(darkest(on, low, -1), darkest(on, top, 1)))
        .sort((a, b) => a - b);
      const line = lines[Math.floor(lines.length / 4)] ?? 0;
      // A light along the edge of a leg has only the outline beside it, and then the paper begins.
      const between = slit.filter((n) => [n - 10 * across, n + 10 * across].every((at) => outside[at] === 0));
      if (between.length < slit.length * 0.7) continue;
      // A light on a coat is long and thin too. A slit is in something dark, on its whole length, and light that is scattered
      // over a coat has more of it beside it.
      const [some, most] = [4, 2].map((part) => beside[Math.floor(beside.length / part)] ?? 0) as [
        number,
        number,
      ];
      // What runs down between two legs or beside an arm is a gap also where the coat was drawn wider. The white edge of a book
      // and the light on a boot have lines round them too, but they lie across, or a line shuts them off from the paper.
      const isGap = line > 44 && hue < 6.5 && high > wide * 1.5 && distance(middle.at(-1) as number) < 12;
      const isSlit =
        hue <= 9 &&
        most >= (isSame ? 30 : 50) &&
        some >= (isSame ? 28 : 42) &&
        (isSame ||
          slit.filter((n) => isFree(n) || other(n, paper, 45) || isTinted(n)).length >= slit.length * 0.9);
      if (!isGap && !isSlit) continue;
      // Paper that is hardly shaded is known without a way out: the hem above it and the boot below it have lines too.
      const isSure = slit.filter(isTinted).length > slit.length * 0.65;
      const goesOn =
        isSame ||
        [
          [last, 1],
          [first, -1],
        ].some(([from, way]) => {
          for (let n = 1; n <= (isSlit ? long + 40 : 12); n++) {
            const [x, y] = [0, 1].map((axis) =>
              Math.round(
                ((from as [number, number])[axis] as number) + (step[axis] as number) * n * (way as number),
              ),
            ) as [number, number];
            if (x < 1 || y < 1 || x > w - 2 || y > h - 2) return false;
            if (outside[y * w + x] === 1) return true;
            if (!isSlit && !isSure && distance(y * w + x) > 35) return false;
          }
          return false;
        });
      if (!goesOn) continue;
      for (const n of slit) outside[n] = 1;
      found = true;
    }
    return found;
  };
  // A long one can be in two pieces, and the upper one leads to the paper only through the lower one.
  for (let turn = 0; turn < 3 && slits(); turn++);
  grow();
  if (ground > 0) {
    let bottom = 0;
    for (let i = 0; i < w * h; i++) if ((drawing[i * 4 + 3] as number) > 128) bottom = Math.floor(i / w);
    const low = Math.max(Math.round(bottom - ground), 0) * w;
    const calm = pixelsOf(
      blurred(
        canvasOf(w, h, (ctx) => ctx.drawImage(painting, -x, -y)),
        1.6,
      ),
    );
    /**
     * A shadow is the paper made darker, and keeps its hue. The folds of a white stocking are cooler, and a blue foot is
     * blue. Some shadows are hatched with a pen, so they are looked at a little from afar, but the outline of a shoe is black
     * and stops them. Where something was drawn, only what is lighter or duller than that can be a shadow.
     */
    const offHue = (i: number) => {
      const [light, a, b] = labAt(calm, i * 4);
      const dark = light / paper[0];
      return Math.hypot(a - paper[1] * dark, b - paper[2] * dark);
    };
    // A pencil has a little colour of its own, so a dense shadow is not quite the paper made darker. That is still a shadow,
    // unless something close by was drawn like it: a grey shoe is painted a little wider than it was drawn.
    const isLikeDrawn = (i: number) => isDrawnNear(i, labAt(calm, i * 4));
    /**
     * A grey hoof or a heel can be painted lower than it was drawn, and the light at its edge is as grey as a pencil. But no
     * line lies between that and the rest of it, and a shadow lies beyond the line.
     */
    const isPen = (i: number) => {
      const light = lightAt(i);
      return light < 35 || [3, 3 * w].some((by) => Math.min(lightAt(i - by), lightAt(i + by)) - light > FINE);
    };
    const lightAt = (i: number) => labAt(pixels, i * 4)[0];
    const own = isGreen
      ? flood(
          w,
          h,
          Array.from({ length: w * h - low }, (_, n) => low + n).filter(
            (i) => !isFree(i) && !outside[i] && !isPen(i),
          ),
          (i) => i >= low && !outside[i] && (near[i * 4 + 3] as number) > 0 && !isPen(i),
        )
      : undefined;
    /** Grey and darker than the green, where nothing was drawn and nothing like it is near. */
    const isPencil = (i: number, seen: Lab) =>
      isGreen &&
      isFree(i) &&
      !own?.[i] &&
      seen[0] > 35 &&
      seen[0] < paper[0] - 4 &&
      Math.hypot(seen[1], seen[2]) < 9 &&
      !isDrawnNear(i, seen);
    const isShadow = (i: number) => {
      if (i < low) return false;
      const [sharp, sa, sb] = labAt(pixels, i * 4);
      if (sharp < 18 || Math.hypot(sa, sb) > 18) return false;
      const [light, a, b] = labAt(calm, i * 4);
      const free = isFree(i);
      // On green a shadow is green, and the light on a hoof is grey. Only a pencil makes it grey as well.
      if (isPencil(i, [light, a, b])) return sharp > light - 21;
      if (hueLeft([light, a, b]) < 0.45) return false;
      // The line round a foot is much darker than what is beside it, and the lines of a hatched shadow only a little.
      if (light < 28 || sharp < light - 21) return false;
      const off = offHue(i);
      // Others lay a wash of thin colour under the feet. It is light, and nothing like it was drawn there.
      if (free && light > 60 && off < 13 && !isLikeDrawn(i)) return true;
      // Under the arch of a boot the sole was drawn, and the hatched shadow there is lighter and has no brown in it.
      if (!free && off < 8 && light > 45 && !isLikeDrawn(i)) return true;
      if (off > (free && light > 60 ? 6 : 3.5) && (!free || off > 8 || isLikeDrawn(i))) return false;
      if (free) return true;
      const [was, wa, wb] = labAt(drawing, i * 4);
      return light - was > 10 || Math.hypot(wa, wb) - Math.hypot(a, b) > 14;
    };
    const without = new Uint8Array(outside);
    for (let turn = 0; turn < 4; turn++) {
      const around = Array.from({ length: w * h }, (_, i) => i).filter((i) => without[i]);
      without.set(flood(w, h, around, (i) => without[i] === 1 || isShadow(i)));
      // When the light between the lines is gone, the lines are what is thin.
      const thin = thinIn(w, h, without, low).filter(
        (i) =>
          offHue(i) < 6 &&
          hueLeft(labAt(calm, i * 4)) >= 0.45 &&
          ((drawing[i * 4 + 3] as number) <= 128 || other(i, labAt(calm, i * 4), 14)),
      );
      if (thin.length === 0) break;
      for (const i of thin) without[i] = 1;
    }
    // Close under somebody who sits the lines are so dense that no light is left between them. From farther away they are the
    // paper made darker all the same. Only where nothing was drawn, and the line round the figure stays.
    const broad = pixelsOf(
      blurred(
        canvasOf(w, h, (ctx) => ctx.drawImage(painting, -x, -y)),
        3,
      ),
    );
    const isDense = (i: number) => {
      if (i < low || (drawing[i * 4 + 3] as number) > 128) return false;
      return [broad, calm].some((from) => {
        const [light, a, b] = labAt(from, i * 4);
        if (isPencil(i, [light, a, b])) return true;
        if (hueLeft([light, a, b]) < 0.45) return false;
        const dark = light / paper[0];
        const off = Math.hypot(a - paper[1] * dark, b - paper[2] * dark);
        return light > 25 && (off < 5 || (off < 12 && !isLikeDrawn(i)));
      });
    };
    const around = Array.from({ length: w * h }, (_, i) => i).filter((i) => without[i]);
    const dense = flood(w, h, around, (i) => without[i] === 1 || isDense(i));
    const line = discOf(2);
    for (let i = low; i < w * h; i++) {
      if (!dense[i] || without[i]) continue;
      const [cx, cy] = [i % w, Math.floor(i / w)];
      const near = line.some(([dx, dy]) => {
        const [nx, ny] = [cx + dx, cy + dy];
        return nx >= 0 && ny >= 0 && nx < w && ny < h && !dense[ny * w + nx];
      });
      if (!near || labAt(pixels, i * 4)[0] > 45) without[i] = 1;
    }
    // The same claw stands in the shadow, which comes in where its line is thin.
    const isLine = (i: number) => labAt(pixels, i * 4)[0] < 45;
    const inside = (i: number) =>
      i >= low && !outside[i] && !line.some(([dx, dy]) => isLine(i + dx + dy * w));
    const cells = new Uint8Array(outside);
    for (let i = low; i < w * h; i++) {
      if (cells[i] || !without[i] || !inside(i)) continue;
      const cell = spotAt(w, h, i, cells, inside);
      if (cell.length < 12 || !isDrawnSo(cell)) continue;
      const rim = discOf(4);
      for (const n of cell)
        for (const [dx, dy] of rim) {
          const at = n + dx + dy * w;
          if (at >= 0 && at < w * h) without[at] = outside[at] as number;
        }
    }
    // A grey shoe without an outline would go the same way. A shadow takes only a little of where something was drawn.
    let [lost, all] = [0, 0];
    for (let i = low; i < w * h; i++)
      if ((drawing[i * 4 + 3] as number) > 128) {
        all++;
        if (without[i] && !outside[i]) lost++;
      }
    for (let i = 0; i < w * h; i++)
      if (without[i] && (lost < all * 0.2 || (drawing[i * 4 + 3] as number) <= 128)) outside[i] = 1;
  }
  if (head)
    for (const i of headHoles(w, h, outside, (at) => (drawing[at * 4 + 3] as number) > 128, head))
      outside[i] = 0;
  // Only what hangs together with something that was drawn.
  const drawnAt = Array.from({ length: w * h }, (_, i) => i).filter(
    (i) => (drawing[i * 4 + 3] as number) > 200,
  );
  const mine = flood(w, h, drawnAt, (i) => !outside[i]);
  // A stain on the paper between the legs lies where a leg was drawn, but it is no leg.
  const apart = Uint8Array.from(mine, (is) => 1 - is);
  const pieces: number[][] = [];
  for (const i of drawnAt) if (!apart[i]) pieces.push(spotAt(w, h, i, apart, (n) => mine[n] === 1));
  const largest = Math.max(...pieces.map((one) => one.length), 0);
  for (const one of pieces)
    if (
      one.length < largest * 0.01 &&
      one.filter((i) => other(i, labAt(pixels, i * 4))).length > one.length / 2
    )
      for (const i of one) mine[i] = 0;
  const soft = pixelsOf(
    blurred(
      canvasOf(w, h, (ctx) => {
        const data = ctx.createImageData(w, h);
        mine.forEach((is, i) => {
          data.data[i * 4 + 3] = is ? 255 : 0;
        });
        ctx.putImageData(data, 0, 0);
      }),
      0.8,
    ),
  );
  const rows = (alpha: (i: number) => number): [number, number] => {
    let [top, bottom] = [h, -1];
    for (let i = 0; i < w * h; i++)
      if (alpha(i) > 128) [top, bottom] = [Math.min(top, Math.floor(i / w)), Math.floor(i / w)];
    return [top, bottom];
  };
  /** How far inside a point of the figure is: 1 and 2 are its rim. */
  const [close, wider] = [discOf(1), discOf(2)];
  const inOf = (i: number) => {
    const [x, y] = [i % w, Math.floor(i / w)];
    const reaches = (disc: [number, number][]) =>
      disc.some(([dx, dy]) => {
        const [nx, ny] = [x + dx, y + dy];
        return nx >= 0 && ny >= 0 && nx < w && ny < h && !mine[ny * w + nx];
      });
    return reaches(close) ? 1 : reaches(wider) ? 2 : 3;
  };
  const sheet = fromLab(paper);
  /**
   * The rim of a figure is a mixture of its own colour and that of the paper, and on another ground it shines like a thread
   * of light. The colour is found a little further inside, and how much of it there is tells how solid the rim is.
   */
  const pureOf = (i: number): { colour: number[]; part: number } | undefined => {
    const deep = inOf(i);
    if (deep > 2 || kept(i)) return undefined;
    const [x, y] = [i % w, Math.floor(i / w)];
    const from = sheet.map((c, n) => (pixels[i * 4 + n] as number) - c);
    let [best, least] = [undefined as { colour: number[]; part: number } | undefined, 14];
    for (const [dx, dy] of discOf(3)) {
      const [nx, ny] = [x + dx, y + dy];
      const at = ny * w + nx;
      if (at === i || nx < 0 || ny < 0 || nx >= w || ny >= h || !mine[at] || inOf(at) < deep) continue;
      const colour = [0, 1, 2].map((n) => pixels[at * 4 + n] as number);
      const to = colour.map((c, n) => c - (sheet[n] as number));
      const long = to.reduce((sum, c) => sum + c * c, 0);
      if (long < 60 * 60) continue;
      const part = to.reduce((sum, c, n) => sum + c * (from[n] as number), 0) / long;
      const off = Math.hypot(...from.map((c, n) => c - part * (to[n] as number)));
      if (part > 0 && part < 0.92 && off < least) [best, least] = [{ colour, part }, off];
    }
    return best;
  };
  const canvas = canvasOf(w, h, (ctx) => {
    const data = ctx.createImageData(w, h);
    const [pr, pg, pb] = sheet;
    for (let i = 0; i < w * h; i++) {
      const alpha = Math.min(Math.max(((soft[i * 4 + 3] as number) / 255 - 0.4) / 0.5, 0), 1);
      if (alpha === 0) continue;
      const own = pureOf(i);
      if (own) {
        own.colour.forEach((c, n) => {
          data.data[i * 4 + n] = c;
        });
        data.data[i * 4 + 3] = Math.min(alpha, own.part) * 255;
        continue;
      }
      // The loop of a bow is as narrow as its line, and the paper in it would shine through the soft edge.
      if (!mine[i] && pale(i)) continue;
      // The colour of an edge is half paper. What is under it is asked for.
      const pure = Math.max(alpha, 0.35);
      for (const [n, p] of [pr, pg, pb].entries())
        data.data[i * 4 + n] = ((pixels[i * 4 + n] as number) - (1 - pure) * p) / pure;
      data.data[i * 4 + 3] = alpha * 255;
    }
    ctx.putImageData(data, 0, 0);
  });
  return {
    canvas,
    covered: drawnAt.filter((i) => mine[i]).length / Math.max(drawnAt.length, 1),
    painted: rows((i) => (mine[i] ? 255 : 0)),
    drawn: rows((i) => drawing[i * 4 + 3] as number),
  };
}

/** Where a painting has something else than its drawing: light in the dark, or the other way round. The largest first. */
export function strangers(painting: HTMLCanvasElement, drawing: HTMLCanvasElement): (Box & { by: number })[] {
  // Small is enough, and what matters is broad.
  const [w, h] = [336, Math.round((336 * painting.height) / painting.width)];
  const [is, was] = [painting, drawing].map((one) => {
    const small = inSize(one, w, h);
    const [fine, broad] = [pixelsOf(blurred(small, 2)), pixelsOf(blurred(small, 26))];
    return Float32Array.from({ length: w * h }, (_, i) => labAt(fine, i * 4)[0] - labAt(broad, i * 4)[0]);
  }) as [Float32Array, Float32Array];
  const by = is.map((light, i) => Math.abs(light - (was[i] as number)));
  const found: (Box & { by: number })[] = [];
  const seen = new Uint8Array(w * h);
  for (let i = 0; i < by.length; i++) {
    if (seen[i] || (by[i] as number) < 22) continue;
    const spot = flood(w, h, [i], (n) => (by[n] as number) >= 16);
    let [left, top, right, bottom, count, most] = [w, h, 0, 0, 0, 0];
    spot.forEach((there, n) => {
      if (!there) return;
      seen[n] = 1;
      count++;
      most = Math.max(most, by[n] as number);
      left = Math.min(left, n % w);
      right = Math.max(right, n % w);
      top = Math.min(top, Math.floor(n / w));
      bottom = Math.max(bottom, Math.floor(n / w));
    });
    if (count > 30)
      found.push({
        x: left / w,
        y: top / h,
        w: (right - left + 1) / w,
        h: (bottom - top + 1) / h,
        by: most * count,
      });
  }
  return found.sort((a, b) => b.by - a.by).slice(0, 8);
}

/** A value of a pixel as an amount of light, and back. */
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => (i / 255) ** 2.2);
const shown = (value: number) => 255 * Math.min(Math.max(value, 0), 1) ** (1 / 2.2);

/**
 * The light in broad strokes, for each of the four numbers of a pixel, and only from where `is` says so. In the middle of a
 * wide piece where nothing is, it comes from that piece itself. A canvas can not do this: what is nearly transparent there
 * keeps hardly anything of its colour, and a lantern got green and pink rings.
 */
export function broadLight(
  from: Uint8ClampedArray,
  width: number,
  height: number,
  reach: number,
  is: (i: number) => boolean,
): Float32Array {
  // A quarter of the size is more than enough for what is so soft.
  const [w, h] = [Math.ceil(width / 4), Math.ceil(height / 4)];
  let sums = new Float32Array(w * h * 4);
  for (let i = 0; i < width * height; i++) {
    const weight = is(i) ? 1 : 1e-5;
    const at = (Math.floor(Math.floor(i / width) / 4) * w + Math.floor((i % width) / 4)) * 4;
    for (let n = 0; n < 3; n++)
      sums[at + n] = (sums[at + n] as number) + weight * (LINEAR[from[i * 4 + n] as number] as number);
    sums[at + 3] = (sums[at + 3] as number) + weight;
  }
  // Three times a box is as good as a bell.
  const box = Math.max(Math.round(reach / 4), 1);
  const along = (all: Float32Array, length: number, step: number, lines: number, next: number) => {
    const made = new Float32Array(all.length);
    for (let line = 0; line < lines; line++)
      for (let n = 0; n < 4; n++) {
        const at = (k: number) => (line * next + Math.min(Math.max(k, 0), length - 1) * step) * 4 + n;
        for (let k = 0; k < length; k++) {
          let sum = 0;
          for (let d = -box; d <= box; d++) sum += all[at(k + d)] as number;
          made[at(k)] = sum;
        }
      }
    return made;
  };
  for (let turn = 0; turn < 3; turn++) sums = along(along(sums, w, 1, h, w), h, w, w, 1);
  const whole = 16 * (2 * box + 1) ** 6;
  const made = new Float32Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const v = Math.min(Math.max((y + 0.5) / 4 - 0.5, 0), h - 1);
    const [top, down] = [Math.floor(v), v - Math.floor(v)];
    for (let x = 0; x < width; x++) {
      const u = Math.min(Math.max((x + 0.5) / 4 - 0.5, 0), w - 1);
      const [left, across] = [Math.floor(u), u - Math.floor(u)];
      const [right, under] = [Math.min(left + 1, w - 1), Math.min(top + 1, h - 1)];
      const mix = (n: number) => {
        const at = (cx: number, cy: number) => sums[(cy * w + cx) * 4 + n] as number;
        return (
          (at(left, top) * (1 - across) + at(right, top) * across) * (1 - down) +
          (at(left, under) * (1 - across) + at(right, under) * across) * down
        );
      };
      const weight = mix(3);
      for (let n = 0; n < 3; n++) made[(y * width + x) * 4 + n] = mix(n) / weight;
      // How much of what is near counts, from 0 to 1.
      made[(y * width + x) * 4 + 3] = weight / whole;
    }
  }
  return made;
}

/** How far the light reaches that falls on two drawings of one place in different ways, in pixels of a painting. */
const REACH = 26;
/** Colours that are further apart than this in the same light belong to different things. */
const OTHER = 16;

/**
 * One painting at another hour: it gets the light that `other` has and `drawing` has not. What stands only in one of the two
 * is taken from `other`, drawn as it is, and so is all that lies outside `stays` or under `anew`. Whoever paints over it finds the same
 * place again, down to the last blade of grass. With `only` nothing has changed but what is under `anew`.
 */
export function inLight(
  painting: HTMLCanvasElement,
  drawing: HTMLCanvasElement,
  other: HTMLCanvasElement,
  stays?: HTMLCanvasElement,
  anew?: HTMLCanvasElement,
  only = false,
): HTMLCanvasElement {
  const { width, height } = painting;
  const soft = [drawing, other].map((one) => blurred(inSize(one, width, height), 1.2));
  const [then, now] = soft.map(pixelsOf) as [Uint8ClampedArray, Uint8ClampedArray];
  const count = width * height;
  const apart = new Float32Array(count);
  let light: [Float32Array, Float32Array] | undefined;
  /** What a colour becomes there, or what it was before with `undone`. */
  const lit = (value: number, i: number, undone = false): number => {
    const [before, after] = light as [Float32Array, Float32Array];
    const [from, to] = [(before[i] as number) + 1e-3, (after[i] as number) + 1e-3];
    return value * Math.min(undone ? from / to : to / from, 40);
  };
  const inThe = (from: Uint8ClampedArray, k: number, undone: boolean) => {
    const [r, g, b] = [0, 1, 2].map((n) =>
      shown(lit(LINEAR[from[k + n] as number] as number, k + n, undone)),
    ) as [number, number, number];
    return toLab(r, g, b);
  };
  const broad = (from: Uint8ClampedArray, is: (i: number) => boolean) =>
    broadLight(from, width, height, REACH, is);
  /** The same in the middle of something large and new too, where nothing near counts: there it comes from farther away. */
  const across = (from: Uint8ClampedArray, is: (i: number) => boolean) => {
    const [near, far] = [broad(from, is), broadLight(from, width, height, REACH * 5, is)];
    return near.map((value, i) => {
      const share = near[i - (i % 4) + 3] as number;
      return (value * share + (far[i] as number) * 0.02) / (share + 0.02);
    });
  };
  // First from everything, and then only from what is the same in both.
  for (let round = 0; round < 4; round++) {
    const same = (i: number) => (apart[i] as number) <= OTHER;
    light = [broad(then, same), broad(now, same)];
    for (let i = 0; i < count; i++) {
      const k = i * 4;
      // By night everything is nearly the same dark, and only in the light of the day one sees what has changed.
      apart[i] = Math.max(
        apartFrom(inThe(then, k, false), labAt(now, k)),
        apartFrom(labAt(then, k), inThe(now, k, true)) * 0.7,
      );
    }
  }
  const masked = (is: (i: number) => boolean) =>
    canvasOf(width, height, (ctx) => {
      const data = ctx.createImageData(width, height);
      for (let i = 0; i < count; i++) if (is(i)) data.data[i * 4 + 3] = 255;
      ctx.putImageData(data, 0, 0);
    });
  /** At the edge of a picture half of a blurred mask would come from outside, where nothing is, and be seen as a pale line. */
  const softMask = (mask: HTMLCanvasElement, by: number) => {
    const more = Math.ceil(by * 4);
    const large = blurred(onLargerSheet(mask, [more, more]), by);
    return pixelsOf(canvasOf(width, height, (ctx) => ctx.drawImage(large, -more, -more)));
  };
  /** Threads along an edge go, and what is left gets a rim. */
  const alphaOf = (mask: HTMLCanvasElement, by: number, over: number) => {
    const pixels = softMask(mask, by);
    return masked((i) => (pixels[i * 4 + 3] as number) > over);
  };
  const outside = stays && pixelsOf(inSize(stays, width, height));
  const told = anew && pixelsOf(inSize(anew, width, height));
  const found = pixelsOf(
    alphaOf(
      masked((i) => !only && (apart[i] as number) > OTHER),
      2,
      190,
    ),
  );
  const all = masked((i) => (found[i * 4 + 3] as number) > 0 || (told?.[i * 4 + 3] ?? 0) > 128);
  const things = pixelsOf(alphaOf(all, 5, 20));
  const share = softMask(
    masked((i) => (things[i * 4 + 3] as number) > 0 || (outside?.[i * 4 + 3] ?? 255) < 128),
    2,
  );
  const drawn = pixelsOf(inSize(other, width, height));
  const under = pixelsOf(inSize(painting, width, height));
  // What is drawn into it gets the tone that the painter has given to everything round it.
  const kept = (i: number) => share[i * 4 + 3] === 0;
  const [tone, plain, before, after] = [
    across(under, kept),
    across(drawn, kept),
    across(then, kept),
    across(now, kept),
  ];
  const toned = (i: number) => {
    const lighter = Math.min(((after[i] as number) + 1e-3) / ((before[i] as number) + 1e-3), 40);
    const [from, to] = [plain[i] as number, Math.min((tone[i] as number) * lighter, 1)];
    const by = Math.min(Math.max((to + 0.01) / (from + 0.01), 0.4), 2.5);
    return shown((LINEAR[drawn[i] as number] as number) * by);
  };
  return canvasOf(width, height, (ctx) => {
    const data = ctx.createImageData(width, height);
    for (let i = 0; i < data.data.length; i++) {
      if (i % 4 === 3) {
        data.data[i] = 255;
        continue;
      }
      const at = i - (i % 4) + 3;
      const part = (share[at] as number) / 255;
      const old = part < 1 ? shown(lit(LINEAR[under[i] as number] as number, i)) : 0;
      const out = (outside?.[at] ?? 255) < 128;
      const fresh = part > 0 ? (out ? (drawn[i] as number) : toned(i)) : 0;
      data.data[i] = old * (1 - part) + fresh * part;
    }
    ctx.putImageData(data, 0, 0);
  });
}

/**
 * The same painting twice should have the same colours where nothing was changed. Brings the second one to the first, spot by
 * spot: a painter who makes sunny grass yellower and leaves the shade as it was would give everything on the grass a rim.
 * Within `away` pixels of what was changed nothing is compared, because its shadow lies there. It gets what is round that.
 */
export function sameLight(
  painting: HTMLCanvasElement,
  before: HTMLCanvasElement,
  changed: HTMLCanvasElement,
  away = 8,
): HTMLCanvasElement {
  const { width, height } = before;
  const now = inSize(painting, width, height);
  const near = blurred(changed, away);
  const itself = pixelsOf(changed);
  // Where nothing is left to compare there is a hole. A blur fills it from its edge, and `full` says how much it found.
  const round = (one: HTMLCanvasElement) =>
    canvasOf(width, height, (ctx) => {
      ctx.drawImage(one, 0, 0);
      ctx.globalCompositeOperation = 'destination-out';
      for (let turn = 0; turn < 6; turn++) ctx.drawImage(near, 0, 0);
    });
  const [a, b] = [round(now), round(before)];
  const [allA, allB] = [pixelsOf(a), pixelsOf(b)];
  const mean: Lab = [0, 0, 0];
  let [count, middle] = [0, 0];
  for (let i = 0; i < allA.length; i += 4 * 11) {
    if (allA[i + 3] !== 255) continue;
    const [one, other] = [labAt(allA, i), labAt(allB, i)];
    for (const n of [0, 1, 2] as const) mean[n] += other[n] - one[n];
    middle += one[0];
    count++;
  }
  const [broadA, broadB] = [a, b].map((one) => pixelsOf(blurred(one, away * 4))) as [
    Uint8ClampedArray,
    Uint8ClampedArray,
  ];
  return canvasOf(width, height, (ctx) => {
    ctx.drawImage(now, 0, 0);
    const data = ctx.getImageData(0, 0, width, height);
    for (let i = 0; i < data.data.length; i += 4) {
      const full = Math.min((broadA[i + 3] as number) / 64, 1);
      const [one, other] = [labAt(broadA, i), labAt(broadB, i)];
      const by = [0, 1, 2].map(
        (n) =>
          ((other[n] as number) - (one[n] as number)) * full +
          ((mean[n] as number) / Math.max(count, 1)) * (1 - full),
      ) as Lab;
      // The ground beside it grows darker or lighter as a whole. Only the thing itself keeps its white and its black. What is
      // nearly white takes little of the colour in both: paper between two blades of grass would become blue.
      const old = labAt(data.data, i);
      const [light, ...tint] = relit(old, full > 0.5 ? one[0] : middle / Math.max(count, 1), by);
      const part = (itself[i + 3] as number) / 255;
      const lab: Lab = [(old[0] + by[0]) * (1 - part) + light * part, ...tint];
      const [r, g, blue] = fromLab(lab);
      data.data[i] = r;
      data.data[i + 1] = g;
      data.data[i + 2] = blue;
    }
    ctx.putImageData(data, 0, 0);
  });
}
