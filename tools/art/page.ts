import { HEAD, headIn, poseOf, type Shot, shotNamed, shotsOf } from '../../core/film';
import { type Laid, layOut } from '../../core/puppet';
import { CLOSE, type Drawn, type FilmPlan, jobsOf, wordsTooLong, wordsToThinkOf } from '../../view/art-plan';
import type { DrawnPuppet } from '../../view/figures';
import { type DrawnFilm, drawFilm } from '../../view/films';
import type { Cut } from '../../view/painted';
import { stamp } from '../../view/plain';
import { cutFilms, cutItems, cutPlaces, cutSheets, type Out, png } from './cutting';
import {
  faceName,
  filmsOf,
  finishedPlace,
  H,
  itemsOf,
  likePaper,
  paper,
  placeOf,
  plan,
  sheetsOf,
  thingsOf,
  W,
} from './drawn';
import { contact } from './looks';
import { merged, namesIn } from './merged';
import { type Box, canvasOf } from './paint-over';

/**
 * The part of `tools/art.mjs` that needs a canvas. What is made waits in `window.made` until the tool has written it down.
 */

/** One figure in a few positions, as large as they go. For somebody who is drawing it. */
async function see(name: string, wanted: string[]): Promise<Record<string, string>> {
  const puppet = plan.figures?.[name];
  if (!puppet) throw new Error(`No figure ${name}. There are ${Object.keys(plan.figures ?? {}).join(', ')}`);
  const shots = (wanted.length > 0 ? wanted : ['rest']).map((one) =>
    shotNamed(puppet, one, plan.films?.[name]?.moves),
  );
  const [drawn] = drawFilm(puppet, shots, { w: W, h: H }, { paper, most: 4 });
  return { 'look/see.png': png((drawn as DrawnFilm).picture), notes: '[]' };
}

/** Everything that whoever paints needs. */
async function sources(): Promise<Record<string, string>> {
  const made: Record<string, string> = {};
  const names: Record<string, string[]> = {};
  const notes: string[] = wordsToThinkOf(plan);
  for (const [name, sheet] of Object.entries(plan.sheets ?? {})) {
    names[name] = [];
    for (const { name: one, picture, mask } of sheetsOf(name, sheet)) {
      made[`sources/sheet-${one}.png`] = png(picture);
      made[`sources/mask-${one}.png`] = png(mask);
      names[name].push(one);
    }
  }
  for (const name of Object.keys(plan.places ?? {})) {
    made[`sources/place-${name}.png`] = png(placeOf(name).whole([W, H]));
  }
  const tooPale = (what: string, mask: HTMLCanvasElement) => {
    const share = likePaper(mask);
    if (share > 0.15)
      notes.push(
        `${what} has nearly the colour of the paper in ${Math.round(share * 100)} % of it, and that is cut away. Draw it darker, or give the plan another \`paper\``,
      );
  };
  const things: Record<string, string[][]> = {};
  for (const name of Object.keys(plan.places ?? {})) {
    const rounds = thingsOf(name);
    if (rounds.length === 0) continue;
    const base = await finishedPlace(name);
    if (!base) {
      notes.push(`${name} has things that are drawn into its painting. Paint it, and run \`sources\` again`);
      continue;
    }
    rounds.forEach(({ draw }, i) => {
      const drawnInto = canvasOf(W, H, (ctx) => {
        ctx.drawImage(base, 0, 0, W, H);
        draw(ctx);
      });
      made[`sources/things-${name}-${i + 1}.png`] = png(drawnInto);
    });
    things[name] = rounds.map(({ ids }) => ids);
  }
  const items = itemsOf().map(({ ids, boxes, picture, mask }, i) => {
    made[`sources/items-${i + 1}.png`] = png(picture);
    ids.forEach((id, n) => {
      const { x, y, w, h } = boxes[n] as Box;
      const alone = canvasOf(w, h, (ctx) => ctx.drawImage(mask, -x, -y));
      tooPale(`The thing ${id}`, alone);
    });
    return ids;
  });
  for (const [name, puppet] of Object.entries(plan.figures ?? {}))
    made[`sources/figure-${name}.png`] = png(contact(puppet));
  const films: Record<string, string[]> = {};
  const others: Record<string, string[]> = {};
  const heads: NonNullable<Drawn['heads']> = {};
  const looks: Record<string, Shot[]> = {};
  const seen: NonNullable<Drawn['seen']> = {};
  for (const [name, film] of Object.entries(plan.films ?? {})) {
    const { look, ways } = await filmsOf(name, film);
    for (const { name: one, drawn } of [look, ...ways.flatMap((way) => way.films)])
      made[`sources/film-${one}.png`] = png(drawn.picture);
    tooPale(`The figure ${name}`, look.drawn.mask);
    if (ways.length === 0)
      notes.push(
        `${name} is first painted from all sides, and that goes into every other sheet. Paint it, and run \`sources\` again`,
      );
    looks[name] = look.drawn.film.shots.map(({ shot }) => shot);
    ways.forEach(({ name: way, films: all, faces, close }, i) => {
      (i === 0 ? films : others)[name] = all.map((one) => one.name);
      for (const one of all) if (one.seen) seen[one.name] = one.seen;
      if (!close) return;
      made[`sources/film-${way}-face.png`] = png(close.picture);
      heads[name] = [...(heads[name] ?? []), ...faces.map((face) => ({ name: faceName(way, face), face }))];
    });
  }
  const jobs = jobsOf(plan, { sheets: names, looks, films, others, seen, heads, things, items });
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
  const known = namesIn(plan);
  const strange = names.filter((name) => !known.includes(name));
  if (strange.length > 0) throw new Error(`${strange.join(', ')}? In the plan are ${known.join(', ')}`);
  const out: Out = { made: {}, cut: { sheets: {}, places: {}, open: [] }, notes: [] };
  const wanted = (name: string) => names.length === 0 || names.includes(name);
  await cutSheets(out, wanted);
  await cutFilms(out, wanted);
  if (wanted('items')) await cutItems(out);
  await cutPlaces(out, wanted);
  if (out.cut.open?.length === 0) delete out.cut.open;
  const all = before && names.length > 0 ? merged(plan, before, out.cut, names) : out.cut;
  return { ...out.made, cut: `${JSON.stringify(all)}\n`, notes: JSON.stringify(out.notes) };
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

Object.assign(window, {
  faceOn,
  headsOf,
  pointsOn,
  see,
  sources,
  cut,
  made: {},
  out: { cut: plan.cut, out: plan.out, folder: plan.folder },
});
document.title = 'ready';
