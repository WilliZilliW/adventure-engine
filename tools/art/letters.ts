/**
 * Letters on signs, labels and the front pages of newspapers. A painter can not spell: `NOT NOW` comes out as `NOT MOW`. So
 * the painter gets them blank, and what is written in the drawing is laid over the finished painting. Only with `letters` in
 * the plan. Written is whatever is drawn with `fillText` or `strokeText`.
 */
type Writes = Pick<CanvasRenderingContext2D, 'fillText' | 'strokeText'>;
let own: Writes | undefined;

/** As long as this lasts nothing is written in any drawing. */
export async function wordless<T>(is: boolean, make: () => Promise<T>): Promise<T> {
  if (!is) return make();
  const pen = CanvasRenderingContext2D.prototype as Writes;
  const { fillText, strokeText } = pen;
  own = { fillText, strokeText };
  const blank = { fillText: () => {}, strokeText: () => {} };
  Object.assign(pen, blank);
  try {
    return await make();
  } finally {
    Object.assign(pen, own);
    own = undefined;
  }
}
/** Draws something with everything that is written in it, also while the rest is drawn without. */
function spelled<T>(draw: () => T): T {
  if (!own) return draw();
  const pen = CanvasRenderingContext2D.prototype as Writes;
  const { fillText, strokeText } = pen;
  Object.assign(pen, own);
  try {
    return draw();
  } finally {
    Object.assign(pen, { fillText, strokeText });
  }
}

/** Whether anything is written in a drawing. */
export function isWritten(draw: () => HTMLCanvasElement): boolean {
  if (!own) return false;
  const [one, other] = [pixelsIn(spelled(draw)), pixelsIn(draw())];
  return one.some((value, i) => Math.abs(value - (other[i] as number)) > 24);
}

/** The painting of something with what is written in its drawing. The strokes of the painter are still seen in the letters. */
export function written(painting: HTMLCanvasElement, draw: () => HTMLCanvasElement): HTMLCanvasElement {
  if (!own) return painting;
  const { width, height } = painting;
  const made = Object.assign(document.createElement('canvas'), { width, height });
  const ctx = made.getContext('2d') as CanvasRenderingContext2D;
  ctx.drawImage(painting, 0, 0);
  const all = ctx.getImageData(0, 0, width, height);
  if (!lettersOn(all.data, pixelsIn(spelled(draw)), pixelsIn(draw()))) return painting;
  ctx.putImageData(all, 0, 0);
  return made;
}
const pixelsIn = (canvas: HTMLCanvasElement): Uint8ClampedArray =>
  (canvas.getContext('2d') as CanvasRenderingContext2D).getImageData(0, 0, canvas.width, canvas.height).data;

/**
 * Changes a painting as the letters change its drawing: as many times darker, or as many times nearer to white. A sign that
 * was painted darker than it was drawn so gets darker letters, and not a hole. Tells whether there was anything to write.
 */
export function lettersOn(
  painting: Uint8ClampedArray,
  spelt: ArrayLike<number>,
  blank: ArrayLike<number>,
): boolean {
  let any = false;
  for (let i = 0; i < painting.length; i++) {
    const [a, b, p] = [spelt[i], blank[i], painting[i]] as [number, number, number];
    // The fourth is how much is seen through it. A letter changes only what is there.
    if (i % 4 === 3 || a === b || (blank[i - (i % 4) + 3] as number) < 128) continue;
    painting[i] = a < b ? (p * a) / b : 255 - ((255 - p) * (255 - a)) / (255 - b);
    any = true;
  }
  return any;
}
