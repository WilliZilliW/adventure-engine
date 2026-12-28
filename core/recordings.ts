import { both, faded, looped, RATE, type Stereo } from './synth';

/**
 * Real recordings in the plan of the sounds. A recording is known by the page it is from, and nothing goes into a game
 * without a licence that lets it be sold and changed. Where to look, and what each library asks, is in `docs/sound.md`.
 */
export interface Recording {
  /** The page it is from. It is written into the list of sources. */
  page: string;
  /** What it is called there. */
  title: string;
  by: string;
  /** `CC0`, `public domain` or `CC BY 4.0`. No other will do. */
  licence: string;
  /**
   * The file as it came, in the folder `recordings` beside the plan: its name, or how the name begins. An address of a
   * library that lets tools fetch is loaded into that folder.
   */
  file: string;
}

/** What is done with a recording before it goes into the game. */
export interface Trimmed {
  /** The seconds that are taken out of it. Several make several sounds of the same kind: single steps out of a walk. */
  cuts?: [from: number, to: number][];
  /** How long it comes and goes, in seconds. */
  fade?: [start: number, end: number];
  /** How much of its end is mixed into its beginning, so that it goes round without a seam. For the background. */
  overlap?: number;
}

export const isRecording = (is: unknown): is is Recording =>
  typeof is === 'object' && is !== null && 'page' in is;

/** Why a recording can not go into a game. Nothing if it can. */
export function licenceProblem({ licence, by, page, title }: Recording): string | undefined {
  const said = licence.trim();
  if (/\b(nc|nd|sa)\b|non-?commercial|no ?deriv|share ?alike/i.test(said))
    return `${said} does not let a game change it, sell it or keep its own licence`;
  if (!/^(cc0( 1\.0)?|public domain|cc by \d\.\d)$/i.test(said))
    return `${said || 'nothing'} is no licence that is known`;
  if (!page.startsWith('https://')) return 'the page it is from is missing';
  if (/^cc by/i.test(said) && !(by.trim() && title.trim())) return 'the maker and the title have to be named';
  return undefined;
}

/** Libraries that ask tools to keep their hands off the files. A person takes them from the page. */
const BY_HAND = ['bigsoundbank.com', 'lasonotheque.org', 'opengameart.org', 'freesound.org'];

/** Whether a tool may load the file. */
export function mayFetch(file: string): boolean {
  if (!file.startsWith('https://')) return false;
  const { hostname } = new URL(file);
  return !BY_HAND.some((host) => hostname === host || hostname.endsWith(`.${host}`));
}

/** One out of BigSoundBank, whose files have the number of the sound as their name. */
export const bigSoundBank = (id: number, title: string): Recording => ({
  page: `https://bigsoundbank.com/s${id}.html`,
  title,
  by: 'Joseph Sardin, BigSoundBank.com',
  licence: 'CC0',
  file: String(id).padStart(4, '0'),
});

/** The one of these files that is meant. The name can go on after what the plan says, but not with another number. */
export const fileOf = ({ file }: Recording, files: string[]): string | undefined => {
  const name = decodeURIComponent(file.slice(file.lastIndexOf('/') + 1));
  return files.includes(name)
    ? name
    : files.find((one) => one.startsWith(name) && !/^\d/.test(one.slice(name.length)));
};

/** How loud it is every ten milliseconds, in decibels. */
function levels(whole: Stereo): number[] {
  const long = RATE / 100;
  return Array.from({ length: Math.ceil(whole[0].length / long) }, (_, n) => {
    const power = whole.map((side) => {
      const some = side.subarray(n * long, (n + 1) * long);
      return some.reduce((sum, x) => sum + x * x, 0) / some.length;
    });
    return 10 * Math.log10(Math.max(...power, 1e-12));
  });
}

/**
 * Where something is heard in a recording, in seconds: every knock, every step. What hums and hisses between them does not
 * count. Parts that are nearer to each other than `apart` are one.
 */
export function momentsIn(whole: Stereo, apart = 0.12): [from: number, to: number][] {
  const all = levels(whole);
  const loud = Math.max(...all);
  if (loud < -90) return [];
  const still = all.toSorted((a, b) => a - b)[Math.floor(all.length / 10)] as number;
  // Well above the hiss of the room, but what is only a little softer than the rest is never taken for silence.
  const least = Math.min(loud - 25, Math.max(still + 12, loud - 45));
  const found: [number, number][] = [];
  all.forEach((level, n) => {
    if (level < least) return;
    const last = found.at(-1);
    if (last && n / 100 - last[1] < apart) last[1] = (n + 1) / 100;
    else found.push([n / 100, (n + 1) / 100]);
  });
  // A click of the machine is no step.
  return found.filter(
    ([from, to]) => Math.max(...all.slice(Math.round(from * 100), Math.round(to * 100))) > loud - 30,
  );
}

/** What the game gets out of a recording. Without `cuts` the silence before and after it goes. */
export function trimmed(
  whole: Stereo,
  { cuts, fade = [0.004, 0.06], overlap = 0 }: Trimmed,
  which = 0,
): Stereo {
  const cut = cuts?.[which];
  const moments = cut ? [cut] : momentsIn(whole);
  const [first, last] = [moments[0], moments.at(-1)];
  if (!first || !last) throw new Error('It is silent');
  // A little air, so that the very beginning is not cut off.
  const [before, after] = cut ? [0, 0] : [0.005, 0.03];
  const [from, to] = [first[0] - before, last[1] + after].map((s) => Math.max(0, Math.round(s * RATE)));
  const taken = both(whole, (side) => side.slice(from, to));
  if (taken[0].length === 0) throw new Error(`There is nothing from ${first[0]} to ${last[1]} s`);
  if (overlap === 0) return both(taken, (side) => faded(side, ...fade));
  if (overlap * 3 * RATE > taken[0].length)
    throw new Error('It is too short to go round with so much overlap');
  return looped(taken, overlap);
}

/** Everybody whose recordings are in a game, each once, with those first who have to be named. */
export const sourcesIn = (made: Record<string, { from?: Recording }>): Recording[] => {
  const all = Object.values(made).flatMap(({ from }) => (from ? [from] : []));
  return all
    .filter(({ page }, i) => all.findIndex((other) => other.page === page) === i)
    .sort((a, b) => Number(/^cc by/i.test(b.licence)) - Number(/^cc by/i.test(a.licence)));
};

/** Lines for `credits` of the presentation: what CC BY asks for, and thanks to the others. */
export const soundCredits = (made: Record<string, { from?: Recording }>): string[] => [
  ...new Set(
    sourcesIn(made).map(({ title, by, licence }) =>
      /^cc by/i.test(licence) ? `“${title}” by ${by}, ${licence}, shortened` : by,
    ),
  ),
];
