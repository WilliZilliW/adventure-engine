import { facesOf, headIn, headOf, type Shot, shotsOf } from '../../core/film';
import type { SideName } from '../../core/puppet';
import type { ArtPlan, DrawnPlan } from '../../view/art-plan';
import type { DrawnPuppet } from '../../view/figures';
import { type DrawnFilm, drawFilm } from '../../view/films';
import type { Cut } from '../../view/painted';
import { webp } from './cutting';
import { plan } from './drawn';
import { boundsOf, canvasOf } from './paint-over';

/**
 * Films without a painter: a figure is drawn in all of its positions once, and the game loads the pictures. Its body is drawn
 * without the head and the head without the body, so nothing is missing behind a head that nods or looks up.
 */

/** As wide as most graphics cards take it, also those of small computers. */
const SIZE = [2048, 2048] as const;
const NOTHING = 'rgba(0, 0, 0, 0)';

/** Only as high as it is used. */
function asHighAsUsed({ film, picture }: DrawnFilm): DrawnFilm['film'] & { picture: HTMLCanvasElement } {
  const [, top = 0, , high = 1] = boundsOf(picture) ?? [];
  const h = Math.min(film.size[1], Math.ceil((top + high + 16) / 16) * 16);
  return {
    ...film,
    size: [film.size[0], h],
    picture: canvasOf(film.size[0], h, (ctx) => ctx.drawImage(picture, 0, 0)),
  };
}

/** All of one figure. It gets as many sheets as it takes, and none of its drawings is made smaller for that. */
function drawnWhole(
  name: string,
  { density = 2, size: [w, h] = SIZE, ...of }: DrawnPlan,
): { name: string; film: DrawnFilm['film']; picture: HTMLCanvasElement }[] {
  const puppet = plan.figures?.[name];
  if (!puppet) throw new Error(`No figure ${name}`);
  const { moods = [], mouths = [] } = of;
  const apart = moods.length > 0 || mouths.length > 0 ? puppet.apart : undefined;
  const [body, heads] = [apart?.body() ?? puppet, apart?.head()];
  const lay = (from: DrawnPuppet, shots: Shot[]): DrawnFilm[] => {
    for (let sheets = 1; ; sheets++) {
      const films = drawFilm(from, shots, { w, h }, { sheets, paper: NOTHING, most: density });
      if (films.every(({ film }) => film.scale >= density * 0.98) || sheets > 12) return films;
    }
  };
  const bodies = lay(body, shotsOf(puppet, of)).map((drawn) => {
    const { picture, ...film } = asHighAsUsed(drawn);
    const shots = film.shots.map((one) => {
      const head = heads && headIn(puppet, one.shot);
      return head ? { ...one, head: { ...head, before: true as const } } : one;
    });
    return { film: { ...film, shots }, picture };
  });
  const sides: (SideName | undefined)[] = [
    undefined,
    ...(puppet.sides?.other ? (['other'] as const) : []),
    ...(['front', 'back'] as const).filter((side) => of.sides?.[side] !== undefined),
  ];
  const faces = heads
    ? sides.flatMap((side) => {
        const from = (side && heads.sides?.[side]) ?? heads;
        // Nobody sees a mouth from behind.
        const shots = side === 'back' ? [still(side)] : facesOf(puppet, of, side);
        const alone = headOf(from) as DrawnPuppet;
        return lay(
          alone,
          shots.map(({ side: _, ...shot }) => shot),
        ).map((drawn) => {
          const { picture, ...film } = asHighAsUsed(drawn);
          const seen = film.shots.map((one) => ({ ...one, shot: { ...one.shot, ...(side && { side }) } }));
          return { film: { ...film, shots: seen, heads: true as const }, picture };
        });
      })
    : [];
  return [
    ...bodies.map((one, i) => ({ ...one, name: `film-${name}-${i + 1}` })),
    ...faces.map((one, i) => ({ ...one, name: `film-${name}-heads-${i + 1}` })),
  ].map((one) => ({ ...one, name: one.name.replaceAll(' ', '-') }));
}
const still = (side: SideName): Shot => ({ name: 'rest', move: 'rest', at: 0, side });

/** The pictures of these figures, and where everything is in them. */
export function drawnInto(names: readonly string[]): {
  made: Record<string, string>;
  films: NonNullable<Cut['films']>;
} {
  const made: Record<string, string> = {};
  const films: NonNullable<Cut['films']> = {};
  for (const name of names) {
    const one = plan.drawn?.[name];
    if (!one) throw new Error(`${name} is not among \`drawn\` in the plan`);
    const all = drawnWhole(name, one);
    for (const { name: file, picture } of all) made[`out/${file}.webp`] = webp(picture);
    films[name] = all.map(({ name: file, film }) => ({ name: file, film }));
  }
  return { made, films };
}

/** What was there before, with what has been drawn now. Whoever is not in the plan any more goes. */
export function together({ drawn = {}, films = {} }: ArtPlan, before: Cut | undefined, now: Cut): Cut {
  const all = { ...before?.films, ...now.films };
  return {
    ...(before ?? { sheets: {}, places: {} }),
    films: Object.fromEntries(
      Object.entries(all)
        .filter(([name]) => drawn[name] || films[name])
        .sort(([a], [b]) => (a < b ? -1 : 1)),
    ),
  };
}
