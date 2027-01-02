import { apartFrom, toLab } from '../../core/colour';
import { facesOf, headIn, headOf, poseOf, type Shot, shotsOf } from '../../core/film';
import {
  type ArtPlan,
  acrossOf,
  CLOSE,
  type FilmPlan,
  type ItemPlan,
  type SheetPlan,
  type Side,
} from '../../view/art-plan';
import type { DrawnPuppet } from '../../view/figures';
import { type DrawnFilm, drawFilm, keyOf, reachOf, SPARE } from '../../view/films';
import { loadImage } from '../../view/painted';
import { drawSheets, FACE } from '../../view/sheets';
import { drawnOver, onlyWorn } from './dressed';
import { type Bounds, shareOut, type Wanted } from './enlarged';
import type { Piece } from './heads';
import {
  type Box,
  besideBy,
  boundsOf,
  type Ctx,
  canvasOf,
  cutOut,
  inLight,
  inSize,
  movedBy,
  offLargerSheet,
  pixelsOf,
  recoloured,
  type Round as Spot,
} from './paint-over';

/** Everything in the plan, drawn for whoever paints. The address says which plan: `?plan=/art/plan.ts`. */
export const plan = (await import(/* @vite-ignore */ new URLSearchParams(location.search).get('plan') ?? ''))
  .plan as ArtPlan;
if (!plan) throw new Error('The module has to export `plan`');
export const [W, H] = plan.size ?? [1344, 752];
/** What is painted round the picture of a place, and never used. */
export const bleed = plan.bleed ?? ([0, 0] as [number, number]);
/** So many pixels a painting of a place is looked for beside where it was drawn. */
const FAR = 14;
export const paper = plan.paper ?? '#e9e2d0';

/** So many times the usual width a sheet can have at most. What is larger takes a painter too long. */
const WIDEST = 1.4;
/** Painters like sizes that are a multiple of this. */
const EVEN = 16;
/** A sheet of which less than this part of the height is used is made lower. */
const LOW = 0.6;
/** The same for the first sheet of a figure, where no finished one shows the painter where somebody ends. */
const LOW_AT_FIRST = 0.9;

/**
 * A long low animal lies in the uppermost part of a sheet. A painter fills the empty paper below: a badger that was drawn
 * on its four feet stood upright on two in all eight paintings. So its sheet is only as high as it takes. The same with a
 * stout woman in a long skirt: she got bare legs under it, whatever the words said. What has been painted already on a
 * sheet of the usual height (`painted`) keeps that one.
 */
function asLowAs(
  draw: (high: number) => DrawnFilm,
  below = LOW,
  painted?: { width: number; height: number },
): DrawnFilm {
  const drawn = draw(H);
  if (painted && Math.abs(painted.height / painted.width - H / W) < 0.01) return drawn;
  const used = Math.max(...drawn.film.shots.map(({ at, size }) => at[1] + size[1]));
  if (used > H * below) return drawn;
  for (let high = Math.ceil(used / EVEN) * EVEN; high < H; high += EVEN)
    try {
      const low = draw(high);
      if (low.film.scale === drawn.film.scale) return low;
    } catch {
      // Not even the smallest drawing has room on so low a sheet.
    }
  return drawn;
}

/** Units round a thing that are taken along with it, for its shadow and its light. */
export const ROUND = 14;

export const chosen = (who: string[]): Record<string, DrawnPuppet> =>
  Object.fromEntries(
    who.map((name) => {
      const puppet = plan.figures?.[name];
      if (!puppet) throw new Error(`No figure ${name}`);
      return [name, puppet];
    }),
  );

export function sheetsOf(name: string, { who, sheets = 1 }: SheetPlan) {
  const drawn = drawSheets(chosen(who), { w: W, h: H }, { sheets, paper, leave: plan.leave ?? FACE });
  return drawn.map((one, i) => ({ ...one, name: drawn.length > 1 ? `${name}-${i + 1}` : name }));
}

/** How far round every drawing on a sheet is nothing else. A painted hand can be larger than the drawn one. */
function roomIn({ film }: DrawnFilm): number {
  let least = 60;
  for (const [i, { at, size }] of film.shots.entries())
    for (const other of film.shots.slice(i + 1)) {
      const across = Math.max(other.at[0] - at[0] - size[0], at[0] - other.at[0] - other.size[0]);
      const down = Math.max(other.at[1] - at[1] - size[1], at[1] - other.at[1] - other.size[1]);
      least = Math.min(least, Math.max(across, down) / 2);
    }
  return Math.max(SPARE, Math.floor(least));
}

/** Every position on a painted sheet, cut out of it. `heads` tells where the head is in each, in units from its feet. */
export function shotsOn(
  raw: HTMLCanvasElement,
  { film, mask: small }: DrawnFilm,
  heads: (shot: Shot) => Spot | undefined,
  { spare = SPARE, pale }: { spare?: number; pale?: boolean | undefined } = {},
) {
  const by = raw.width / film.size[0];
  const mask = inSize(small, raw.width, raw.height);
  return film.shots.map((one) => {
    const box = {
      x: Math.round((one.at[0] - spare) * by),
      y: Math.round((one.at[1] - spare) * by),
      w: Math.round((one.size[0] + 2 * spare) * by),
      h: Math.round((one.size[1] + 2 * spare) * by),
    };
    const moved = film.heads ? ([0, 0] as const) : movedBy(raw, mask, box, Math.min(box.w, box.h) * 0.5);
    // The paper with the drawing goes along, so that the two lie on each other again.
    const [there, along] = moved.some(Boolean)
      ? [
          { ...box, x: box.x + moved[0], y: box.y + moved[1] },
          canvasOf(mask.width, mask.height, (ctx) => ctx.drawImage(mask, moved[0], moved[1])),
        ]
      : [box, mask];
    const head = film.heads ? undefined : heads(one.shot);
    const { canvas, painted, drawn, covered } = cutOut(
      raw,
      along,
      there,
      // Whoever sits is not as high, but lies on as much ground as the others stand on.
      film.heads ? 0 : one.size[1] * by * 0.09,
      head && {
        x: (one.foot[0] + spare + head.x * film.scale) * by,
        y: (one.foot[1] + spare + head.y * film.scale) * by,
        r: head.r * film.scale * by,
      },
      pale,
    );
    // It stands where its own feet are. Heads are compared with each other instead.
    const foot: [number, number] = [one.foot[0], one.foot[1] + (film.heads ? 0 : painted[1] - drawn[1]) / by];
    const tall = (painted[1] - painted[0]) / (drawn[1] - drawn[0]);
    const piece: Piece = {
      source: canvas,
      joint: [(foot[0] + spare) * by, (foot[1] + spare) * by],
      density: film.scale * by,
    };
    return { one: { ...one, foot }, box, canvas, piece, tall, covered };
  });
}

interface Named {
  name: string;
  drawn: DrawnFilm;
  /** The only side that is seen on it. */
  seen?: Side;
  /** What is worn on it and not everywhere. `over`: it is drawn over a finished one, and nothing else is painted there. */
  worn?: { words: string; over?: boolean };
  /** Its painting, where not everything in that is taken. */
  made?: HTMLCanvasElement;
  /** Nobody paints it: it is a part of this painting, which is there already. */
  from?: string;
}

/** The sheets of somebody who looks one way, and the head from which the faces are painted that look there. */
export interface Way {
  /** `ann`, and `ann-other` for whoever looks the other way. */
  name: string;
  films: Named[];
  faces: Shot[];
  close?: Close;
}

/**
 * What is painted of somebody who is drawn whole in every position: first one sheet with them from all sides. When there
 * is a painting of that, also the sheets with their positions, a few large ones on each beside a finished one, and its
 * head, from which every face is painted. Whoever has a side of its own for looking the other way has all of that twice: the
 * finished one on a sheet looks where the others look.
 */
export async function filmsOf(
  name: string,
  { sheets, each, wide, dressed = {}, ...of }: FilmPlan,
): Promise<{
  look: Named;
  first: { shot: Shot; piece: Piece }[];
  /** None before there is a painting from all sides. */
  ways: Way[];
  /** What cannot be drawn before something else is painted. */
  waiting: string[];
}> {
  const puppet = plan.figures?.[name];
  if (!puppet) throw new Error(`No figure ${name}`);
  const size = { w: W, h: H };
  const { front, back, other } = puppet.sides ?? {};
  const still: Shot = { name: 'rest', move: 'rest', at: 0 };
  const shots = shotsOf(puppet, of);
  const all: Shot[] = [
    still,
    ...(front ? [{ ...still, side: 'front' } as const] : []),
    ...(other ? [{ ...still, side: 'other' } as const] : []),
    ...(back ? [{ ...still, side: 'back' } as const] : []),
  ];
  const raw = await painting(`film-${name}-look`);
  const look = {
    name: `${name}-look`,
    drawn: asLowAs(
      (h) =>
        drawFilm(
          puppet,
          all,
          { w: W, h },
          { paper, most: each ? Math.max(CLEAR, H / puppet.tall) : 2 },
        )[0] as DrawnFilm,
      LOW_AT_FIRST,
      raw,
    ),
  };
  if (!raw) return { look, first: [], ways: [], waiting: [] };
  const heads = headsOf(puppet, of);
  const painted = shotsOn(raw, look.drawn, heads, { spare: roomIn(look.drawn), pale: of.pale }).map(
    ({ one, piece }) => ({
      shot: one.shot,
      piece,
    }),
  );
  const ready = new Map(painted.map(({ shot, piece }) => [keyOf(shot), piece]));
  // Large enough for hands, buttons and pockets: what is only a few pixels large, a painter paints as they please.
  const large = look.drawn.film.scale * (each ? 1 : 0.9);
  const severalOn = (mine: Shot[]) => {
    const drawBodies = (n: number) => drawFilm(puppet, mine, size, { sheets: n, paper, painted: ready });
    let films = drawBodies(sheets ?? 1);
    if (sheets === undefined)
      for (let n = 2; n < 30 && (films[0] as DrawnFilm).film.scale < large; n++) films = drawBodies(n);
    return films.map((drawn) => ({ drawn }));
  };
  const waiting: string[] = [];
  /** Those who wear something more in some positions: first that is drawn over the finished one, and the others stand beside it. */
  const dressedIn = async (mine: Shot[], called: string): Promise<Named[]> => {
    const named = (wanted: string): Shot => {
      const shot = mine.find(({ name: one }) => one === wanted);
      if (!shot) throw new Error(`${name} has no position ${wanted} to be painted in`);
      return shot;
    };
    const plain = mine.filter(
      ({ name: one }) =>
        !Object.entries(dressed).some(([on, { also = [] }]) => one === on || also.includes(one)),
    );
    const pages: Omit<Named, 'name'>[] = besideFinished(puppet, plain, ready, {
      each: each ?? 1,
      wide,
      most: large,
      once: true,
    });
    const over: Named[] = [];
    for (const [one, { over: under, words, also = [] }] of Object.entries(dressed)) {
      const [shot, bare] = [named(one), named(under)];
      const piece = ready.get(keyOf(bare));
      if (!piece)
        throw new Error(
          `${under} is not on the first painting of ${name}, so ${one} can not be drawn over it`,
        );
      const page = {
        name: `${called}-${one}`,
        seen: shot.side ?? ('side' as const),
        worn: { words, over: true },
      };
      const {
        drawn,
        bare: finished,
        put,
      } = drawnOver(puppet, shot, bare, piece, {
        w: W,
        h: H,
        paper,
        most: look.drawn.film.scale,
      });
      const raw = await painting(`film-${page.name}`);
      const made = raw && onlyWorn(raw, finished, put);
      over.push({ ...page, drawn, ...(made && { made }) });
      const own = made && shotsOn(made, drawn, heads, of)[0]?.piece;
      if (own) ready.set(keyOf(shot), own);
      else if (also.length > 0) waiting.push(`film-${page.name}, before ${also.join(', ')}`);
      if (own)
        pages.push(
          ...besideFinished(puppet, [shot, ...also.map(named)], ready, {
            each: each ?? 1,
            wide,
            most: large,
            once: true,
          }).map((on) => ({ ...on, worn: { words } })),
        );
    }
    return [...over, ...pages.map((on, i) => ({ name: `${called}-${i + 1}`, ...on }))];
  };
  const wayOf = async (side?: 'other'): Promise<Way> => {
    const mine = shots.filter((shot) => (shot.side === 'other') === (side === 'other'));
    const called = side ? `${name}-${side}` : name;
    const isDressed = each !== undefined && Object.keys(dressed).length > 0;
    const films: Named[] = isDressed
      ? await dressedIn(mine, called)
      : (each ? besideFinished(puppet, mine, ready, { each, wide, most: large }) : severalOn(mine)).map(
          (one, i) => ({ name: `${called}-${i + 1}`, ...one }),
        );
    // Whoever does nothing but stand is in the first painting already.
    if (films.length === 0 || isDressed)
      films.unshift({
        name: `${called}-${isDressed ? 'rest' : 1}`,
        drawn: onlyThese(look.drawn, mine),
        from: look.name,
      });
    const faces = facesOf(puppet, of, side);
    const best = painted.find(({ shot }) => shot.side === side);
    return {
      name: called,
      films,
      faces,
      ...(faces.length > 0 && { close: closeOf(puppet, best, of.bare || !!of.made, of.made ? 1.2 : 1.5) }),
    };
  };
  const ways = [await wayOf(), ...(other ? [await wayOf('other')] : [])];
  return { look, first: painted, ways, waiting };
}

/** A sheet with only some of what stands on it. */
function onlyThese({ film, picture, mask }: DrawnFilm, shots: Shot[]): DrawnFilm {
  const mine = new Set(shots.map(keyOf));
  return { film: { ...film, shots: film.shots.filter(({ shot }) => mine.has(keyOf(shot))) }, picture, mask };
}

/** Pixels for a unit, if there is room: with a few on a sheet they may be as high as the sheet. A hen gets more of them. */
const CLEAR = 3;

/**
 * How somebody stands, painted once more beside the finished one. The first painting decides who somebody is. But a painter
 * who has seen nothing else yet cuts the clothes in another way than over the later drawings, and the collar would jump with
 * every first step. So the standing is painted like the steps, and takes the place of the first one in the game.
 */
export const AGAIN = 'rest-again';

/**
 * A few positions on a sheet, all of them seen from one side, with the finished figure as it is seen from there on the left.
 * All sheets have the same size of the figure, or it would grow and shrink while it walks. The finished one is painted once
 * more among the others, unless it is there only `once`.
 */
function besideFinished(
  puppet: DrawnPuppet,
  shots: Shot[],
  ready: Map<string, Piece>,
  { each, wide, most, once }: { each: number; wide?: boolean | undefined; most: number; once?: boolean },
): Omit<Named, 'name'>[] {
  const groups = [undefined, 'other', 'front', 'back'] as const;
  const sheets = groups.flatMap((side) => {
    const mine = shots.filter((shot) => shot.side === side);
    const first = mine.find((shot) => ready.has(keyOf(shot)));
    const others = mine.filter((shot) => shot !== first);
    const rest = [...others, ...(first && others.length > 0 && !once ? [{ ...first, name: AGAIN }] : [])];
    // Where one is left over, a painter fills the gap beside it with somebody else. So those of the first sheet stand there again.
    const gap = rest.length > each ? (each - (rest.length % each)) % each : 0;
    const full = [...rest, ...rest.slice(0, gap)];
    return Array.from({ length: Math.ceil(full.length / each) }, (_, i) => ({
      seen: side ?? ('side' as const),
      shots: [...(first ? [first] : []), ...full.slice(i * each, (i + 1) * each)],
    }));
  });
  const draw = (one: Shot[], scale: number, w = wide ? Math.floor((W * WIDEST) / EVEN) * EVEN : W) =>
    asLowAs((h) => drawFilm(puppet, one, { w, h }, { paper, painted: ready, most: scale })[0] as DrawnFilm);
  const scale = Math.min(most, ...sheets.map(({ shots: one }) => draw(one, most).film.scale));
  return sheets.map(({ seen, shots: one }) => {
    const drawn = draw(one, scale);
    if (!wide) return { seen, drawn };
    // Nobody gets a wider sheet than they need.
    const used = Math.max(...drawn.film.shots.map(({ at, size }) => at[0] + size[0]));
    for (let w = Math.max(W, Math.ceil(used / EVEN) * EVEN); w < drawn.film.size[0]; w += EVEN) {
      const narrow = draw(one, scale, w);
      if (narrow.film.scale === drawn.film.scale) return { seen, drawn: narrow };
    }
    return { seen, drawn };
  });
}

/** The head out of the first painting with its shoulders, large. Every face of somebody is painted from this picture. */
export interface Close {
  /** The position in that painting. */
  shot: Shot;
  /** What the painter gets to see. */
  picture: HTMLCanvasElement;
  /** Where the ground between the feet is in it, and how many pixels a unit has. */
  joint: [x: number, y: number];
  density: number;
}

/** The box round a head, from its joint on, and the middle of it from the ground between the feet on. In units. */
function boxOfHead(puppet: DrawnPuppet, shot: Shot, high: number, whole = false) {
  const held = headIn(puppet, shot);
  if (!held) return undefined;
  // The head of an animal is not on top of its neck but before it, and that of a tree has a crown, so it has to be measured.
  const [left, top, right, bottom] = whole
    ? reachOf(headOf(poseOf(puppet, shot).seen) as DrawnPuppet, { name: 'rest', move: 'rest', at: 0 })
    : [-high * 0.5, -high, high * 0.5, high * 0.16];
  const angle = (held.turn * Math.PI) / 180;
  const [across, up] = [(left + right) / 2, -(top + bottom) / 2];
  const middle = [
    held.at[0] + Math.cos(angle) * across + Math.sin(angle) * up,
    held.at[1] + Math.sin(angle) * across - Math.cos(angle) * up,
  ] as const;
  return { size: Math.max(right - left, bottom - top), middle };
}

/** How high the head of somebody is who stands. */
const highOf = (puppet: DrawnPuppet): number =>
  puppet.tall + (headIn(puppet, { name: 'rest', move: 'rest', at: 0 })?.at[1] ?? 0);

/** Where the head is in every position of a figure. */
export function headsOf(puppet: DrawnPuppet, { bare, made }: FilmPlan): (shot: Shot) => Spot | undefined {
  const high = highOf(puppet);
  return (shot) => {
    const box = boxOfHead(puppet, shot, high, bare || !!made);
    return box && { x: box.middle[0], y: box.middle[1], r: box.size / 2 };
  };
}

/** `whole` measures the head, however large it is, and `room` is how much more than that is seen. */
function closeOf(
  puppet: DrawnPuppet,
  best: { shot: Shot; piece: Piece } | undefined,
  whole: boolean | undefined,
  room: number,
): Close | undefined {
  if (!best) return undefined;
  const high = highOf(puppet);
  const box = boxOfHead(puppet, best.shot, high, whole);
  if (!box) return undefined;
  const { middle, size } = box;
  // The hair, the nose and the shoulders are seen, and there is paper round them.
  const density = CLOSE / (whole ? size * room : high * 1.9);
  const joint = middle.map((at) => CLOSE / 2 - at * density) as [number, number];
  const { source, joint: feet, density: fine } = best.piece;
  const picture = canvasOf(CLOSE, CLOSE, (ctx) => {
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, CLOSE, CLOSE);
    ctx.translate(...joint);
    ctx.scale(density / fine, density / fine);
    ctx.drawImage(source, -feet[0], -feet[1]);
  });
  return { shot: best.shot, picture, joint, density };
}

/** `ann-face`, and for the others `ann-face-cross-a`. */
export const faceName = (name: string, { name: face }: Shot): string =>
  [name, 'face', ...face.split('~').slice(1)].join('-');

export const placeOf = (name: string) => {
  const place = plan.places?.[name];
  if (!place) throw new Error(`No place ${name}`);
  const [w, h] = place.size ?? [1920, 1080];
  const draw = (paints: ((ctx: Ctx) => void)[], [wide, high]: [number, number]) =>
    canvasOf(wide, high, (ctx) => {
      ctx.scale(wide / w, high / h);
      for (const paint of paints) {
        ctx.save();
        paint(ctx);
        ctx.restore();
      }
    });
  const { layers = [] } = place;
  // With what stands in front as well: it is cut out of the same painting, so that the light is the same.
  const whole = (size: [number, number]) =>
    draw([...place.draw, ...layers.flatMap(({ paint }) => paint)], size);
  return { ...place, w, h, layers, drawn: draw, whole };
};

export const PAPER = toLab(
  ...([1, 3, 5].map((i) => Number.parseInt(paper.slice(i, i + 2), 16)) as [number, number, number]),
);

/** How much of what is drawn has the colour of the paper. It would be cut away with it. */
export function likePaper(mask: HTMLCanvasElement): number {
  const pixels = pixelsOf(mask);
  let [same, all] = [0, 0];
  for (let i = 0; i < pixels.length; i += 4) {
    if ((pixels[i + 3] as number) < 200) continue;
    all++;
    if (apartFrom(toLab(pixels[i] as number, pixels[i + 1] as number, pixels[i + 2] as number), PAPER) < 9)
      same++;
  }
  return same / Math.max(all, 1);
}

/** The things on one sheet. `view` is the part of the place that the sheet shows: all of it, unless they are enlarged. */
export interface Round {
  ids: string[];
  draw: (ctx: Ctx) => void;
  bounds: Map<string, Bounds>;
  view: Bounds;
}

/** The things of a place, in as few further pictures as it takes (`shareOut`). What waits is in none. */
export function thingsOf(name: string): Round[] {
  const { things = {}, w, h, drawn } = placeOf(name);
  const wanted = Object.entries(things)
    .filter(([, { waits }]) => !waits)
    .map(([id, { paint, enlarged, like, alone = !!like }]): [string, Wanted] => {
      const box = boundsOf(drawn(paint, [w, h]));
      if (!box) throw new Error(`The thing ${id} of ${name} is empty`);
      return [id, { box, by: enlarged, alone }];
    });
  const boxes = new Map(wanted.map(([id, { box }]) => [id, box]));
  return shareOut(wanted, [w, h], ROUND).map(({ ids, view }) => ({
    ids,
    view,
    bounds: new Map(ids.map((id) => [id, boxes.get(id) as Bounds])),
    draw: (ctx) => {
      const { width, height } = ctx.canvas;
      const [x, y, wide, high] = view;
      const all = drawn(
        ids.flatMap((id) => things[id]?.paint ?? []),
        [Math.round((width * w) / wide), Math.round((height * h) / high)],
      );
      ctx.drawImage(all, (-x * width) / wide, (-y * height) / high);
    },
  }));
}

/** What a sheet of things shows of a picture of the whole place. */
export const partOf = (
  picture: HTMLCanvasElement,
  name: string,
  [x, y, wide, high]: Bounds,
  [width, height] = [picture.width, picture.height],
): HTMLCanvasElement => {
  const { w, h } = placeOf(name);
  const [across, down] = [picture.width / w, picture.height / h];
  return canvasOf(width, height, (ctx) => {
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(picture, x * across, y * down, wide * across, high * down, 0, 0, width, height);
  });
};

/** So many carried things go on one sheet, and still have some detail. */
const MOST = 15;

/** Carried things on sheets, in a grid. */
export const drawnItem = ({ paint, size: [w, h] = [200, 200] }: ItemPlan): HTMLCanvasElement =>
  canvasOf(w, h, (ctx) => {
    for (const one of paint) {
      ctx.save();
      one(ctx);
      ctx.restore();
    }
  });
export function itemsOf(): {
  ids: string[];
  boxes: Box[];
  picture: HTMLCanvasElement;
  mask: HTMLCanvasElement;
}[] {
  const all = Object.entries(plan.items ?? {}).filter(([, { stays }]) => !stays);
  return Array.from({ length: Math.ceil(all.length / MOST) }, (_, n) => {
    const some = all.slice(n * MOST, (n + 1) * MOST);
    const across = acrossOf(some.length, [W, H]);
    const [cw, ch] = [W / across, H / Math.ceil(some.length / across)];
    const boxes = some.map((_one, i) => ({
      x: Math.round((i % across) * cw),
      y: Math.round(Math.floor(i / across) * ch),
      w: Math.floor(cw),
      h: Math.floor(ch),
    }));
    const mask = canvasOf(W, H, (ctx) =>
      some.forEach(([, { paint, size: [w, h] = [200, 200] }], i) => {
        const box = boxes[i] as Box;
        const by = Math.min((cw - 50) / w, (ch - 50) / h);
        ctx.save();
        ctx.translate(box.x + (cw - w * by) / 2, box.y + (ch - h * by) / 2);
        ctx.scale(by, by);
        for (const one of paint) {
          ctx.save();
          one(ctx);
          ctx.restore();
        }
        ctx.restore();
      }),
    );
    const picture = canvasOf(W, H, (ctx) => {
      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, W, H);
      ctx.drawImage(mask, 0, 0);
    });
    return { ids: some.map(([id]) => id), boxes, picture, mask };
  });
}

export const painting = async (name: string): Promise<HTMLCanvasElement | undefined> => {
  const { given } = window as unknown as { given?: Record<string, string> };
  const address = given ? given[name] : `/${plan.folder}/paintings/${name}.webp`;
  if (!address) return undefined;
  const found = await fetch(address, { method: 'HEAD' });
  // The server answers with its own page for what is not there.
  if (!found.ok || !found.headers.get('content-type')?.startsWith('image/')) return undefined;
  const image = await loadImage(address);
  return inSize(image, image.naturalWidth, image.naturalHeight);
};

/** What a place is painted over: the drawing of it, or the painting of the same place at the hour that comes `after`. */
export async function underPlace(name: string): Promise<HTMLCanvasElement | undefined> {
  const { after, whole, drawn } = placeOf(name);
  if (!after) return whole([W, H]);
  const base = await finishedPlace(after.place);
  if (!base) return undefined;
  return inLight(
    inSize(base, W, H),
    placeOf(after.place).whole([W, H]),
    whole([W, H]),
    after.stays && drawn(after.stays, [W, H]),
    after.anew && drawn(after.anew, [W, H]),
    after.only,
  );
}

/** A painting of a whole place, so that everything in it lies where it was drawn. */
export function laidBack(sheet: HTMLCanvasElement, under: HTMLCanvasElement): HTMLCanvasElement {
  const moved = besideBy(offLargerSheet(sheet, [W, H], bleed), under, FAR);
  return offLargerSheet(sheet, [W, H], bleed, moved);
}

/** The painting of a place with its broad colours brought back towards those of the drawing. Everything goes by this one. */
export async function finishedPlace(name: string): Promise<HTMLCanvasElement | undefined> {
  const sheet = await painting(`place-${name}`);
  if (!sheet) return undefined;
  const raw = laidBack(sheet, (await underPlace(name)) as HTMLCanvasElement);
  const { whole, keep = 0.35 } = placeOf(name);
  return recoloured(raw, whole([raw.width, raw.height]), (60 * raw.width) / W, keep);
}
