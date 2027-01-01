/**
 * A pen for places that are drawn in code: shapes, lines and round things, and a bend that all of them follow. The places of a
 * game are drawn with it and painted over later, or stay as they are. What makes a stage of them is in `stage.ts`.
 */
export type Ctx = CanvasRenderingContext2D;
export type Spot = readonly [x: number, y: number];

// --- Bending ------------------------------------------------------------------------------------------------------------

/** Where a point of the straight drawing is seen. Only while something is drawn on a stage: `stage.ts`. */
export type Bend = (x: number, y: number) => Spot;
let bent: { bend: Bend; home: DOMMatrix } | undefined;
/** Edges longer than this follow the bend in pieces, so that what meets in the straight drawing still meets. */
const PIECE = 64;

/** Everything that `draw` draws goes where `bend` puts it: shapes, lines and letters, also inside something that is turned. */
export function bending(ctx: Ctx, bend: Bend, draw: () => void): void {
  const before = bent;
  bent = { bend, home: ctx.getTransform().inverse() };
  const own = ctx as { fillText?: unknown; fillRect?: unknown };
  const [text, fill] = [ctx.fillText.bind(ctx), ctx.fillRect.bind(ctx)];
  own.fillText = (words: string, x: number, y: number, most?: number) => {
    const to = bentIn(ctx);
    const [[ax, ay], [bx, by], [cx, cy]] = [to(x, y), to(x + 1, y), to(x, y + 1)];
    ctx.save();
    ctx.transform(bx - ax, by - ay, cx - ax, cy - ay, ax, ay);
    text(words, 0, 0, most);
    ctx.restore();
  };
  own.fillRect = (x: number, y: number, w: number, h: number) => {
    // A whole colour for the whole picture stays where it is.
    if (w >= 1900 && h >= 1000) fill(x, y, w, h);
    else ctx.fill(new Path2D(path(along(ctx, rect(x, y, w, h)))));
  };
  try {
    draw();
  } finally {
    own.fillText = undefined;
    own.fillRect = undefined;
    delete own.fillText;
    delete own.fillRect;
    bent = before;
  }
}
/** Where a point goes that is told in what is drawn just now, which may be moved and turned. */
function bentIn(ctx: Ctx): Bend {
  if (!bent) return (x, y) => [x, y];
  const { bend, home } = bent;
  const { a, b, c, d, e, f } = home.multiply(ctx.getTransform());
  const size = a * d - b * c;
  return (x, y) => {
    const [px, py] = bend(a * x + c * y + e, b * x + d * y + f);
    const [dx, dy] = [px - e, py - f];
    return [(d * dx - c * dy) / size, (a * dy - b * dx) / size];
  };
}
function along(ctx: Ctx, spots: readonly Spot[], open = false): readonly Spot[] {
  if (!bent) return spots;
  const to = bentIn(ctx);
  return spots.flatMap((from, i): Spot[] => {
    const next = spots[(i + 1) % spots.length] as Spot;
    if (open && i === spots.length - 1) return [to(...from)];
    const [dx, dy] = [next[0] - from[0], next[1] - from[1]];
    const pieces = Math.min(60, Math.max(1, Math.ceil(Math.hypot(dx, dy) / PIECE)));
    return Array.from({ length: pieces }, (_, n) =>
      to(from[0] + (dx * n) / pieces, from[1] + (dy * n) / pieces),
    );
  });
}
/** The same for a path in words, which knows M, L, Q, C and Z, and the small ones that count from where the pen is. */
function bentPath(ctx: Ctx, d: string): string {
  if (!bent) return d;
  const to = bentIn(ctx);
  const said = (x: number, y: number) =>
    to(x, y)
      .map((n) => n.toFixed(1))
      .join(' ');
  let [x, y, x0, y0] = [0, 0, 0, 0];
  const out: string[] = [];
  const goes = (tx: number, ty: number) => {
    const pieces = Math.min(60, Math.max(1, Math.ceil(Math.hypot(tx - x, ty - y) / PIECE)));
    for (let n = 1; n <= pieces; n++)
      out.push(`L${said(x + ((tx - x) * n) / pieces, y + ((ty - y) * n) / pieces)}`);
    [x, y] = [tx, ty];
  };
  for (const [, letter = '', rest = ''] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const numbers = (rest.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number);
    const big = letter.toUpperCase();
    if (big === 'Z') {
      goes(x0, y0);
      out.push('Z');
      continue;
    }
    const each = { M: 2, L: 2, Q: 4, C: 6 }[big];
    if (!each) throw new Error(`${letter} in “${d.slice(0, 60)}” can not be bent`);
    for (let i = 0; i + each <= numbers.length; i += each) {
      const [ox, oy] = letter === big ? [0, 0] : [x, y];
      const all = numbers.slice(i, i + each).map((n, k) => n + (k % 2 ? oy : ox));
      const [tx, ty] = all.slice(-2) as [number, number];
      if (big === 'M' && i === 0) {
        out.push(`M${said(tx, ty)}`);
        [x, y, x0, y0] = [tx, ty, tx, ty];
      } else if (big === 'M' || big === 'L') goes(tx, ty);
      else {
        out.push(
          `${big}${Array.from({ length: each / 2 }, (_, k) => said(all[2 * k] as number, all[2 * k + 1] as number)).join(' ')}`,
        );
        [x, y] = [tx, ty];
      }
    }
  }
  return out.join(' ');
}
const made = (ctx: Ctx, d: string | readonly Spot[], open = false): Path2D =>
  new Path2D(typeof d === 'string' ? bentPath(ctx, d) : path(along(ctx, d, open), open));

// --- Strokes ------------------------------------------------------------------------------------------------------------

export const path = (spots: readonly Spot[], open = false): string =>
  `M${spots.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L')}${open ? '' : ' Z'}`;

export function shape(
  ctx: Ctx,
  d: string | readonly Spot[],
  colour: string | CanvasGradient,
  line = 0,
  ink = '#231f33',
): void {
  const way = made(ctx, d);
  ctx.fillStyle = colour;
  ctx.fill(way);
  if (line > 0) stroked(ctx, way, line, ink);
}
export function line(ctx: Ctx, d: string | readonly Spot[], width = 2, ink = '#231f33'): void {
  stroked(ctx, made(ctx, d, true), width, ink);
}
function stroked(ctx: Ctx, way: Path2D, width: number, ink: string): void {
  ctx.strokeStyle = ink;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(way);
}
export const rect = (x: number, y: number, w: number, h: number): Spot[] => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
];
const around = (ctx: Ctx, x: number, y: number, rx: number, ry: number, turn: number): Spot[] => {
  const to = bentIn(ctx);
  const many = Math.min(72, Math.max(16, Math.round((rx + ry) / 3)));
  return Array.from({ length: many }, (_, i) => {
    const [a, b] = [rx * Math.cos((i * 2 * Math.PI) / many), ry * Math.sin((i * 2 * Math.PI) / many)];
    return to(x + a * Math.cos(turn) - b * Math.sin(turn), y + a * Math.sin(turn) + b * Math.cos(turn));
  });
};
export function oval(
  ctx: Ctx,
  x: number,
  y: number,
  rx: number,
  ry: number,
  colour: string | CanvasGradient,
  line = 0,
  turn = 0,
  ink = '#231f33',
): void {
  const way = new Path2D(path(around(ctx, x, y, rx, ry, (turn * Math.PI) / 180)));
  ctx.fillStyle = colour;
  ctx.fill(way);
  if (line > 0) stroked(ctx, way, line, ink);
}
export function inside(ctx: Ctx, d: string | readonly Spot[], draw: () => void): void {
  ctx.save();
  ctx.clip(made(ctx, d));
  draw();
  ctx.restore();
}
export function turned(ctx: Ctx, x: number, y: number, degrees: number, draw: () => void): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((degrees * Math.PI) / 180);
  draw();
  ctx.restore();
}
export function softly(ctx: Ctx, by: number, draw: () => void): void {
  ctx.save();
  ctx.filter = `blur(${by}px)`;
  draw();
  ctx.restore();
}
export function mixed(ctx: Ctx, how: GlobalCompositeOperation, draw: () => void): void {
  ctx.save();
  ctx.globalCompositeOperation = how;
  draw();
  ctx.restore();
}
export const fade = (
  ctx: Ctx,
  [ax, ay]: Spot,
  [bx, by]: Spot,
  ...stops: [number, string][]
): CanvasGradient => {
  const made = ctx.createLinearGradient(ax, ay, bx, by);
  for (const [at, colour] of stops) made.addColorStop(at, colour);
  return made;
};
export const round = (
  ctx: Ctx,
  x: number,
  y: number,
  r: number,
  ...stops: [number, string][]
): CanvasGradient => {
  const made = ctx.createRadialGradient(x, y, 0, x, y, r);
  for (const [at, colour] of stops) made.addColorStop(at, colour);
  return made;
};
/** The same numbers every time, so that the drawing is always the same. */
export function dice(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a * 16807) % 2147483647;
    return a / 2147483647;
  };
}
/** A colour, darker or lighter: 0.8 is a fifth darker, and 1.2 a fifth of the way to a warm white. */
export function tone(colour: string, by: number): string {
  const n = Number.parseInt(colour.slice(1), 16);
  const [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255];
  const to = by > 1 ? [255, 248, 226] : [22, 22, 58];
  const t = by > 1 ? by - 1 : 1 - by;
  const mix = (a: number, i: number) => Math.round(a + ((to[i] as number) - a) * t);
  return `rgb(${mix(r, 0)} ${mix(g, 1)} ${mix(b, 2)})`;
}

/** A fine grain over everything, as of dry paint. */
export function grain(ctx: Ctx, by = 0.03): void {
  const roll = dice(77);
  ctx.save();
  ctx.globalAlpha = by;
  for (let i = 0; i < 2600; i++) {
    const [px, py, long] = [roll() * 1920, roll() * 1080, 4 + roll() * 26];
    shape(ctx, rect(px, py, long, 1 + roll() * 1.6), i % 2 ? '#fff6dc' : '#1a1a44');
  }
  ctx.restore();
}
