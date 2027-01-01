import { type Doll, type DollOf, type DollPart, posed, type Stance, stands, WALK, walks } from '../core/doll';
import { type Looked, type Looking, lookedAt, PARTLY, type Picture, roomFor } from '../core/doll-look';
import { HEAD } from '../core/film';
import { FEELS, type Feeling } from '../core/person';
import type { Bend, Drawing, Move, Part, Pose } from '../core/puppet';
import { from, long, minus, plus, type Vec } from '../core/solid';
import type { DrawnPuppet } from './figures';

/**
 * Makes a figure out of a doll: every position is a picture of the same body, seen from the side of the picture that asks
 * for it. It shows a painter the positions (`films` of the plan), and what is painted is cut out by its outline.
 *
 * It takes some seconds to look at a doll, so a position is only drawn when somebody wants to see it. As long as nobody has
 * painted the figure the game shows it `rough`, this many pixels high, or whoever plays would wait for a minute in every room.
 */
const ROUGH = 240;

/** What a figure does besides standing and walking. */
export type DollMove = Omit<Move, 'frames'> & {
  stances: Stance[];
  /** How much of its colour the farther leg keeps, 0 to 1. Less tells legs apart that pass each other. All of it for a seat. */
  farther?: number;
};

export interface DollFigure extends DollOf {
  /** How high the figure is in units of the game. */
  tall: number;
  /** How it stands. With both arms down without this. */
  stands?: Stance;
  walk?: { ms?: number; longer?: number; wide?: number };
  moves?: Record<string, DollMove>;
  /** What only this one feels, or shows in another way than everybody. */
  feels?: Record<string, Feeling>;
  /** How far it is turned when it is seen from the side: 0 looks at us, and 90 is a pure profile. */
  turned?: number;
  /** How much further the head is turned to us than the body, in degrees. */
  look?: number;
  /** Pixels of a drawing for one unit. */
  density?: number;
  idles?: DrawnPuppet['idles'];
  /** With what it is drawn: the colour of the lines, and a shade on what looks away from the light. */
  drawn?: Drawn;
}
/** With what every position of a doll is drawn. */
export type Drawn = Pick<Looking, 'ink' | 'shade' | 'above' | 'outline' | 'faint'>;

/** The mouths of somebody who speaks. The shut one is the face itself. */
const SPEAKS = ['a', 'o', 'e'];
const SHUT = 'blink';

type Side = 'side' | 'front' | 'other' | 'back';
/** A position: how the doll is in it with any face, and how much of its colour the farther leg keeps. */
interface Position {
  name: string;
  doll: (now: Feeling) => Doll;
  farther?: number;
}

/** What is told of an animal, or of anything else that stands on no bones of a person. */
export interface BeastFigure {
  /** How high it is in units of the game, and how high the same is in centimetres. */
  tall: number;
  high: number;
  /**
   * Every position it is seen in: `rest`, `walk-1` and so on, and those of its moves. They are told how far it is turned, for
   * whoever puts the farther leg ahead so that both are seen.
   */
  positions: Record<string, (turned: number, now: Feeling) => Doll>;
  /** The positions of its walk go from `walk-1` on. `stride` is how far it goes in all of them together, in centimetres. */
  walk?: { steps: number; ms: number; stride: number };
  /** What else it does, and which positions that shows one after the other. */
  moves?: Record<string, Omit<Move, 'frames'> & { shows: string[] }>;
  /** How far round the point on the ground between its feet it reaches, and how far before and behind it, in centimetres. */
  reach: Looking['reach'];
  deep?: number;
  /** For whoever is always seen looking to the left. */
  faces?: 'left';
  /** From where else it is seen. From everywhere without this, and an empty list for whoever never turns. */
  sides?: ('front' | 'other' | 'back')[];
  /** The head is apart, with these faces, and turns round the place that `bones.head` tells. */
  feels?: Record<string, Feeling>;
  speaks?: string[];
  turned?: number;
  density?: number;
  idles?: DrawnPuppet['idles'];
  drawn?: Drawn;
}

/** Only what is not empty, and where that begins. A sleeve is a small part of the picture of somebody. */
function trimmed({ w, h, data }: Picture): { source: HTMLCanvasElement; from: [x: number, y: number] } {
  let [left, top, right, bottom] = [w, h, 0, 0];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (!data[(y * w + x) * 4 + 3]) continue;
      [left, right] = [Math.min(left, x), Math.max(right, x + 1)];
      [top, bottom] = [Math.min(top, y), Math.max(bottom, y + 1)];
    }
  if (right <= left) return { source: nothing(), from: [0, 0] };
  const source = document.createElement('canvas');
  [source.width, source.height] = [right - left, bottom - top];
  const image = new ImageData(new Uint8ClampedArray(data), w, h);
  source.getContext('2d')?.putImageData(image, -left, -top);
  return { source, from: [left, top] };
}
const nothing = (): HTMLCanvasElement => {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [1, 1];
  return canvas;
};

export function dollFigure(figure: DollFigure): DrawnPuppet {
  const {
    build,
    tall,
    steps: short = 1,
    walk: { ms = 1000, longer = 1.25, wide = 3.2 } = {},
    moves = {},
    feels = {},
    turned = PARTLY,
    look = 9,
    density = 2,
    idles,
    drawn,
  } = figure;
  /** Units of the game in a centimetre. */
  const by = tall / build.tall;
  const rest = figure.stands ?? stands(build);
  const seenAs = (side: Side): DrawnPuppet => {
    const way = { side: turned, front: 0, other: -turned, back: 180 }[side];
    const across = side === 'side' || side === 'other';
    const aside = side === 'side' ? -look : side === 'other' ? look : 0;
    // Whoever walks begins with the nearer foot ahead, and that is the left one of somebody who looks to the left.
    const first = side === 'other' ? WALK / 2 : 0;
    const steps = Array.from({ length: WALK }, (_, i) =>
      walks(build, first + i, {
        longer: (across ? longer : 1) * short,
        wide: across ? wide : Math.max(wide, 5),
      }),
    );
    const position = (name: string, stance: Stance, farther?: number): Position => ({
      name,
      doll: (now) => posed(figure, { look: aside, ...stance }, { ...now, turned: way }),
      ...(farther !== undefined && { farther }),
    });
    // While a foot is on the ground the body goes as far as the foot comes back, and that is seen partly from ahead.
    const [begins, ends] = [steps[0], steps[3]].map((stance) => stance?.ankles[first ? 1 : 0] as Vec) as [
      Vec,
      Vec,
    ];
    const stride = (long(minus([0, 0, begins[2]], [0, 0, ends[2]])) / 3) * WALK * by;
    return pictured({
      tall,
      by,
      density,
      way,
      reach: roomFor(build.tall),
      left: side === 'other',
      stride: across ? stride * Math.sin((turned * Math.PI) / 180) : stride,
      positions: [
        position('rest', rest),
        ...steps.map((stance, i) => position(`walk-${i + 1}`, stance)),
        ...Object.entries(moves).flatMap(([name, { stances, farther }]) =>
          stances.map((stance, i) => position(`${name}-${i + 1}`, stance, farther)),
        ),
      ],
      walk: { steps: WALK, ms },
      moves: Object.fromEntries(
        Object.entries(moves).map(([name, { stances, farther: _, ...move }]) => [
          name,
          { ...move, shows: stances.map((_, i) => `${name}-${i + 1}`) },
        ]),
      ),
      /** Where the neck comes out of the clothes. */
      neck: [build.neck - build.hip - 5, build.neck * 0.8],
      feels: { ...FEELS, ...feels },
      speaks: SPEAKS,
      ...(idles && { idles }),
      ...(drawn && { drawn }),
    });
  };
  return {
    ...seenAs('side'),
    sides: { front: seenAs('front'), other: seenAs('other'), back: seenAs('back') },
    ...(density * tall > ROUGH && { rough: () => dollFigure({ ...figure, density: ROUGH / tall }) }),
    apart: {
      body: () =>
        dollFigure({ ...figure, dressed: (bones, now) => figure.dressed(bones, now).filter(isBody) }),
      head: () =>
        dollFigure({ ...figure, dressed: (bones, now) => figure.dressed(bones, now).filter(isHead) }),
    },
  };
}
const isHead = ({ head }: DollPart): boolean => !!head;
const isBody = (part: DollPart): boolean => !isHead(part);

/** Makes a figure out of an animal, or of anything else that is there in positions of its own. */
export function beastFigure(figure: BeastFigure): DrawnPuppet {
  const { tall, high, positions, walk, moves = {}, reach, deep, faces, idles, drawn } = figure;
  const { sides = ['front', 'other', 'back'], turned = PARTLY, density = 2, feels, speaks = [] } = figure;
  const by = tall / high;
  const seenAs = (side: Side): DrawnPuppet => {
    const mainly = faces === 'left' ? -turned : turned;
    const way = { side: mainly, front: 0, other: -mainly, back: 180 }[side];
    const across = Math.abs(Math.sin((way * Math.PI) / 180));
    return pictured({
      tall,
      by,
      density,
      way,
      reach,
      ...(deep !== undefined && { deep }),
      left: way < 0,
      ...(walk && { stride: walk.stride * by * (across || 1), walk }),
      positions: Object.entries(positions).map(([name, doll]) => ({
        name,
        doll: (now) => doll(way, { ...now, turned: way }),
      })),
      moves,
      ...((feels || speaks.length > 0) && { neck: [0, 0], feels: feels ?? {}, speaks }),
      ...(idles && { idles }),
      ...(drawn && { drawn }),
    });
  };
  return {
    ...seenAs('side'),
    ...(sides.length > 0 && { sides: Object.fromEntries(sides.map((side) => [side, seenAs(side)])) }),
    ...(density * tall > ROUGH && { rough: () => beastFigure({ ...figure, density: ROUGH / tall }) }),
  };
}

interface Pictured {
  tall: number;
  by: number;
  density: number;
  /** How far it is turned: 0 looks at us. */
  way: number;
  reach: Looking['reach'];
  deep?: number;
  left: boolean;
  positions: Position[];
  stride?: number;
  walk?: { steps: number; ms: number };
  moves: Record<string, Omit<Move, 'frames'> & { shows: string[] }>;
  /** Only for whoever has a head apart: how far over the middle of the body the neck begins, and what is below the picture of it. */
  neck?: [over: number, below: number];
  feels?: Record<string, Feeling>;
  speaks?: string[];
  idles?: DrawnPuppet['idles'];
  drawn?: Drawn;
}

/** A figure as it is seen from one side. */
function pictured(one: Pictured): DrawnPuppet {
  const { tall, by, density, way, reach, deep, left, positions, stride, walk, moves, neck, idles } = one;
  const { feels = {}, speaks = [], drawn: how = {} } = one;
  const known = new Map<string, Looked>();
  const calm = new Map<string, Doll>();
  const dollIn = ({ name, doll }: Position): Doll => {
    const made = calm.get(name) ?? doll({});
    calm.set(name, made);
    return made;
  };
  /** So much of a figure is looked at for another face: where its head is seen, and room for a mouth that opens. */
  const roundHead = (position: Position): Looking['reach'] => {
    const { w, h, parts: pictures } = lookAt(position, {}, position.name);
    let [first, last, top, bottom] = [w, -1, h, -1];
    for (const { id, head } of dollIn(position).parts) {
      const { data } = (head && pictures.get(id)) || { data: [] };
      for (let i = 3; i < data.length; i += 4) {
        if (!data[i]) continue;
        const [x, y] = [(i >> 2) % w, Math.floor((i >> 2) / w)];
        [first, last, top, bottom] = [
          Math.min(first, x),
          Math.max(last, x),
          Math.min(top, y),
          Math.max(y, bottom),
        ];
      }
    }
    if (last < 0) return reach;
    // In whole pixels, so that the same head is the same in every one of them.
    const room = Math.ceil(Math.max(last - first, bottom - top) * 0.25);
    const [sideways, upright] = [reach.left, reach.up];
    const scale = by * density;
    return {
      left: sideways - Math.max(first - room, 0) / scale,
      right: Math.min(last + room, w) / scale - sideways,
      up: upright - Math.max(top - room, 0) / scale,
      down: Math.min(bottom + room, h) / scale - upright,
    };
  };
  /** One look gives all the parts, so it is kept until each of them has been taken. */
  const lookAt = ({ name, doll, farther }: Position, now: Feeling, key: string): Looked => {
    const kept = known.get(key);
    if (kept) return kept;
    const looked = lookedAt(doll(now), {
      ...how,
      turned: way,
      scale: by * density,
      // Another face is another head, and everything else is known.
      reach: key === name ? reach : neck?.[1] ? { ...reach, down: -neck[1] } : roundHead({ name, doll }),
      ...(deep !== undefined && { deep }),
      ...(farther !== undefined && { farther }),
    });
    known.set(key, looked);
    return looked;
  };
  /** Where the neck comes out of the clothes, and how the head is held, both as they are seen. */
  const neckIn = (position: Position): { at: [number, number]; turn: number } => {
    if (!neck) return { at: [0, 0], turn: 0 };
    const { bones } = dollIn(position);
    const [t, e] = [(way * Math.PI) / 180, (4 * Math.PI) / 180];
    const flat = ([x, y, z]: Vec): [number, number] => [
      x * Math.cos(t) + z * Math.sin(t),
      -(y * Math.cos(e) - (z * Math.cos(t) - x * Math.sin(t)) * Math.sin(e)),
    ];
    const low = neck[0] ? from(bones.body, [0, neck[0], -1]) : bones.head.at;
    // A head that looks to one side nods along with its nose, and one that is seen from the front with its crown.
    const [a, b] = [flat(bones.head.at), flat(plus(bones.head.at, bones.head.turn[1], 10))];
    return {
      at: flat(low).map((at) => at * by) as [number, number],
      turn: (Math.atan2(b[0] - a[0], a[1] - b[1]) * 180) / Math.PI,
    };
  };
  const [first] = positions;
  if (!first) throw new Error('A doll needs at least one position');
  const still = neckIn(first);
  const held = new Map(
    positions.map((position) => {
      const { at, turn } = neckIn(position);
      // What nobody sees is not told, and the drawing stays as sharp as it was made.
      const more = Math.abs(turn - still.turn) < 1.5 ? 0 : turn - still.turn;
      return [position.name, { at, turn: more }] as const;
    }),
  );
  const heldIn = (name: string) => {
    const found = held.get(name);
    if (!found) throw new Error(`No position ${name}`);
    return found;
  };
  const faces: [string, Feeling][] = [
    ...speaks.map((mouth): [string, Feeling] => [`rest~${mouth}`, { mouth }]),
    [`rest~${SHUT}`, { eyes: 'shut' }],
    ...Object.entries(feels).flatMap(([mood, feeling]): [string, Feeling][] => [
      [`rest~${mood}`, feeling],
      ...speaks.map((mouth): [string, Feeling] => [`rest~${mood}~${mouth}`, { ...feeling, mouth }]),
      [`rest~${mood}~${SHUT}`, { ...feeling, eyes: 'shut' }],
    ]),
  ];
  /** Most parts are there in every position. Whatever is only in some of them, or in an open mouth, comes after those. */
  const parts = new Map(
    [...positions.map(dollIn), ...(neck ? faces.map(([, feeling]) => first.doll(feeling)) : [])].flatMap(
      (doll) => doll.parts.map((part) => [part.id, part]),
    ),
  );
  const drawingsOf = (id: string, isHead: boolean): Part<HTMLCanvasElement>['drawings'] => {
    const drawings: Part<HTMLCanvasElement>['drawings'] = {};
    /** Which drawings there are is known at once. A drawing is only made when somebody wants to see it. */
    const add = (name: string, make: () => Drawing<HTMLCanvasElement>) => {
      let made: Drawing<HTMLCanvasElement> | undefined;
      const its = () => {
        made ??= make();
        return made;
      };
      drawings[name] = {
        get source() {
          return its().source;
        },
        get joint() {
          return its().joint;
        },
        get made() {
          return made !== undefined;
        },
        density,
      };
    };
    const drawn = (position: Position, now: Feeling, key: string) => (): Drawing<HTMLCanvasElement> => {
      const { ground, parts: pictures } = lookAt(position, now, key);
      const picture = pictures.get(id);
      if (!picture) return { source: nothing(), joint: [0, 0], density };
      const { source, from: begins } = trimmed(picture);
      const { at, turn } = heldIn(position.name);
      const joint = ground.map(
        (g, n) => g - (begins[n] as number) + (isHead ? (at[n] as number) * density : 0),
      ) as [number, number];
      return isHead ? turnedBack({ source, joint, density }, turn) : { source, joint, density };
    };
    for (const position of positions) add(position.name, drawn(position, {}, position.name));
    // All of the head changes with the face, and not only the part with that name: the jaw and the eyes of an animal are apart.
    if (isHead && neck) for (const [name, feeling] of faces) add(name, drawn(first, feeling, name));
    return drawings;
  };
  const poseFor = (name: string): Pose => {
    const { at, turn } = heldIn(name);
    const bend: Bend = { shows: name, x: at[0] - still.at[0], y: at[1] - still.at[1], turn };
    return Object.fromEntries([...parts.keys()].map((id) => [id, id === HEAD ? bend : { shows: name }]));
  };
  const framesOf = (names: string[], loop = false): Move['frames'] => {
    const last = loop ? names.length : Math.max(names.length - 1, 1);
    const frames = names.map((name, i): [number, Pose] => [i / last, poseFor(name)]);
    return loop || names.length === 1 ? [...frames, [1, poseFor(names[0] as string)]] : frames;
  };
  return {
    tall,
    ...(left && { faces: 'left' as const }),
    ...(stride && { stride }),
    parts: [...parts.values()].map(({ id, head }, front) => ({
      id,
      at: id === HEAD ? still.at : ([0, 0] as [number, number]),
      ...(head && id !== HEAD && { parent: HEAD }),
      front,
      shows: 'rest',
      drawings: drawingsOf(id, !!head),
    })),
    moves: {
      rest: { ms: 1000, loop: true, frames: [[0, poseFor('rest')]] },
      ...(walk && {
        walk: {
          ms: walk.ms,
          loop: true,
          flows: true,
          frames: framesOf(
            Array.from({ length: walk.steps }, (_, i) => `walk-${i + 1}`),
            true,
          ),
        },
      }),
      ...Object.fromEntries(
        Object.entries(moves).map(([name, { shows, ...move }]) => [
          name,
          { ...move, frames: framesOf(shows, move.loop) },
        ]),
      ),
    },
    ...(neck && {
      moods: Object.fromEntries(
        Object.entries(feels).map(([mood, { head = 0 }]) => [
          mood,
          { [HEAD]: { adds: [mood], turn: left ? -head : head } },
        ]),
      ),
      ...(speaks.length > 0 && { talk: { part: HEAD, adds: [...speaks, ''] } }),
      blink: { [HEAD]: { adds: [SHUT] } },
    }),
    ...(idles && { idles }),
  };
}

/** The picture of a head that is held upright, for one that nods in the drawing. Whoever shows it turns it again. */
function turnedBack(one: Drawing<HTMLCanvasElement>, turn: number): Drawing<HTMLCanvasElement> {
  if (turn === 0) return one;
  const { source, joint } = one;
  const { width, height } = source;
  const by = (-turn * Math.PI) / 180;
  // Where its corners come. An eye is small and far from the neck, so it goes a long way for its size.
  const corners = [0, width].flatMap((x) =>
    [0, height].map((y): [number, number] => {
      const [dx, dy] = [x - joint[0], y - joint[1]];
      return [dx * Math.cos(by) - dy * Math.sin(by), dx * Math.sin(by) + dy * Math.cos(by)];
    }),
  );
  const side = (axis: 0 | 1, most: (...of: number[]) => number) => most(...corners.map((at) => at[axis]));
  const [left, top] = [Math.floor(side(0, Math.min)) - 2, Math.floor(side(1, Math.min)) - 2];
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(side(0, Math.max)) + 2 - left;
  canvas.height = Math.ceil(side(1, Math.max)) + 2 - top;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  ctx.imageSmoothingQuality = 'high';
  const neck: [number, number] = [-left, -top];
  ctx.translate(...neck);
  ctx.rotate(by);
  ctx.drawImage(source, -joint[0], -joint[1]);
  return { ...one, source: canvas, joint: neck };
}
