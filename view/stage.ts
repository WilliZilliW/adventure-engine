import type { PlacePlan } from './art-plan';
import { bending, type Ctx, dice, line, path, type Spot, shape } from './pen';

/**
 * What makes a stage of a drawn place, for a style that wants it: nobody looks straight at the wall behind, nothing is upright,
 * most of it is dark with hard shapes of light, and large black shapes stand before everything at the edges.
 */
type Paint = (ctx: Ctx) => void;

export interface Stage {
  /** From where one looks: with more than 0 the right side is nearer to us and larger, and with less than 0 the left one. */
  yaw?: number;
  /** How far the upright things lean at the top of the picture, in units, and how far the level ones go up and down. */
  lean?: number;
  tilt?: number;
  /** Another number leans everything in another way. */
  seed?: number;
  /** Where something stands that people walk before and behind, from left to right: a layer or a thing that has a `foot`. */
  at?: Record<string, number>;
  /** How high the eye is in the picture, and where the wall behind everything meets the floor. */
  eye?: number;
  wall?: number;
  light: Light;
  /** What stands before everything and everybody, almost black. */
  front?: Paint;
}
/** Corners, or a path as it is written in an svg. */
export type Outline = string | readonly Spot[];
export interface Light {
  /** The colour that is left of white where no light falls, and where a little does. */
  dark: string;
  half?: string;
  /** How much darker it grows above and below: 1 is a room, and 0 the open air. */
  deep?: number;
  halves?: readonly (readonly Spot[])[];
  /** Where the light lies on a floor or a wall, with the hard edges that it has. Its colour is left of white there. */
  lit: readonly (readonly Spot[])[];
  /**
   * What is light as a whole, just inside its own outline: a window, an open door, a lamp, the face of a clock. And what is
   * half light in the same way. A patch of light that goes over the edge of such a thing looks like a mistake.
   */
  shines?: readonly Outline[];
  dims?: readonly Outline[];
  /** Round places with a soft edge where half of the light is, so that one sees what is in the dark. Nobody asks where it comes from. */
  lifts?: readonly { x: number; y: number; r: number }[];
  warm?: string;
  /** How much the light itself adds, 0 to 1, and its colour. */
  adds?: number;
  glow?: string;
  /** Lamps and fires: round, and with a soft edge. */
  lamps?: readonly { x: number; y: number; r: number; colour?: string }[];
}

/** Where a point of the straight drawing is on this stage. */
export function bendOf({
  yaw = 0,
  lean = 40,
  tilt = 7,
  seed = 0,
  eye = 200,
  wall = 640,
}: Omit<Stage, 'light' | 'front' | 'at'>) {
  const far = 110 + lean * 1.7;
  return (x: number, y: number): Spot => {
    const aside = (x - 960) / 960;
    const near = 1 + yaw * aside;
    const up = Math.max(-0.35, Math.min(1.25, (wall - y) / wall));
    // Whatever goes out of the picture goes on far enough, so that no edge of it comes in.
    const out = [x <= 0 ? -far : x >= 1920 ? far : 0, y <= 0 ? -120 : y >= 1080 ? 120 : 0] as const;
    return [
      960 +
        (x - 960) * (1 + (yaw * aside) / 2) +
        up * lean * Math.sin(x / 190 + seed) +
        up * lean * 0.35 * Math.sin(x / 71 + seed * 2.3) +
        out[0],
      eye + (y - eye) * near + tilt * (up > 0 ? 1 : 0.5) * Math.sin(x / 240 + seed * 1.7 + y / 400) + out[1],
    ];
  };
}

const sheetLike = (ctx: Ctx): Ctx => {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [ctx.canvas.width, ctx.canvas.height];
  const made = canvas.getContext('2d') as Ctx;
  made.setTransform(ctx.getTransform());
  return made;
};
/** Thin strokes that run out along the edge of something, as a brush leaves them that has little paint. */
function dry(ctx: Ctx, spots: readonly Spot[], colour: string, roll: () => number): void {
  spots.forEach((from, i) => {
    const to = spots[(i + 1) % spots.length] as Spot;
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const long = Math.hypot(dx, dy);
    const [ux, uy] = [dx / long, dy / long];
    for (let at = roll() * 90; at < long - 20; at += 50 + roll() * 130) {
      const [x, y] = [from[0] + ux * at, from[1] + uy * at];
      const reach = Math.min(long - at, 50 + roll() * 110);
      const off = (1.5 + roll() * 5.5) * (roll() > 0.25 ? 1 : 0.4);
      // On both sides of it, whichever way round it is told.
      for (const side of [-1, 1])
        shape(
          ctx,
          [
            [x, y],
            [x + ux * reach * 0.35 - uy * off * side, y + uy * reach * 0.35 + ux * off * side],
            [x + ux * reach, y + uy * reach],
          ],
          colour,
        );
    }
  });
}

/** The same place on a stage: everything that is drawn in it bends and is lit in the same way. */
export function staged(plan: PlacePlan, stage: Stage): PlacePlan {
  const bend = bendOf(stage);
  const { light } = stage;
  const footed = (id: string, foot?: number) => (foot ? { foot: bend(stage.at?.[id] ?? 960, foot)[1] } : {});
  const sheets = new Map<string, { takes: Ctx; adds: Ctx }>();
  const lightOn = (ctx: Ctx) => {
    const { a, d, e, f } = ctx.getTransform();
    const key = [ctx.canvas.width, ctx.canvas.height, a, d, e, f].join();
    const known = sheets.get(key);
    if (known) return known;
    const [takes, adds] = [sheetLike(ctx), sheetLike(ctx)];
    const {
      dark,
      half = light.dark,
      halves = [],
      lit,
      warm = '#fff3d8',
      glow = '#ffcf7a',
      lamps = [],
    } = light;
    const { shines = [], dims = [], lifts = [] } = light;
    const rounded = (to: Ctx, x: number, y: number, r: number, tint: string) => {
      const [cx, cy] = bend(x, y);
      const round = to.createRadialGradient(cx, cy, 0, cx, cy, r);
      round.addColorStop(0, tint);
      round.addColorStop(0.45, `${tint}b0`);
      round.addColorStop(1, `${tint}00`);
      to.fillStyle = round;
      to.fillRect(cx - r, cy - r, 2 * r, 2 * r);
    };
    const roll = dice(4711 + (stage.seed ?? 0) * 100);
    takes.fillStyle = dark;
    takes.fillRect(-200, -200, 2320, 1480);
    // The darkest is above and below, where nothing is to be done.
    for (const [from, to, by] of [
      [-20, 300, 0.62],
      [1090, 850, 0.5],
    ] as const) {
      const fade = takes.createLinearGradient(0, from, 0, to);
      fade.addColorStop(0, `rgb(6 8 30 / ${by * 100 * (light.deep ?? 1)}%)`);
      fade.addColorStop(1, 'rgb(6 8 30 / 0%)');
      takes.fillStyle = fade;
      takes.fillRect(-200, Math.min(from, to) - 200, 2320, Math.abs(to - from) + 200);
    }
    for (const { x, y, r } of lifts) rounded(takes, x, y, r, half);
    bending(takes, bend, () => {
      for (const one of halves) {
        shape(takes, one, half);
        dry(takes, one, half, roll);
      }
      for (const one of lit) {
        shape(takes, one, warm);
        dry(takes, one, warm, roll);
      }
      for (const one of dims) shape(takes, one, half);
      for (const one of shines) shape(takes, one, warm);
    });
    bending(adds, bend, () => {
      for (const one of [...lit, ...shines]) shape(adds, one, glow);
    });
    for (const { x, y, r, colour = warm } of lamps) {
      rounded(takes, x, y, r, colour);
      rounded(adds, x, y, r, glow);
    }
    const made = { takes, adds };
    sheets.set(key, made);
    return made;
  };
  const laid = (ctx: Ctx, from: Ctx, how: GlobalCompositeOperation, alpha = 1) => {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = how;
    ctx.globalAlpha = alpha;
    ctx.drawImage(from.canvas, 0, 0);
    ctx.restore();
  };
  /** Draws it by itself, lets the light fall on it, and lays it where it belongs. */
  const on =
    (paints: readonly Paint[]): Paint =>
    (ctx) => {
      const { takes, adds } = lightOn(ctx);
      const alone = sheetLike(ctx);
      bending(alone, bend, () => {
        for (const paint of paints) {
          alone.save();
          paint(alone);
          alone.restore();
        }
      });
      const seen = sheetLike(ctx);
      laid(seen, alone, 'source-over');
      // What one sees through, such as a shadow, has to be whole while its colour is changed. At the end it is as thin as it was.
      for (let i = 0; i < 5; i++) laid(seen, seen, 'source-over');
      laid(seen, takes, 'multiply');
      laid(seen, adds, 'soft-light', light.adds ?? 0.5);
      // Light falls only on what is there.
      laid(seen, alone, 'destination-in');
      laid(ctx, seen, 'source-over');
    };
  return {
    ...plan,
    draw: [on(plan.draw)],
    layers: [
      ...(plan.layers ?? []).map((layer) => ({
        ...layer,
        ...footed(layer.id, layer.foot),
        paint: [on(layer.paint)],
      })),
      ...(stage.front ? [{ id: 'front', foot: 3000, paint: [stage.front] }] : []),
    ],
    ...(plan.things && {
      things: Object.fromEntries(
        Object.entries(plan.things).map(([id, { paint, ...thing }]) => [
          id,
          { ...thing, ...footed(id, thing.foot), paint: [on(paint)] },
        ]),
      ),
    }),
  };
}

/** A large shape before everything, almost black, with a thin line of light along a part of its edge. */
export function before(
  ctx: Ctx,
  spots: readonly Spot[],
  {
    colour = '#14132a',
    edge,
    from = 0,
    to = 1,
    wide = 3,
  }: { colour?: string; edge?: string; from?: number; to?: number; wide?: number } = {},
): void {
  shape(ctx, path(spots), colour);
  if (edge) line(ctx, spots.slice(from, to + 1), wide, edge);
}
