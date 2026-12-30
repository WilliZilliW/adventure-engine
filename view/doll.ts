import { type DollOf, posed, type Stance, stands, WALK, walks } from '../core/doll';
import { type Looked, lookedAt, PARTLY, type Picture, roomFor } from '../core/doll-look';
import { HEAD } from '../core/film';
import { FEELS, type Feeling } from '../core/person';
import type { Bend, Drawing, Move, Part, Pose } from '../core/puppet';
import { from, long, minus, plus, type Vec } from '../core/solid';
import type { DrawnPuppet } from './figures';

/**
 * Makes a figure out of a doll: every position is a picture of the same body, seen from the side of the picture that asks
 * for it. It shows a painter the positions (`films` of the plan), and what is painted is cut out by its outline.
 *
 * It takes some seconds to look at a doll, so a position is only drawn when somebody wants to see it.
 */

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
}

/** The mouths of somebody who speaks. The shut one is the face itself. */
const SPEAKS = ['a', 'o', 'e'];
const SHUT = 'blink';

type Side = 'side' | 'front' | 'other' | 'back';
type Named = [name: string, stance: Stance, farther?: number];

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
    walk: { ms = 1000, longer = 1.25, wide = 3.2 } = {},
    moves = {},
    feels = {},
    turned = PARTLY,
    look = 9,
    density = 2,
    idles,
  } = figure;
  /** Units of the game in a centimetre. */
  const by = tall / build.tall;
  const reach = roomFor(build.tall);
  const all: Record<string, Feeling> = { ...FEELS, ...feels };

  const seenAs = (side: Side): DrawnPuppet => {
    const way = { side: turned, front: 0, other: -turned, back: 180 }[side];
    const aside = side === 'side' ? -look : side === 'other' ? look : 0;
    // Whoever walks begins with the nearer foot ahead, and that is the left one of somebody who looks to the left.
    const first = side === 'other' ? WALK / 2 : 0;
    const apart = side === 'front' || side === 'back' ? Math.max(wide, 5) : wide;
    const steps = Array.from({ length: WALK }, (_, i) =>
      walks(build, first + i, { longer: side === 'side' || side === 'other' ? longer : 1, wide: apart }),
    );
    const rest = figure.stands ?? stands(build);
    const named: Named[] = [
      ['rest', rest],
      ...steps.map((stance, i): Named => [`walk-${i + 1}`, stance]),
      ...Object.entries(moves).flatMap(([name, { stances, farther }]) =>
        stances.map((stance, i): Named => [`${name}-${i + 1}`, stance, farther]),
      ),
    ];
    const known = new Map<string, Looked>();
    /** One look gives all the parts, so it is kept until each of them has been taken. */
    const lookAt = ([name, stance, farther]: Named, now: Feeling, key: string): Looked => {
      const kept = known.get(key);
      if (kept) return kept;
      const looked = lookedAt(posed(figure, { look: aside, ...stance }, now), {
        turned: way,
        scale: by * density,
        // Another face is another head, and everything below the shoulders is known.
        reach: key === name ? reach : { ...reach, down: -build.neck * 0.8 },
        ...(farther !== undefined && { farther }),
      });
      known.set(key, looked);
      return looked;
    };
    /** Where the neck comes out of the clothes, and how the head is held, both as they are seen. */
    const neckIn = (stance: Stance): { at: [number, number]; turn: number } => {
      const { bones } = posed(figure, { look: aside, ...stance });
      const [t, e] = [(way * Math.PI) / 180, (4 * Math.PI) / 180];
      const flat = ([x, y, z]: Vec): [number, number] => [
        x * Math.cos(t) + z * Math.sin(t),
        -(y * Math.cos(e) - (z * Math.cos(t) - x * Math.sin(t)) * Math.sin(e)),
      ];
      const low = from(bones.body, [0, build.neck - build.hip - 5, -1]);
      const [a, b] = [flat(bones.head.at), flat(plus(bones.head.at, bones.head.turn[1], 10))];
      return {
        at: flat(low).map((at) => at * by) as [number, number],
        turn: (Math.atan2(b[0] - a[0], a[1] - b[1]) * 180) / Math.PI,
      };
    };
    const still = neckIn(rest);
    const held = new Map(
      named.map(([name, stance]) => {
        const { at, turn } = neckIn(stance);
        // What nobody sees is not told, and the drawing stays as sharp as it was made.
        const more = Math.abs(turn - still.turn) < 1.5 ? 0 : turn - still.turn;
        return [name, { at, turn: more }] as const;
      }),
    );
    /** The parts are the same in every position, so one of them tells which there are. */
    const parts = posed(figure, rest).parts;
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
          density,
        };
      };
      const drawn = (one: Named, now: Feeling, key: string) => (): Drawing<HTMLCanvasElement> => {
        const { ground, parts: pictures } = lookAt(one, now, key);
        const picture = pictures.get(id);
        if (!picture) return { source: nothing(), joint: [0, 0], density };
        const { source, from: begins } = trimmed(picture);
        const { at, turn } = held.get(one[0]) as { at: [number, number]; turn: number };
        const joint = ground.map(
          (g, n) => g - (begins[n] as number) + (isHead ? (at[n] as number) * density : 0),
        ) as [number, number];
        return isHead ? turnedBack({ source, joint, density }, turn) : { source, joint, density };
      };
      for (const one of named) add(one[0], drawn(one, {}, one[0]));
      if (id !== HEAD) return drawings;
      const faces: [string, Feeling][] = [
        ...SPEAKS.map((mouth): [string, Feeling] => [`rest~${mouth}`, { mouth }]),
        [`rest~${SHUT}`, { eyes: 'shut' }],
        ...Object.entries(all).flatMap(([mood, feeling]): [string, Feeling][] => [
          [`rest~${mood}`, feeling],
          ...SPEAKS.map((mouth): [string, Feeling] => [`rest~${mood}~${mouth}`, { ...feeling, mouth }]),
          [`rest~${mood}~${SHUT}`, { ...feeling, eyes: 'shut' }],
        ]),
      ];
      for (const [name, feeling] of faces) add(name, drawn(['rest', rest], feeling, name));
      return drawings;
    };
    const poseFor = (name: string): Pose => {
      const { at, turn } = held.get(name) as { at: [number, number]; turn: number };
      const bend: Bend = { shows: name, x: at[0] - still.at[0], y: at[1] - still.at[1], turn };
      return Object.fromEntries(parts.map(({ id }) => [id, id === HEAD ? bend : { shows: name }]));
    };
    const framesOf = (name: string, count: number, loop = false): Move['frames'] => {
      const last = loop ? count : Math.max(count - 1, 1);
      const frames = Array.from({ length: count }, (_, i): [number, Pose] => [
        i / last,
        poseFor(`${name}-${i + 1}`),
      ]);
      return loop || count === 1 ? [...frames, [1, poseFor(`${name}-1`)]] : frames;
    };
    // While a foot is on the ground the body goes as far as the foot comes back, and that is seen partly from ahead.
    const [begins, ends] = [steps[0], steps[3]].map((stance) => stance?.ankles[first ? 1 : 0] as Vec) as [
      Vec,
      Vec,
    ];
    const stride = (long(minus([0, 0, begins[2]], [0, 0, ends[2]])) / 3) * WALK * by;
    return {
      tall,
      ...(side === 'other' && { faces: 'left' as const }),
      stride: side === 'side' || side === 'other' ? stride * Math.sin((turned * Math.PI) / 180) : stride,
      parts: parts.map(({ id, head }, front) => ({
        id,
        at: id === HEAD ? still.at : ([0, 0] as [number, number]),
        ...(head && id !== HEAD && { parent: HEAD }),
        front,
        shows: 'rest',
        drawings: drawingsOf(id, !!head),
      })),
      moves: {
        rest: { ms: 1000, loop: true, frames: [[0, poseFor('rest')]] },
        walk: { ms, loop: true, flows: true, frames: framesOf('walk', WALK, true) },
        ...Object.fromEntries(
          Object.entries(moves).map(([name, { stances, farther: _, ...move }]) => [
            name,
            { ...move, frames: framesOf(name, stances.length, move.loop) },
          ]),
        ),
      },
      moods: Object.fromEntries(
        Object.entries(all).map(([mood, { head = 0 }]) => [
          mood,
          { [HEAD]: { adds: [mood], turn: side === 'other' ? -head : head } },
        ]),
      ),
      talk: { part: HEAD, adds: [...SPEAKS, ''] },
      blink: { [HEAD]: { adds: [SHUT] } },
      ...(idles && { idles }),
    };
  };
  return {
    ...seenAs('side'),
    sides: { front: seenAs('front'), other: seenAs('other'), back: seenAs('back') },
  };
}

/** The picture of a head that is held upright, for one that nods in the drawing. Whoever shows it turns it again. */
function turnedBack(one: Drawing<HTMLCanvasElement>, turn: number): Drawing<HTMLCanvasElement> {
  if (turn === 0) return one;
  const { source, joint } = one;
  // Turned round its neck it reaches further to one side than before.
  const room = Math.ceil(Math.max(source.width, source.height) * 0.3);
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [source.width + 2 * room, source.height + 2 * room];
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  ctx.imageSmoothingQuality = 'high';
  const neck = joint.map((at) => at + room) as [number, number];
  ctx.translate(...neck);
  ctx.rotate((-turn * Math.PI) / 180);
  ctx.drawImage(source, -joint[0], -joint[1]);
  return { ...one, source: canvas, joint: neck };
}
