import type { FilmOf, Shot } from '../core/film';
import type { DrawnPuppet } from './figures';
import type { Layer } from './layers';
import type { Paint } from './look';

/** What a painter gets of one place: a drawing to paint over, and words. */
export interface PlacePlan {
  /** What is in it, as one would tell somebody who has to paint it. */
  words: string;
  light?: string;
  /** Draws it, with everything that stands in it. Figures are left out. */
  draw: Paint[];
  /**
   * The place at another hour, or after something has happened there: the name of the one that is painted first. This one is
   * then painted over that painting, in the light of the drawing here, and only what is drawn in another way here is drawn
   * into it. So both are seen to be the same place. `stays` covers what keeps its painting where the rest is something else
   * altogether, such as the ground under another sky. Without it that is everything. `anew` covers what has gone, come or
   * changed. Most of that is found without it, but not what is hard to see in the dark. With `only` nothing else is looked
   * for: a strong light, such as a fire by night, is easily taken for something else.
   */
  after?: { place: string; stays?: Paint[]; anew?: Paint[]; only?: boolean };
  /** What stands in front of the figures. It is cut out of the picture with the outline that is drawn here. */
  layers?: Omit<Layer, 'key' | 'box'>[];
  size?: [w: number, h: number];
  /**
   * How large a metre is. `eye` is the height of the eyes of whoever looks, where the ground would end if it were flat, and
   * `at: [750, 231]` says that something a metre high which stands at the height of 750 is 231 high in the picture. `see yard`
   * then puts sticks of a metre all over the place, and one sees what is too large and what is too small.
   */
  metre?: { eye: number; at: [y: number, high: number] };
  /**
   * What comes and goes. The place is painted without it. Then `sources` draws it into the finished painting, it is painted
   * there, and only it is cut out. The best names are those of the hotspots.
   */
  things?: Record<string, ThingPlan>;
  seed?: number;
  /** Other pictures for the painter to look at, from the folder of the look: `paintings/place-hall.webp`. */
  like?: string[];
  /** 0 to 1: how far the broad colours go back to those of the drawing. 0.35 without this. */
  keep?: number;
}

/** How high something of one metre is in the picture, if it stands on the ground at the height `y`. */
export const metreAt = ({ eye, at: [y0, high] }: NonNullable<PlacePlan['metre']>, y: number): number =>
  Math.max(0, (high * (y - eye)) / (y0 - eye));

/** Something in a place that is not always there, or that changes: what can be taken, a door that has been opened. */
export interface ThingPlan {
  /** What it is. `an old iron horseshoe on a nail over the door` */
  words: string;
  paint: Paint[];
  /** Where it meets the ground, if figures can go behind it. It is a part of the picture behind them without this. */
  foot?: number;
  /**
   * It is not painted yet, and is on no sheet: somebody has to agree to its drawing first, as with people and animals that
   * are drawn into a place. Until then the game shows it as it is drawn.
   */
  waits?: boolean;
  /**
   * So many times larger it is painted, on a sheet that shows only what is round it, and `cut` makes it small again. For
   * what is small in its place, such as sheep far away: a painter makes them as large as sheep in a picture usually are.
   */
  enlarged?: number;
  /**
   * It gets a sheet of its own. For what a painter makes like something else that is on the same sheet: veils of mist became
   * columns of smoke beside a fire that smoked.
   */
  alone?: boolean;
  /**
   * The finished painting of the same thing from near by, from the folder of the look: `paintings/place-suit.webp`. The
   * painter gets it as a second picture and paints the same thing small. It is alone on its sheet then.
   */
  like?: string;
  /**
   * 0 to 1: how far its broad colours go back to those of its drawing. None of the way without this. For what comes out in
   * the light of a day whatever was drawn: a white banner by night, a white cloth in the evening.
   */
  keep?: number;
}

/** Something that can be carried, as it is seen in the pocket. */
export interface ItemPlan {
  words: string;
  paint: Paint[];
  /** The size of the drawing. 200 x 200 without this. */
  size?: [w: number, h: number];
  /** It is never painted, because every line of it counts: what has to lie on something else, or be read. */
  stays?: boolean;
}

/** A piece of a place: the box round something in it, and what else has to be there for that. */
export interface PiecePlan {
  place: string;
  box: [x: number, y: number, w: number, h: number];
  things?: string[];
}

export interface SheetPlan {
  /** The names of the figures whose parts are on it. */
  who: string[];
  words: string;
  /** On how many sheets, if one makes the parts too small. */
  sheets?: number;
  seed?: number;
  like?: string[];
  /** 0.85 without this: people wear the same clothes on every sheet. */
  keep?: number;
}

/** `other` is the side that is seen when somebody looks the other way than in the drawings, which is to the left. */
export type Side = 'side' | 'front' | 'back' | 'other';
export type Detail = string | { words: string; seen: Side[] };

/** A figure that is painted anew in every position, instead of being put together from parts. */
export interface FilmPlan extends FilmOf {
  /** Who it is: age, build, hair, clothes from head to foot. The same words for every sheet. */
  words: string;
  /**
   * What must be the same in every position, one by one, with its number, its place and its colour: `three brass buttons
   * down the front of the jacket`. Whoever paints is asked to take care of each. All of them have to be in the drawing too:
   * what is only told comes out differently every time. `seen` tells from which sides, if not from all: a pocket on the chest
   * is seen from the side and from the front. Without it a painter puts one on the back as well. Whoever has pictures of
   * both sides has `other` too: a patch on the right sleeve is seen from the `side`, and not from the `other` one.
   */
  details?: Detail[];
  /**
   * What the face has, one by one: `freckles on both cheeks`, `large round eyes with black pupils`, `the smooth round cheeks of
   * a child`. It is told with the details, and once more with every single expression. What is not told there gets lost
   * there: freckles go, the eyes change their colour and a child grows old.
   */
  face?: string[];
  /**
   * Whose painted head this one has, by the name of that figure: a rider is the same one who walks about, and is painted much
   * smaller on a horse. The faces are taken from there and not painted again. Both dolls need the same head, turned the same
   * way, and the other one has every face that this one needs. Cut this one again when the other one is painted anew.
   */
  headOf?: string;
  /** An animal, or anything else that wears nothing: a horse, a dragon. The painter is told so. */
  bare?: boolean;
  /**
   * For whoever is as white as paper: a white horse, a sheet with a ghost in it. The painter leaves the green of the drawing
   * round it instead of pale paper, so that it is known where the white one ends.
   */
  pale?: boolean;
  /**
   * For an animal of which three or more stand on a page (`each`), what so many equal ones are called: `a flock of equal
   * hens`, `a group of equal white horses`. Without it a painter takes the page for a lesson in painting, from the bare lines
   * to the finished hen. It is not for people, unless they ride one.
   */
  flock?: string;
  /**
   * What somebody is made of who is not of flesh and blood: `rough bark with deep cracks, twigs for fingers and a crown of
   * small leaves`, `dented tin plates with rivets`. A painter who is asked for anatomy gives a tree muscles.
   */
  made?: string;
  /** On how many sheets. As few as it takes to be sharp on the screen without this. */
  sheets?: number;
  /**
   * How many positions stand on one sheet beside the finished figure. Then every sheet shows one side only, and the finished
   * one stands there as it is seen from that side. With two, a painter keeps an arm and a leg where they are drawn. Best with
   * a figure out of a doll (`view/doll.ts`).
   */
  each?: number;
  /**
   * With `each`: the sheets are as wide as it takes. For whoever is so long that two of them on a sheet of the usual size are
   * small: a horse, a dragon.
   */
  wide?: boolean;
  /**
   * With `each`: positions that are another one with something more on, by their name. What is new is drawn over the finished
   * painting of that other one, so everything else stays the same. `{ 'cloak-rest': { over: 'rest', words: 'a long green
   * cloak', also: ['cloak-sits'] } }`: whoever wears it in other positions too is painted beside this one.
   */
  dressed?: Record<string, { over: string; words: string; also?: string[] }>;
  seed?: number;
}

/**
 * Everything that is painted for one look of a game. `tools/art.mjs` draws it, whoever paints paints over it, and the same
 * tool cuts it out for the game.
 */
/** What of a figure is drawn for the game. Its moods and mouths are heads of their own. */
export interface DrawnPlan extends FilmOf {
  /** Pixels of the drawing for a unit of the game. */
  density?: number;
  /** Everything is as wide as this. */
  size?: readonly [w: number, h: number];
}

export interface ArtPlan {
  /** Where the work is kept, in the game: `art/gouache`. */
  folder: string;
  /** Where the finished pictures go, to be served with the game: `public/art/gouache`. */
  out: string;
  /** The file that tells the game where everything is: `src/show/gouache.json`. */
  cut: string;
  /** The manner, in the same words for every picture: with what it is painted, how the lines and the edges are. */
  style: string;
  /**
   * The manner of people and of loose things, where it needs other words than that of the places: no painter gives a face
   * `deep shadows full of half hidden detail`, and cloth and hair are not in any room. `style` without this.
   */
  people?: string;
  /**
   * What the simple shapes of people get from the painter. `real anatomy, hands, folds of cloth and hair` without this, which
   * is right for a style that is near to life. Heads that are cut large and angular become smaller and rounder by it: there
   * `folds of cloth, strands of hair and hands with fingers` is enough.
   */
  alive?: string;
  /**
   * Whoever writes on signs, labels and newspapers: a painter can not spell. With `drawn` all of them are blank on the sheets,
   * and `cut` lays the letters of the drawing over the painting.
   */
  letters?: 'drawn';
  /**
   * The light in the places, such as `warm evening light from the left`. A place can have its own. People and loose things are
   * painted in even light, because they go from one place to the next, and `tint` of a floor gives them its colour.
   */
  light?: string;
  /** The colour that the loose parts lie on. It must not be a colour of any of them. */
  paper?: string;
  /** The size of what is painted. Models want multiples of 16. */
  size?: [w: number, h: number];
  /**
   * How much wider the sheet of a place is than the picture, to the left and right and above and below: `[48, 32]`. The
   * drawing goes on there as in a mirror, and what is painted there is never used. A painter in watercolour leaves the edges
   * of the sheet ragged and white, whatever is asked for, and with this they do not reach the picture. Not without this.
   */
  bleed?: [x: number, y: number];
  figures?: Record<string, DrawnPuppet>;
  sheets?: Record<string, SheetPlan>;
  places?: Record<string, PlacePlan>;
  items?: Record<string, ItemPlan>;
  /**
   * What is seen more than once: small in its place, and large in the pocket, in a puzzle or in a picture of its own. It has
   * to be the same thing each time. `{ slate: [{ place: 'room', box: [420, 350, 150, 180] }, 'slate'] }`, where a word alone
   * is a carried thing or a picture of a puzzle. `see pairs` lays them side by side, drawn and painted.
   */
  pairs?: Record<string, (string | PiecePlan)[]>;
  /** By the name of the figure whose joints show the positions. */
  films?: Record<string, FilmPlan>;
  /**
   * Figures that go into the game just as they are drawn, by `tools/art.mjs draw`. It is the way for a game whose style is a
   * drawing, and for one that is played before anybody paints: a drawn film is loaded in a moment, and a doll takes
   * seconds for every position.
   */
  drawn?: Record<string, DrawnPlan>;
  /**
   * How the moods of the game's own look, for whoever paints the faces: `frosty: 'cold and offended, with half-shut eyes and
   * the corners of the mouth down'`. The moods that every ready body has are told already.
   */
  feelings?: Record<string, string>;
  /** The parts of figures that the game goes on drawing itself. The parts of the face without this. */
  leave?: RegExp;
}

/** What is asked of whoever paints: one picture. */
export interface Job {
  out: string;
  images: string[];
  prompt: string;
  w: number;
  h: number;
  seed: number;
}

/** What has been drawn for the painter, by the name in the plan. */
export interface Drawn {
  /** The names of the sheets. */
  sheets?: Record<string, string[]>;
  /** What is on the first sheet of somebody who is painted whole. */
  looks?: Record<string, Shot[]>;
  /** Their sheets, once there is a painting of the figure from all sides that goes into them. */
  films?: Record<string, string[]>;
  /** The sheets on which they look the other way, of those who are not turned over for it. */
  others?: Record<string, string[]>;
  /** The side that a sheet shows, by its name, for those that show only one. */
  seen?: Record<string, Side>;
  /** How large a sheet is that has not the usual size. */
  sizes?: Record<string, readonly [w: number, h: number]>;
  /** What somebody wears on a sheet that they do not always wear. `over`: only that is still to be painted there. */
  worn?: Record<string, { words: string; over?: boolean }>;
  /** Their faces, once there is that painting: each is a picture of its own, painted from the head in it. */
  heads?: Record<string, { name: string; face: Shot }[]>;
  /** For every place, the things on each of its further pictures. Only when the place itself has been painted. */
  things?: Record<string, string[][]>;
  /** The things on each sheet of carried ones. */
  items?: string[][];
  /** The sheets on which something is left blank, because its letters are drawn over the painting: `letters` of the plan. */
  blank?: string[];
}

/** The moods of the ready bodies, as one has to tell them to somebody who paints. The other names are used as they are. */
const FEELINGS: Record<string, string> = {
  glad: 'glad, with a warm smile',
  merry: 'laughing heartily, with half-shut eyes and a broad grin',
  cross: 'angry, with the brows pulled down and together, a hard look and the corners of the mouth down',
  sad: 'sad, with the inner ends of the brows raised, lowered eyes and the corners of the mouth down',
  afraid: 'terrified, with eyes wide open, raised brows and a small round mouth',
  amazed: 'astonished, with eyes wide open, brows high up and a round mouth',
  sly: 'sly, with a crooked smile, narrowed eyes and one raised brow',
  proud: 'proud and haughty, with lowered lids, raised brows and pressed lips',
};
const feeling = (mood: string, own?: Record<string, string>): string => own?.[mood] ?? FEELINGS[mood] ?? mood;

const MOUTHS: Record<string, string> = {
  a: 'The mouth is wide open, as in the middle of a loud word.',
  o: 'The mouth is open, small and round, as when somebody says "oh".',
  e: 'The mouth is half open, so that the teeth are seen.',
};

/** How large the picture of one face is. */
export const CLOSE = 512;

/** What is different in one face from the calm one. */
function faceIn({ mood, mouth, shut }: Shot, own?: Record<string, string>): string {
  const feels = mood ? `Now it is ${feeling(mood, own)}. That is seen from far away.` : 'It is still calm.';
  if (shut) return `${feels} Both eyes are shut.`;
  if (mouth === undefined) return `${feels} The mouth is ${mood === 'merry' ? 'as wide as that' : 'shut'}.`;
  return `${feels} It speaks. ${MOUTHS[mouth] ?? `The mouth is as in ${mouth}.`}`;
}

const count = ['no', 'one', 'two', 'three', 'four', 'five'];
/**
 * Somebody seen from the side is turned towards us as a whole. A face that turns alone gets a nose from the side and eyes from
 * the front, and nobody looks like that.
 *
 * `looks` is where somebody looks who is painted to both sides. A painter who hears "looks to the left" paints a profile, and
 * one who hears of a three-quarter view does not.
 *
 * Of an animal nobody is told how many eyes are seen: the farther one of a hen is behind its head, and whoever hears of both
 * paints a second one on the cheek.
 */
const viewOf = (
  { side, name }: Shot,
  looks?: { side: string; other: string },
  { whole = true, bare }: { whole?: boolean; bare?: boolean | undefined } = {},
): string => {
  if (side === 'front') return 'from the front';
  if (side === 'back') return 'from behind';
  if (bare && (looks || name === 'rest'))
    return `${whole ? 'whole from the head to the feet, ' : ''}turned ${looks ? `to the ${looks[side ?? 'side']} and ` : ''}partly towards us`;
  if (looks)
    return `in a three-quarter view turned towards the ${looks[side ?? 'side']}, ${whole ? 'whole from the head to the feet, so that the chest and both shoulders are seen, and both eyes' : 'so that both eyes are seen'}, the farther one narrower, with the nose and the mouth inside the face and the far cheek beyond them`;
  if (name !== 'rest')
    return 'from the same side in another position, with the whole body turned just as far towards us';
  return 'from the side with the whole body, from the head to the feet, turned partly towards us, so that the chest, both shoulders and both eyes are seen';
};

const detailWords = (detail: Detail): string => (typeof detail === 'string' ? detail : detail.words);
const FROM: Record<Side, string> = {
  side: 'from the side',
  other: 'from the other side',
  front: 'from the front',
  back: 'from behind',
};
/** A detail as it is told to whoever paints a picture on which the figure is seen from these sides. */
function detailFor(detail: Detail, sides: Side[], looks?: { side: string; other: string }): string[] {
  if (typeof detail === 'string') return [detail];
  const seen = detail.seen.filter((side) => sides.includes(side));
  if (seen.length === 0) return [];
  // Where it is seen on every figure of the picture, there is nothing to tell apart.
  if (detail.seen.length > 2 && seen.length === sides.length) return [detail.words];
  // What both sides and the front show is at the front. Told one by one, that takes the room of three other details.
  if (seen.length > 2 && sides.every((side) => side === 'back' || seen.includes(side)))
    return [`${detail.words}, on the front of the body`];
  const from = (side: Side) =>
    looks && (side === 'side' || side === 'other')
      ? `where the figure is turned towards the ${looks[side]}`
      : FROM[side];
  return [`${detail.words}, which is seen only ${seen.map(from).join(' and ')}`];
}

/** What the face has goes on being there in every expression. Whoever hears of the eyes opens them, so shut ones are not told. */
function faceStill(face: string[], shut?: boolean): string {
  const told = shut ? face.filter((words) => !/\beyes?\b/i.test(words)) : face;
  return told.length === 0
    ? ''
    : ` Take great care of what this face has. Each of these is still there, in the same place and just as clear: ${told.join('; ')}.`;
}

/** More letters than this, and the end is not read: this painter takes 512 pieces of words, of a good four letters each. */
const MOST = 2150;
/** The pictures whose words are too long for the painter. What is cut off is the end, and nobody is told. */
export const wordsTooLong = (jobs: Job[]): string[] =>
  jobs
    .filter(({ prompt }) => prompt.length > MOST)
    .map(({ out, prompt }) => `${out}: ${prompt.length} letters, and a painter reads about ${MOST}`);

/**
 * Words that a painter is known to take the wrong way. What is named is painted, also after `no`: `no pocket on the chest`
 * brought a pocket on the chest. And a comparison is painted as it stands: `a head like that of a horse` brought a mane.
 * A mood that nobody has told is only its name, and whoever keeps one eye shut in it is painted with two open ones.
 */
export function wordsToThinkOf({
  style,
  people,
  places = {},
  sheets = {},
  items = {},
  films = {},
  feelings = {},
}: ArtPlan): string[] {
  const all: [where: string, words: string][] = [
    ['style', style],
    ...(people ? [['people', people] as [string, string]] : []),
    ...Object.entries(places).flatMap(([name, { words, things = {} }]): [string, string][] => [
      [name, words],
      ...Object.entries(things).map(([id, thing]): [string, string] => [`${name}, ${id}`, thing.words]),
    ]),
    ...Object.entries({ ...sheets, ...items }).map(([name, { words }]): [string, string] => [name, words]),
    ...Object.entries(films).flatMap(([name, { words, face = [], details = [] }]) =>
      [words, ...face, ...details.map(detailWords)].map((some): [string, string] => [name, some]),
    ),
    ...Object.entries(feelings).map(([mood, words]): [string, string] => [mood, words]),
  ];
  const silent = Object.entries(films).flatMap(([name, { moods = [] }]) =>
    moods
      .filter((mood) => !feelings[mood] && !FEELINGS[mood])
      .map((mood) => `${name}: nobody tells how "${mood}" looks. Say it in \`feelings\``),
  );
  const strange = all.flatMap(([where, words]) =>
    words.split(/[.;,:]\s*/).flatMap((part) => {
      if (/\b(no|not|never|without|nothing|nobody|none)\b/i.test(part))
        return [`${where}: "${part}". What is named is painted. Say what is there instead`];
      if (/\b(like (a|an|that|those|the)|as if)\b/i.test(part))
        return [`${where}: "${part}". A comparison is painted as it stands. Describe the thing itself`];
      return [];
    }),
  );
  return [...strange, ...silent];
}

const NUMBERS =
  'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen'.split(' ');
const inWords = (count: number): string => NUMBERS[count - 1] ?? `${count}`;

/** So many things stand beside each other on a sheet with this many of them: as large as they go. */
export function acrossOf(count: number, [w, h]: [w: number, h: number]): number {
  const cell = (across: number) => Math.min(w / across, h / Math.ceil(count / across));
  return Array.from({ length: count }, (_, i) => i + 1).reduce(
    (best, across) => (cell(across) > cell(best) ? across : best),
    1,
  );
}

/**
 * Which row of a sheet the words speak of. One long list of things was painted as one long row: the second thing came twice,
 * the fourth moved, and some came that nobody had drawn, in eight paintings out of eight.
 */
function rowName(row: number, rows: number): string {
  if (row === 0) return 'Top row';
  if (row === rows - 1) return 'Bottom row';
  return rows === 3 ? 'Middle row' : `Row ${inWords(row + 1)} from the top`;
}

/** The words for a painter who paints over a drawing and must not move anything in it. */
export function jobsOf(
  plan: ArtPlan,
  {
    sheets = {},
    looks = {},
    films = {},
    others = {},
    seen = {},
    sizes = {},
    worn = {},
    heads = {},
    things = {},
    items = [],
    blank = [],
  }: Drawn,
): Job[] {
  const [w, h] = plan.size ?? [1344, 752];
  const [bx, by] = plan.bleed ?? [0, 0];
  const jobs: Job[] = [];
  const people = plan.people ?? plan.style;
  const manner = (like: string[]) =>
    like.length > 0 ? ' It is painted by the same hand and with the same colours as the other picture.' : '';
  const even = ', in soft even light';
  /** For a sheet on which there are signs and labels. */
  const signs = (name: string) =>
    blank.includes(name)
      ? ' Every sign, label and sheet of paper that is blank in the drawing stays blank, with no letters and no writing on it.'
      : '';
  for (const [name, { words, light = plan.light, seed = 4, like = [], after }] of Object.entries(
    plan.places ?? {},
  ))
    jobs.push({
      out: `paintings/place-${name}.webp`,
      images: [`sources/place-${name}.png`, ...like],
      prompt: `Repaint this picture as ${plan.style}${light ? `, in ${light}` : ''}. ${words}${manner(like)}${after ? ' Whatever in it is still only a flat simple shape becomes painted like the rest.' : ''} Keep the composition and every single thing exactly where it is, with the same size, shape and colour.${signs(`place-${name}`)}`,
      w: w + 2 * bx,
      h: h + 2 * by,
      seed,
    });
  for (const [name, rounds] of Object.entries(things)) {
    const { things: all = {}, seed = 4 } = plan.places?.[name] ?? {};
    rounds.forEach((ids, i) => {
      const words = ids.map((id) => all[id]?.words).join(', ');
      const near = ids.flatMap((id) => all[id]?.like ?? []);
      const same =
        near.length > 0
          ? ' It is the very same thing as in the second picture, seen from farther away: paint it exactly like that, with the same parts in the same places, the same materials and the same colours, but small, and take nothing else from the second picture.'
          : '';
      jobs.push({
        out: `paintings/things-${name}-${i + 1}.webp`,
        images: [`sources/things-${name}-${i + 1}.png`, ...near],
        prompt: `Finish ${same ? 'the first picture, a' : 'this'} ${plan.style.replace(/^(an?|the) /, '')}. Something in it is still only a flat simple shape without any paint on it: ${words}.${same} Repaint it with visible brushwork and all the detail of its material, brightly lit on the side where the light comes from, dark on the other side, and with a shadow on what it stands on. It keeps its place, size and outline. Everything else is finished already and stays exactly as it is.${signs(`things-${name}-${i + 1}`)}`,
        w,
        h,
        seed,
      });
    });
  }
  items.forEach((ids, i) => {
    const across = acrossOf(ids.length, [w, h]);
    const rows = Array.from({ length: Math.ceil(ids.length / across) }, (_, n) =>
      ids
        .slice(n * across, (n + 1) * across)
        .map((id) => plan.items?.[id]?.words)
        .join('; '),
    );
    const named = rows
      .map(
        (row, n) => `${rows.length > 1 ? `${rowName(n, rows.length)}, from` : 'From'} left to right: ${row}.`,
      )
      .join(' ');
    const each = ids.length === 1 ? 'the thing' : `each of its ${inWords(ids.length)} things`;
    jobs.push({
      out: `paintings/items-${i + 1}.webp`,
      images: [`sources/items-${i + 1}.png`],
      prompt: `Paint over the drawing, so that ${each} becomes the real thing, as ${people}${even}. ${named} Everything that is drawn stays exactly where it is drawn, at the same angle and of the same size, and nothing else is added. The background stays the flat sage green of the drawing from edge to edge, clean and empty, also right under the things.${signs(`items-${i + 1}`)}`,
      w,
      h,
      seed: 4,
    });
  });
  for (const [name, { words, seed = 4, like = [] }] of Object.entries(plan.sheets ?? {}))
    for (const one of sheets[name] ?? [])
      jobs.push({
        out: `paintings/sheet-${one}.webp`,
        images: [`sources/sheet-${one}.png`, ...like],
        prompt: `Repaint these loose pieces of paper puppets as ${people}${even}. ${words}${manner(like)} Keep every single piece exactly where it is, with the same outline, size and colour. The background stays plain empty paper of one even colour.`,
        w,
        h,
        seed,
      });
  const emptyFor = (pale?: boolean) =>
    `There are exactly as many figures as in the drawing. The background stays ${pale ? 'the flat sage green of the drawing' : 'one flat even colour'} from edge to edge, clean and empty, also between the feet and right under the soles.`;
  for (const [
    name,
    { words, details = [], face: has = [], bare, made, pale, flock, seed = 4 },
  ] of Object.entries(plan.films ?? {})) {
    const empty = emptyFor(pale);
    const same = made
      ? 'exactly the same shape, face, marks, things worn and colours'
      : bare
        ? 'exactly the same head, body, skin, marks and colours'
        : 'exactly the same clothes, with the same pockets, buttons, seams and colours wherever that side shows them, and the same hair, face and shoes';
    const alive = made
      ? `real substance: ${made}`
      : bare
        ? 'real anatomy, with muscles under the skin'
        : (plan.alive ?? 'real anatomy, hands, folds of cloth and hair');
    const first = looks[name] ?? [];
    const sides = first.map(({ side }): Side => side ?? 'side');
    const left = plan.figures?.[name]?.faces === 'left';
    const both = sides.includes('other')
      ? { side: left ? 'left' : 'right', other: left ? 'right' : 'left' }
      : undefined;
    /** Where it looks, also when it is painted to one side only. */
    const ways = both ?? { side: left ? 'left' : 'right', other: left ? 'right' : 'left' };
    /** What is told about the details on a picture that shows these sides. */
    const careOf = (shown: Side[], more: string[] = []): string => {
      // Whoever hears of eyes and freckles paints them, also at the back of a head.
      const face = shown.length === 1 && shown[0] === 'back' ? [] : has;
      const told = [...face, ...details, ...more].flatMap((detail) =>
        detailFor(detail, shown.length > 0 ? shown : ['side', 'front', 'back'], both),
      );
      return told.length > 0
        ? ` ${shown.length === 1 ? 'Take great care of the marks. Each' : 'Take great care of the details. Each of these is there wherever that side of the figure is seen, and'} always looks the same: ${told.join('; ')}.`
        : '';
    };
    const film = (one: string, prompt: string) =>
      jobs.push({
        out: `paintings/film-${one}.webp`,
        images: [`sources/film-${one}.png`],
        prompt: `${prompt} ${empty}`,
        w: sizes[one]?.[0] ?? w,
        h: sizes[one]?.[1] ?? h,
        seed,
      });
    film(
      `${name}-look`,
      `Repaint these simple dolls as ${people}${even}. One and the same figure is seen ${first.length === 1 ? 'once' : `${count[first.length] ?? first.length} times`}: ${first.map((shot, i) => (both && shot.side === 'other' && i > 0 ? `${bare ? 'turned to' : 'in a three-quarter view turned towards'} the ${both.other} in the same way` : viewOf(shot, bare ? ways : both, { bare }))).join(', then ')}. Every one of them has ${same}. ${words}${careOf(sides)} Give the simple shapes ${alive}. Keep every position, the direction in which each one looks, the size and the place exactly as they are.`,
    );
    // Asked to paint over it, a painter keeps to the drawing. Whoever hears of a walk paints the walk that they know.
    const drawn = made
      ? 'Every limb and every thing'
      : bare
        ? 'Every limb, spike, spot and claw'
        : 'Every arm, leg, hand and shoe and every pocket, button, collar and cuff';
    const its = made
      ? 'The shape, the marks, the things worn'
      : bare
        ? 'The head, the skin, the marks'
        : 'The clothes, the hair, the face';
    const positions = (one: string, shown: Side[]) =>
      film(
        one,
        `One and the same figure is seen in several positions. The first one is finished and stays exactly as it is. The others are still flat shapes in their own colours and wait for their paint. Paint each of them, also the last one, until it is as finished and as full of colour as the first one, and the same living figure by the same hand: ${people}${even}, with ${alive}. ${drawn} that is drawn stays exactly where it is drawn, at the same angle and of the same length. What is hidden in a drawing stays hidden. ${its} and all the colours are those of the finished one. ${words}${careOf(shown)}`,
      );
    /** A sheet that shows one side only: the finished figure on the left, and drawings beside it. */
    const oneSide = (one: string, side: Side) => {
      const on = worn[one];
      if (on?.over) {
        film(
          one,
          `Paint only what is still a flat drawing on this finished figure: ${on.words}. It becomes real, by the same hand as all the rest: ${people}${even}. It has soft folds where it is soft, and a little shade under it, and it keeps its place, its size and its outline. Everything else stays exactly as it is and as it is painted: every line and every mark, the outline, the size and the place, and above all the colours.`,
        );
        return;
      }
      const legs =
        side === 'side' || side === 'other'
          ? ' The leg that is drawn darker is the farther one: it passes behind the other leg and lies in its shade, in the same colours.'
          : '';
      const given = flock
        ? `${flock.charAt(0).toUpperCase()}${flock.slice(1)} stands in a row, every one of them complete and in the same full colours. The one on the left is painted already and stays exactly as it is. The others are still simple dolls. Repaint them just like the first one:`
        : // Whoever was told that they are drawings left the last one on the sheet as a drawing, in black lines without colour.
          'The same figure stands in a row in several positions, every one of them complete and in the same full colours. The one on the left is painted already and stays exactly as it is. The others are still flat shapes in their own colours and wait for their paint. Paint each of them, also the last one on the right, until it is as finished and as full of colour as the first one, and the same living figure by the same hand:';
      film(
        one,
        `${given} ${people}${even}. ${side === 'back' && !made && !bare ? 'Every arm, leg, hand and shoe and everything that is worn' : drawn} that is drawn stays exactly where it is drawn, at the same angle and of the same length. What is hidden in a drawing stays hidden, and the outline stays as it is drawn.${legs} ${its} and all the colours are those of the finished one. Each is seen ${viewOf({ name: 'rest', move: 'rest', at: 0, ...(side !== 'side' && { side }) }, ways, { whole: false, bare })}. ${words}${careOf([side], on && [on.words])}`,
      );
    };
    for (const one of films[name] ?? []) {
      const side = seen[one];
      if (side) oneSide(one, side);
      else
        positions(
          one,
          sides.filter((other) => other !== 'other'),
        );
    }
    for (const one of others[name] ?? [])
      if (seen[one]) oneSide(one, 'other');
      else positions(one, ['other']);
    // The calm one is the finished head itself. Whoever paints it once more paints somebody else.
    // What is told about the whole figure is not told here: whoever hears of shoes paints them, and the head becomes small.
    for (const { name: one, face } of (heads[name] ?? []).filter((head) => head.face.name !== 'rest')) {
      // Painters turn whoever opens the mouth towards us, and then the nose lies beside its place.
      const turned =
        face.side === 'front' || face.side === 'back' || made
          ? ''
          : ' The head is turned the same way and exactly as far as in the picture: the nose points to the same side, and the farther eye stays narrow, at the edge of the face.';
      jobs.push({
        out: `paintings/film-${one}.webp`,
        images: [`sources/film-${name}${face.side === 'other' ? '-other' : ''}-face.png`],
        prompt: `Change only the expression of this face. ${faceIn(face, plan.feelings)} It is the very same one as in the picture, and just as old.${faceStill(has, face.shut)}${face.shut ? '' : ' The eyes are painted in the same simple way as in the picture, large and of the same colour.'} Everything else stays exactly as it is and as it is painted: ${made ? 'the nose, everything that is worn, the surface and its colour' : `${bare ? 'the nose, the ears' : 'the hair, the nose, the ears, the clothes'}, the smoothness and the colour of the skin`}, the outline, the size and the place of the head.${turned} It is seen from just as near: the head and the shoulders fill the picture, and nothing below them is in it. The background stays empty.`,
        w: CLOSE,
        h: CLOSE,
        seed,
      });
    }
  }
  return jobs;
}
