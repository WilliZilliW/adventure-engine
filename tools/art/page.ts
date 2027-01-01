import { HEAD, headIn, poseOf, type Shot, shotNamed, shotsOf } from '../../core/film';
import { type Laid, layOut } from '../../core/puppet';
import {
  CLOSE,
  type Drawn,
  type FilmPlan,
  type Job,
  jobsOf,
  metreAt,
  type PlacePlan,
  wordsTooLong,
  wordsToThinkOf,
} from '../../view/art-plan';
import type { DrawnPuppet } from '../../view/figures';
import { type DrawnFilm, drawFilm, reachOf } from '../../view/films';
import type { Cut } from '../../view/painted';
import { stamp } from '../../view/plain';
import { cutFilms, cutItems, cutPlaces, cutSheets, type Out, png } from './cutting';
import {
  bleed,
  faceName,
  filmsOf,
  finishedPlace,
  H,
  itemsOf,
  likePaper,
  paper,
  partOf,
  placeOf,
  plan,
  sheetsOf,
  thingsOf,
  underPlace,
  W,
} from './drawn';
import { isWritten, wordless } from './letters';
import { contact } from './looks';
import { merged, mergedJobs, namesIn } from './merged';
import { type Box, canvasOf, onLargerSheet } from './paint-over';
import { pairsOf } from './pairs';
import { drawnInto, together } from './ready';
import { type Tries, triedFaces } from './tries';

/**
 * The part of `tools/art.mjs` that needs a canvas. What is made waits in `window.made` until the tool has written it down.
 */

/** Where the sticks stand in a place, if nobody says where: near and far, from side to side. */
const STICKS = Array.from({ length: 15 }, (_, i): [x: number, near: number] => [
  0.04 + ((i * 0.382) % 1) * 0.92,
  [0.96, 0.72, 0.5, 0.32, 0.16][i % 5] as number,
]);

/**
 * A place as it is drawn, with sticks of one metre in it, in four parts. A word such as `640,700` puts one there, and every
 * other word is a thing. Without any thing all of them are seen.
 */
function seePlace(name: string, wanted: string[]): Record<string, string> {
  const { w, h, metre, things = {}, drawn, whole } = placeOf(name);
  const spots = wanted.filter((one) => /^[\d.]+,[\d.]+$/.test(one)).map((one) => one.split(',').map(Number));
  const ids = wanted.filter((one) => !one.includes(','));
  const strange = ids.filter((id) => !things[id]);
  if (strange.length > 0)
    throw new Error(`No ${strange.join(', ')} in ${name}. There are ${Object.keys(things).join(', ')}`);
  if (spots.length > 0 && !metre) throw new Error(`Say in the plan of ${name} how large a \`metre\` is`);
  const shown = ids.length > 0 ? ids : Object.keys(things);
  const picture = canvasOf(w, h, (ctx) => {
    ctx.drawImage(whole([w, h]), 0, 0);
    ctx.drawImage(
      drawn(
        shown.flatMap((id) => things[id]?.paint ?? []),
        [w, h],
      ),
      0,
      0,
    );
    if (!metre) return;
    const all =
      spots.length > 0 ? spots : STICKS.map(([x, near]) => [x * w, metre.eye + near * (h - metre.eye)]);
    ctx.fillStyle = '#ff2f6d';
    ctx.fillRect(0, metre.eye - 1, w, 2);
    for (const [x = 0, y = 0] of all.sort(([, a = 0], [, b = 0]) => a - b)) {
      const high = metreAt(metre, y);
      const wide = Math.max(3, high * 0.045);
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i % 2 ? '#ffffff' : '#ff2f6d';
        ctx.fillRect(x - wide / 2, y - (high * (i + 1)) / 4, wide, high / 4);
      }
    }
  });
  return { 'look/see.png': png(picture), notes: '[]' };
}

/** One figure in a few positions, as large as they go, or a place with everything in it. For somebody who is drawing it. */
/** Several figures on one line, as large as they are beside each other: `see ann,ben,cat rest walk-3`. */
function seeTogether(names: string[], wanted: string[]): Record<string, string> {
  const shown = names.flatMap((name) => {
    const puppet = plan.figures?.[name];
    if (!puppet) throw new Error(`No figure ${name}`);
    return (wanted.length > 0 ? wanted : ['rest']).map((text) => {
      const shot = shotNamed(puppet, text, (plan.films?.[name] ?? plan.drawn?.[name])?.moves);
      return { puppet, shot, reach: reachOf(puppet, shot) };
    });
  });
  const gap = 24;
  const across = shown.reduce((sum, { reach: [left, , right] }) => sum + right - left + gap, gap);
  const top = Math.max(...shown.map(({ reach }) => -reach[1])) + gap;
  const low = Math.max(...shown.map(({ reach }) => reach[3])) + gap;
  const by = Math.min(2, 2600 / across);
  const picture = canvasOf(across * by, (top + low) * by, (ctx) => {
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, across * by, (top + low) * by);
    let x = gap;
    for (const { puppet, shot, reach } of shown) {
      const { seen, pose } = poseOf(puppet, shot);
      stamp(ctx, seen as DrawnPuppet, pose, (x - reach[0]) * by, top * by, by);
      x += reach[2] - reach[0] + gap;
    }
  });
  return { 'look/see.png': png(picture), notes: '[]' };
}

async function see(name: string, wanted: string[], before?: Cut): Promise<Record<string, string>> {
  if (name === 'pairs') return { 'look/see.png': png(await pairsOf(wanted, before)), notes: '[]' };
  if (name.includes(',')) return seeTogether(name.split(','), wanted);
  const puppet = plan.figures?.[name];
  if (!puppet && plan.places?.[name]) return seePlace(name, wanted);
  if (!puppet)
    throw new Error(`No ${name}. There are ${Object.keys({ ...plan.figures, ...plan.places }).join(', ')}`);
  const shots = (wanted.length > 0 ? wanted : ['rest']).map((one) =>
    shotNamed(puppet, one, (plan.films?.[name] ?? plan.drawn?.[name])?.moves),
  );
  const [drawn] = drawFilm(puppet, shots, { w: W, h: H }, { paper, most: 4 });
  return { 'look/see.png': png((drawn as DrawnFilm).picture), notes: '[]' };
}

/** These names, or everything without any. */
function wantedOf(names: string[]): (name: string) => boolean {
  const known = namesIn(plan);
  const strange = names.filter((name) => !known.includes(name));
  if (strange.length > 0) throw new Error(`${strange.join(', ')}? In the plan are ${known.join(', ')}`);
  return (name) => names.length === 0 || names.includes(name);
}

/** Everything that whoever paints needs. With names only for those, and what was asked for the others `before` stays. */
async function sources(asked: string[] = [], before?: Job[]): Promise<Record<string, string>> {
  const wanted = wantedOf(asked);
  const made: Record<string, string> = {};
  const names: Record<string, string[]> = {};
  const notes: string[] = wordsToThinkOf(plan);
  for (const [name, sheet] of Object.entries(plan.sheets ?? {})) {
    if (!wanted(name)) continue;
    names[name] = [];
    for (const { name: one, picture, mask } of sheetsOf(name, sheet)) {
      made[`sources/sheet-${one}.png`] = png(picture);
      made[`sources/mask-${one}.png`] = png(mask);
      names[name].push(one);
    }
  }
  const blank: string[] = [];
  const places: string[] = [];
  for (const name of Object.keys(plan.places ?? {}).filter(wanted)) {
    const under = await underPlace(name);
    if (under) {
      places.push(name);
      if (isWritten(() => placeOf(name).whole([W, H]))) blank.push(`place-${name}`);
      made[`sources/place-${name}.png`] = png(onLargerSheet(under, bleed));
    } else
      notes.push(
        `${name} is painted over the painting of ${plan.places?.[name]?.after?.place}. Paint that one, and run \`sources\` again`,
      );
  }
  const tooPale = (what: string, mask: HTMLCanvasElement) => {
    const share = likePaper(mask);
    if (share > 0.15)
      notes.push(
        `${what} has nearly the colour of the paper in ${Math.round(share * 100)} % of it, and that is cut away. Draw it darker, or give the plan another \`paper\``,
      );
  };
  const things: Record<string, string[][]> = {};
  for (const name of places) {
    const rounds = thingsOf(name);
    if (rounds.length === 0) continue;
    const base = await finishedPlace(name);
    if (!base) {
      notes.push(`${name} has things that are drawn into its painting. Paint it, and run \`sources\` again`);
      continue;
    }
    rounds.forEach(({ draw, view }, i) => {
      const drawnInto = canvasOf(W, H, (ctx) => {
        ctx.drawImage(partOf(base, name, view, [W, H]), 0, 0);
        draw(ctx);
      });
      made[`sources/things-${name}-${i + 1}.png`] = png(drawnInto);
      if (isWritten(() => canvasOf(W, H, draw))) blank.push(`things-${name}-${i + 1}`);
    });
    things[name] = rounds.map(({ ids }) => ids);
  }
  const items = (wanted('items') ? itemsOf() : []).map(({ ids, boxes, picture, mask }, i) => {
    made[`sources/items-${i + 1}.png`] = png(picture);
    if (isWritten(() => itemsOf()[i]?.mask as HTMLCanvasElement)) blank.push(`items-${i + 1}`);
    ids.forEach((id, n) => {
      const { x, y, w, h } = boxes[n] as Box;
      const alone = canvasOf(w, h, (ctx) => ctx.drawImage(mask, -x, -y));
      tooPale(`The thing ${id}`, alone);
    });
    return ids;
  });
  // Whoever has sheets of their own is seen on those, and a doll takes a second to be looked at in each position. Whoever goes
  // into the game as drawn is seen there.
  for (const [name, puppet] of Object.entries(plan.figures ?? {}))
    if (wanted(name) && !plan.films?.[name] && !plan.drawn?.[name])
      made[`sources/figure-${name}.png`] = png(contact(puppet));
  const films: Record<string, string[]> = {};
  const others: Record<string, string[]> = {};
  const heads: NonNullable<Drawn['heads']> = {};
  const looks: Record<string, Shot[]> = {};
  const seen: NonNullable<Drawn['seen']> = {};
  const worn: NonNullable<Drawn['worn']> = {};
  const sizes: NonNullable<Drawn['sizes']> = {};
  const sized = ({ name, drawn }: { name: string; drawn: DrawnFilm }) => {
    const [w, h] = drawn.film.size;
    if (w !== W || h !== H) sizes[name] = [w, h];
  };
  for (const [name, film] of Object.entries(plan.films ?? {})) {
    if (!wanted(name)) continue;
    const { look, ways, waiting } = await filmsOf(name, film);
    for (const { name: one, drawn, from } of [look, ...ways.flatMap((way) => way.films)])
      if (!from) made[`sources/film-${one}.png`] = png(drawn.picture);
    if (waiting.length > 0) notes.push(`Paint these first, and run \`sources\` again: ${waiting.join('; ')}`);
    tooPale(`The figure ${name}`, look.drawn.mask);
    if (ways.length === 0)
      notes.push(
        `${name} is first painted from all sides, and that goes into every other sheet. Paint it, and run \`sources\` again`,
      );
    looks[name] = look.drawn.film.shots.map(({ shot }) => shot);
    sized(look);
    ways.forEach(({ name: way, films: all, faces, close }, i) => {
      (i === 0 ? films : others)[name] = all.filter(({ from }) => !from).map((one) => one.name);
      for (const film of all) {
        const { name: one, seen: side, worn: on } = film;
        sized(film);
        if (side) seen[one] = side;
        if (on) worn[one] = on;
      }
      if (!close || film.headOf) return;
      made[`sources/film-${way}-face.png`] = png(close.picture);
      heads[name] = [...(heads[name] ?? []), ...faces.map((face) => ({ name: faceName(way, face), face }))];
    });
  }
  const only = <T>(all: Record<string, T> = {}) =>
    Object.fromEntries(Object.entries(all).filter(([name]) => wanted(name)));
  const ready = Object.fromEntries(places.map((name) => [name, plan.places?.[name] as PlacePlan]));
  const some = { ...plan, places: ready, sheets: only(plan.sheets), films: only(plan.films) };
  const now = jobsOf(some, {
    sheets: names,
    looks,
    films,
    others,
    seen,
    sizes,
    worn,
    heads,
    things,
    items,
    blank,
  });
  const jobs = before && asked.length > 0 ? mergedJobs(plan, before, now, asked) : now;
  notes.push(...wordsTooLong(jobs));
  if (notes.length > 0) made.notes = JSON.stringify(notes);
  made['jobs.json'] = JSON.stringify(jobs, null, 1);
  return made;
}

/**
 * Cuts the paintings, and tells what does not look as it was asked for. With names only those are cut, and everything else
 * stays as it was cut `before`.
 */
async function cut(names: string[] = [], before?: Cut): Promise<Record<string, string>> {
  const wanted = wantedOf(names);
  const out: Out = { made: {}, cut: { sheets: {}, places: {}, open: [] }, notes: [] };
  await cutSheets(out, wanted);
  await cutFilms(out, wanted);
  if (wanted('items')) await cutItems(out);
  await cutPlaces(out, wanted);
  if (out.cut.open?.length === 0) delete out.cut.open;
  const all = before && names.length > 0 ? merged(plan, before, out.cut, names) : out.cut;
  return { ...out.made, cut: `${JSON.stringify(all)}\n`, notes: JSON.stringify(out.notes) };
}

/** Several versions of the faces of somebody, each as it would be in the game. */
async function tried(name: string, tries: Tries): Promise<Record<string, string>> {
  if (!plan.films?.[name]) throw new Error(`${name} is not painted whole`);
  const { pictures, best, told } = await triedFaces(name, tries);
  return {
    ...Object.fromEntries(
      Object.entries(pictures).map(([way, picture]) => [`look/tries-${way}.png`, png(picture)]),
    ),
    'look/best.json': `${JSON.stringify(best, null, 1)}\n`,
    notes: JSON.stringify(told),
  };
}

/** For the check: where the heads are in the drawings. */
const headsOf = (name: string) => {
  const puppet = plan.figures?.[name] as DrawnPuppet;
  return shotsOf(puppet, plan.films?.[name] ?? {}).map((shot) => headIn(puppet, shot));
};

/** For the check: where a point of a part is in every drawing on a sheet that is seen from this side, in pixels. */
const pointsOn = async (
  name: string,
  sheet: string,
  part: string,
  x: number,
  y: number,
  side?: Shot['side'],
) => {
  const { look, ways } = await filmsOf(name, plan.films?.[name] as FilmPlan);
  const film = [look, ...ways.flatMap(({ films }) => films)].find((one) => one.name === sheet)?.drawn.film;
  return film?.shots
    .filter(({ shot }) => shot.side === side)
    .map(({ shot, at, foot }) => {
      const { seen, pose } = poseOf(plan.figures?.[name] as DrawnPuppet, shot);
      const laid = layOut(seen, pose).find(({ id }) => id === part) as Laid;
      const angle = (laid.turn * Math.PI) / 180;
      const [dx, dy] = [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)];
      return [at[0] + foot[0] + (laid.x + dx) * film.scale, at[1] + foot[1] + (laid.y + dy) * film.scale];
    });
};

/** For the check: the drawing in the place of the painted head, with one of the faces. */
const faceOn = async (name: string, face: string) => {
  const puppet = plan.figures?.[name] as DrawnPuppet;
  const { ways } = await filmsOf(name, plan.films?.[name] as FilmPlan);
  const way = ways.find((one) => one.faces.some((shot) => faceName(one.name, shot) === face));
  const found = way?.faces.find((shot) => faceName(way.name, shot) === face);
  const close = way?.close;
  if (!close || !found) throw new Error(`No face ${face}`);
  const { mood, mouth, shut } = found;
  const { head } = poseOf(puppet, close.shot).pose;
  const { seen, pose } = poseOf(puppet, { ...close.shot, mood, mouth, shut });
  return png(
    canvasOf(CLOSE, CLOSE, (ctx) => {
      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, CLOSE, CLOSE);
      const held = { ...pose, [HEAD]: { ...pose[HEAD], turn: head?.turn ?? 0 } };
      stamp(ctx, seen as DrawnPuppet, held, ...close.joint, close.density);
    }),
  );
};

/** Figures that go into the game as they are drawn. */
async function draw(names: string[] = []): Promise<Record<string, string>> {
  const wanted = names.length > 0 ? names : Object.keys(plan.drawn ?? {});
  const { made, films } = drawnInto(wanted);
  return { ...made, cut: JSON.stringify({ sheets: {}, places: {}, films }) };
}
let apart: Cut | undefined;

Object.assign(window, {
  draw: async (names: string[]) => {
    const made = await draw(names);
    apart = JSON.parse(made.cut as string) as Cut;
    return made;
  },
  together: (before: Cut | undefined) => `${JSON.stringify(together(plan, before, apart as Cut))}\n`,
  faceOn,
  headsOf,
  pointsOn,
  see,
  tried,
  // What is written in a drawing is not for the painter.
  sources: (...asked: Parameters<typeof sources>) =>
    wordless(plan.letters === 'drawn', () => sources(...asked)),
  cut: (...asked: Parameters<typeof cut>) => wordless(plan.letters === 'drawn', () => cut(...asked)),
  made: {},
  out: { cut: plan.cut, out: plan.out, folder: plan.folder },
});
document.title = 'ready';
