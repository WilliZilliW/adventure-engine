import type { DialDef, Flags, GameState, Plain, PuzzleDef, Text } from './types';

/** Where every piece lies: the place, or nowhere yet, and how many steps it has been turned. */
export type Lying = Record<string, { in?: string; turn?: number }>;

type State<F extends Flags> = Readonly<GameState<F>>;

const now = <F extends Flags>(text: Text<F>, state: State<F>): string =>
  typeof text === 'function' ? text(state) : text;

/** What can be written in more than one way is given with a line between them: `lamp|lantern`. */
const ways = (words: string): string[] => words.split('|').map((one) => one.trim());

/** The letters and the numbers of a word, without accents, capitals and whatever stands between them. */
const bare = (word: string): string =>
  word
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');

/** Whether one letter is wrong, missing, too many, or two of them have changed places. */
function slip(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [restA, restB] = [a.slice(i), b.slice(i)];
  if (restA.length > restB.length) return restA.slice(1) === restB;
  if (restA.length < restB.length) return restB.slice(1) === restA;
  if (restA.slice(1) === restB.slice(1)) return true;
  return restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2);
}

/**
 * Whether somebody has written what was meant. Capitals, accents, spaces and an article do not matter, and in a word of
 * five letters or more one mistake does not either. In numbers every one of them counts.
 */
export function sameWord(written: string, words: string): boolean {
  const plain = bare(written);
  if (plain === '') return false;
  const without = bare(written.trim().replace(/^(the|an?|der|die|das|le|la|les|el|los|las|il)\s+/i, ''));
  return ways(words).some((word) => {
    const right = bare(word);
    if (plain === right || without === right) return true;
    return right.length >= 5 && !/\p{N}/u.test(right) && (slip(plain, right) || slip(without, right));
  });
}

/** Turns one dial, and with it those that are joined to it. */
export function turnDial<F extends Flags>(
  dials: DialDef<F>[],
  at: readonly number[],
  dial: number,
  step: number,
): number[] {
  const next = [...at];
  const turn = (which: number, by: number) => {
    const faces = dials[which]?.faces.length ?? 1;
    next[which] = ((((next[which] ?? 0) + by) % faces) + faces) % faces;
  };
  turn(dial, step);
  for (const [other, by] of Object.entries(dials[dial]?.turns ?? {})) turn(Number(other), by * step);
  return next;
}

/** How a puzzle stands before anybody has touched it. */
export function beginOf<F extends Flags>(puzzle: PuzzleDef<F>): Plain {
  if ('dials' in puzzle) return puzzle.dials.map(({ begin = 0 }) => begin);
  if ('pieces' in puzzle)
    return Object.fromEntries(
      Object.entries(puzzle.pieces).map(([id, { begin }]) => [
        id,
        { ...(begin?.in === undefined ? {} : { in: begin.in }), turn: begin?.turn ?? 0 },
      ]),
    );
  if ('word' in puzzle) return '';
  return 'timing' in puzzle ? 0 : puzzle.own.begin;
}

/** The pieces that there are now. Some of them may still have to be found. */
export const piecesOf = <F extends Flags>(puzzle: PuzzleDef<F>, state: State<F>): string[] =>
  'pieces' in puzzle
    ? Object.entries(puzzle.pieces)
        .filter(([, { when }]) => when === undefined || when(state))
        .map(([id]) => id)
    : [];

const answersOf = <F extends Flags>(puzzle: PuzzleDef<F>, state: State<F>): number[] =>
  'dials' in puzzle ? (typeof puzzle.answer === 'function' ? puzzle.answer(state) : puzzle.answer) : [];

/** Whether a piece lies where it belongs, and the right way up. */
export function liesRight<F extends Flags>(puzzle: PuzzleDef<F>, at: Plain, id: string): boolean {
  if (!('pieces' in puzzle)) return false;
  const lying = (at as Lying)[id];
  const { turns = 1 } = puzzle.pieces[id] ?? {};
  if (lying?.in === undefined || (lying.turn ?? 0) % turns !== 0) return false;
  return [puzzle.answer[id] ?? []].flat().includes(lying.in);
}

/** Whether a puzzle stands as it should. */
export function isRight<F extends Flags>(puzzle: PuzzleDef<F>, at: Plain, state: State<F>): boolean {
  if ('dials' in puzzle) return answersOf(puzzle, state).every((face, i) => (at as number[])[i] === face);
  if ('word' in puzzle) return typeof at === 'string' && sameWord(at, now(puzzle.word, state));
  if ('timing' in puzzle) return Number(at) >= (puzzle.timing.times ?? 1);
  if ('own' in puzzle) return puzzle.own.right(at, state);
  const there = piecesOf(puzzle, state);
  return Object.keys(puzzle.answer).every((id) => there.includes(id) && liesRight(puzzle, at, id));
}

/** How a puzzle stands when it is solved. Undefined if it can not be solved yet, because a piece is missing. */
export function solutionOf<F extends Flags>(puzzle: PuzzleDef<F>, state: State<F>): Plain | undefined {
  if ('dials' in puzzle) return answersOf(puzzle, state);
  if ('word' in puzzle) return ways(now(puzzle.word, state))[0];
  if ('timing' in puzzle) return puzzle.timing.times ?? 1;
  if ('own' in puzzle) return puzzle.own.answer;
  const there = piecesOf(puzzle, state);
  const wanted = Object.keys(puzzle.answer);
  if (!wanted.every((id) => there.includes(id))) return undefined;
  /** Finds room for the rest of them, one after another. */
  const lay = (at: number, taken: string[]): Lying | undefined => {
    const id = wanted[at];
    if (id === undefined) return {};
    for (const place of [puzzle.answer[id] ?? []].flat()) {
      if (taken.includes(place)) continue;
      const rest = lay(at + 1, puzzle.places[place]?.many ? taken : [...taken, place]);
      if (rest) return { ...rest, [id]: { in: place, turn: 0 } };
    }
    return undefined;
  };
  const lying = lay(0, []);
  if (lying === undefined) return undefined;
  for (const id of there) lying[id] ??= {};
  return lying;
}

/** Whether the player says when it is ready. Otherwise a puzzle opens as soon as it stands right. */
export const isTried = <F extends Flags>(puzzle: PuzzleDef<F>): boolean =>
  'word' in puzzle || 'timing' in puzzle || puzzle.tries !== undefined;

/** Lays a piece in a place. What was there before goes where this one came from. */
export function layPiece(at: Lying, id: string, place: string | undefined, spare: readonly string[]): Lying {
  const from = at[id]?.in;
  const next = { ...at };
  // A place that takes any number of pieces is not in the way of anybody.
  if (place !== undefined && !spare.includes(place))
    for (const [other, { in: there, turn }] of Object.entries(at))
      if (other !== id && there === place)
        next[other] = { ...(from === undefined ? {} : { in: from }), turn };
  next[id] = { ...(place === undefined ? {} : { in: place }), turn: at[id]?.turn ?? 0 };
  return next;
}

/** For tests: puzzles that can not be solved, or that are solved before they begin. Must be empty. */
export function puzzleFaults<F extends Flags>(
  puzzles: Record<string, PuzzleDef<F>>,
  states: Iterable<State<F>>,
): string[] {
  const faults = new Set<string>();
  for (const state of states)
    for (const [id, puzzle] of Object.entries(puzzles)) {
      if (isRight(puzzle, beginOf(puzzle), state)) faults.add(`${id} is solved from the beginning`);
      const answer = solutionOf(puzzle, state);
      const { places } = 'pieces' in puzzle ? puzzle : {};
      if (answer === undefined && places) {
        const all = 'pieces' in puzzle ? Object.keys(puzzle.answer) : [];
        if (all.every((one) => piecesOf(puzzle, state).includes(one)))
          faults.add(`${id}: the pieces have no room where they belong`);
      }
      if (answer !== undefined && !isRight(puzzle, answer, state))
        faults.add(`${id}: its answer is not right`);
      if ('dials' in puzzle) {
        const right = answersOf(puzzle, state);
        if (right.length !== puzzle.dials.length || right.some((face, i) => !puzzle.dials[i]?.faces[face]))
          faults.add(`${id}: the answer has faces that the dials have not`);
        else if (!canTurnTo(puzzle.dials, beginOf(puzzle) as number[], right))
          faults.add(`${id}: the dials can not be turned to the answer`);
      }
      if ('pieces' in puzzle) {
        for (const [one, places] of Object.entries(puzzle.answer)) {
          if (!puzzle.pieces[one]) faults.add(`${id}: there is no piece ${one}`);
          for (const place of [places].flat())
            if (!puzzle.places[place]) faults.add(`${id}: there is no place ${place}`);
        }
        for (const [one, { begin }] of Object.entries(puzzle.pieces))
          if (begin?.in !== undefined && !puzzle.places[begin.in])
            faults.add(`${id}: ${one} begins in a place that is not there`);
      }
    }
  return [...faults];
}

/** Dials that turn others do not reach everything. Tries all ways of turning, up to a number that a game can have. */
function canTurnTo<F extends Flags>(dials: DialDef<F>[], from: number[], to: number[]): boolean {
  if (dials.every(({ turns }) => turns === undefined)) return true;
  const seen = new Set([from.join()]);
  const queue = [from];
  for (const at of queue) {
    if (at.join() === to.join()) return true;
    if (seen.size > 200_000) return true;
    for (const dial of dials.keys()) {
      const next = turnDial(dials, at, dial, 1);
      if (seen.has(next.join())) continue;
      seen.add(next.join());
      queue.push(next);
    }
  }
  return false;
}
