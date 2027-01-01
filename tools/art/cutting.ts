import { apartFrom, type Lab } from '../../core/colour';
import { headOf, poseOf, type Shot } from '../../core/film';
import { eachSide } from '../../core/puppet';
import type { FilmPlan } from '../../view/art-plan';
import type { DrawnPuppet } from '../../view/figures';
import { type DrawnFilm, drawFilm, type Film, fromFilm, keyOf, type Reach } from '../../view/films';
import type { Cut } from '../../view/painted';
import { type Sheet, withSheets } from '../../view/sheets';
import {
  AGAIN,
  drawnItem,
  faceName,
  filmsOf,
  finishedPlace,
  H,
  headsOf,
  itemsOf,
  laidBack,
  PAPER,
  painting,
  partOf,
  placeOf,
  plan,
  ROUND,
  sheetsOf,
  shotsOn,
  thingsOf,
  W,
  type Way,
} from './drawn';
import type { Bounds } from './enlarged';
import { evened, learn, type Stuffs, stuffsOf, surest } from './even';
import { asCalm, oneHead, upright } from './faces';
import { freed } from './freed';
import { fitted, inTwo, type Piece, seated, tucked } from './heads';
import { written } from './letters';
import { contact, everyFace, fourWays } from './looks';
import {
  type Box,
  blurred,
  boundsOf,
  type Ctx,
  canvasOf,
  cutOut,
  edged,
  inSize,
  inside,
  larger,
  lookAt,
  pixelsOf,
  recoloured,
  sameLight,
  sharper,
} from './paint-over';
import { besideDrawing, comparedParts, type Position, sideBySide } from './same';

/** What comes out: files by their names, where everything lies, and what somebody should look at. */
export interface Out {
  made: Record<string, string>;
  cut: Cut;
  notes: string[];
}

/** Whether something of the plan is cut this time. */
type Wanted = (name: string) => boolean;

export const png = (canvas: HTMLCanvasElement) => canvas.toDataURL('image/png');
export const webp = (canvas: HTMLCanvasElement) => canvas.toDataURL('image/webp', 0.86);

/** A figure whose drawings can be exchanged without touching those of the plan. */
const copyOf = ({ parts, sides, ...rest }: DrawnPuppet): DrawnPuppet => ({
  ...rest,
  parts: parts.map((part) => ({ ...part, drawings: { ...part.drawings } })),
  ...(sides && { sides: eachSide(sides, copyOf) }),
});

/** Figures in parts. */
export async function cutSheets({ made, cut, notes }: Out, wanted: Wanted): Promise<void> {
  const colours = new Map<string, { name: string; drawn: Lab; painted: Lab }[]>();
  const images: Record<string, HTMLCanvasElement> = {};
  const planned = Object.entries(plan.sheets ?? {}).filter(([key]) => wanted(key));
  for (const [key, one] of planned)
    for (const { name, sheet, picture, mask: small } of sheetsOf(key, one)) {
      const raw = await painting(`sheet-${name}`);
      if (!raw) {
        notes.push(`sheet-${name} is not painted yet`);
        continue;
      }
      const { width: w, height: h } = raw;
      const [mask, drawing] = [inSize(small, w, h), inSize(picture, w, h)];
      const by = w / W;
      const moved: string[] = [];
      const done = recoloured(inside(raw, mask), inside(drawing, mask), 9 * by, one.keep ?? 0.85);
      for (const { names, at, size } of sheet.parts) {
        const [x, y, wide, high] = [at[0], at[1], size[0] * sheet.scale, size[1] * sheet.scale].map((n) =>
          Math.round(n * by),
        ) as [number, number, number, number];
        const box = { x, y, w: wide, h: high };
        const { bare, spilt, drawn } = lookAt(box, raw, drawing, mask, PAPER);
        const after = lookAt(box, done, drawing, mask, PAPER).painted;
        const [first = ''] = names;
        if (bare > 0.12) notes.push(`${first}: ${Math.round(bare * 100)} % of it is still bare paper`);
        if (spilt > 0.4) moved.push(first);
        const apart = Math.round(apartFrom(drawn, after));
        if (apart > 15) notes.push(`${first}: another colour than in the drawing, ${apart} apart`);
        for (const full of names) {
          const [who = '', id = ''] = full.split('/');
          const same = `${who.split('@')[0]} ${id.replace(/^(near|far)-/, '')}`;
          colours.set(same, [...(colours.get(same) ?? []), { name: full, drawn, painted: after }]);
        }
      }
      const finished = canvasOf(w, h, (ctx) => {
        ctx.drawImage(edged(mask, by), 0, 0);
        ctx.globalCompositeOperation = 'source-in';
        ctx.drawImage(done, 0, 0);
      });
      if (moved.length > 0)
        notes.push(`sheet-${name}: a shadow, or an outline that has moved, round ${moved.join(', ')}`);
      images[name] = finished;
      cut.sheets[name] = sheet;
      made[`out/sheet-${name}.webp`] = webp(finished);
    }
  // The same part of the same person from another side, or on another sheet, has to have the same colour.
  for (const [who, parts] of colours)
    for (const [i, one] of parts.entries())
      for (const other of parts.slice(i + 1)) {
        const more = apartFrom(one.painted, other.painted) - apartFrom(one.drawn, other.drawn);
        if (more > 9)
          notes.push(`${who} is not the same in ${one.name} and ${other.name}: ${Math.round(more)} apart`);
      }
  const figures = Object.fromEntries(
    Object.entries(plan.figures ?? {}).map(([name, one]) => [name, copyOf(one)]),
  );
  withSheets(figures, cut.sheets as Record<string, Sheet>, images);
  for (const name of new Set(planned.flatMap(([, { who }]) => who)))
    made[`look/figure-${name}.png`] = png(contact(figures[name] as DrawnPuppet));
}

type Sheets = NonNullable<Cut['films']>[string];
/**
 * The faces of somebody. Each was painted from the same head, and yet a lock of hair or the tip of the nose comes out a
 * little different. So all of them are the calm one, and only what makes the face is taken from the others: the brows, the
 * eyes and the mouth, with the skin round them.
 */
async function facesIn(
  puppet: DrawnPuppet,
  { name: way, faces, close }: Way,
  stuffs: Stuffs,
  notes: string[],
  called = way,
) {
  if (!close) return undefined;
  const found: { face: Shot; piece: Piece }[] = [];
  for (const face of faces) {
    const name = `film-${faceName(way, face)}`;
    // The calm one is the finished head out of the first painting. Whoever paints it once more paints somebody else.
    const raw = found.length === 0 ? close.picture : await painting(name);
    if (!raw) {
      notes.push(`${name} is not painted yet`);
      continue;
    }
    const { piece, fit } = asCalm(puppet, close, raw, found[0]?.piece);
    if (fit && fit.apart > 20) notes.push(`${name} does not look like the same person`);
    found.push({ face, piece });
  }
  const { heads, same, turned } = oneHead(puppet, close.shot, found, stuffs);
  for (const face of turned)
    notes.push(
      `film-${faceName(way, face)}: the head is turned another way than the calm one, and its nose is seen twice. Take another version`,
    );
  for (const [one, other] of same) notes.push(`${way}: the faces ${one} and ${other} look the same`);
  const layOutOn = (n: number) =>
    drawFilm(
      headOf(poseOf(puppet, close.shot).seen) as DrawnPuppet,
      found.map(({ face }) => face),
      { w: W, h: H },
      { sheets: n, reach: ({ name }) => reachIn(heads.get(name)) },
    );
  let laid = layOutOn(1);
  for (let n = 2; n < 9 && (laid[0]?.film.scale ?? 0) < 1.9; n++) laid = layOutOn(n);
  const sheets = laid.map(({ film }) => withHeads(film, ({ name }) => heads.get(name) as Piece));
  const mine: Sheets = laid.map(({ film }, i) => ({
    name: `film-${called}-face-${i + 1}`,
    film: { ...film, heads: true },
  }));
  return { mine, sheets, rest: heads.get('rest') as Piece };
}

/**
 * The heads that are seen from the front and from behind, out of the first painting. Nobody speaks there, and yet the hair
 * would be another one in every step, because every position is painted by itself.
 */
function calmHeads(puppet: DrawnPuppet, first: { shot: Shot; piece: Piece }[], stuffs: Stuffs) {
  const found = first.flatMap(({ shot, piece }) => {
    const seen = shot.side === 'front' || shot.side === 'back' ? puppet.sides?.[shot.side] : undefined;
    const two = seen && inTwo(puppet, shot, piece, stuffs);
    return seen && two ? [{ shot, seen, head: upright(two.head, two.turn) }] : [];
  });
  if (found.length === 0) return undefined;
  const heads: DrawnPuppet = {
    ...headOf(puppet),
    sides: Object.fromEntries(found.map(({ shot, seen }) => [shot.side, headOf(seen)])),
  };
  const shots = found.map(({ shot }) => shot);
  const most = Math.max(...found.map(({ head }) => head.density));
  const of = (side: Shot['side']) => found.find(({ shot }) => shot.side === side)?.head;
  const reach = ({ side }: Shot) => reachIn(of(side));
  const { film } = drawFilm(heads, shots, { w: W, h: H }, { most, reach })[0] as DrawnFilm;
  return {
    film: { ...film, heads: true as const },
    sheet: withHeads(film, ({ side }) => of(side) as Piece),
    of,
  };
}

/**
 * On one painting of a sheet the legs are right in the first position, and on another one in the second. So each position
 * can come from a painting of its own, of the same sheet: `film-ann-3~walk-4.webp`, `film-ann-3~walk-4-back.webp`.
 */
async function chosenOf(
  name: string,
  drawn: DrawnFilm,
  heads: ReturnType<typeof headsOf>,
  all: ReturnType<typeof shotsOn>,
  planned: FilmPlan,
) {
  return Promise.all(
    all.map(async (mine, i) => {
      const { name: position, side } = mine.one.shot;
      const own = await painting(`film-${name}~${position}${side && side !== 'other' ? `-${side}` : ''}`);
      return (own && shotsOn(own, drawn, heads, planned)[i]) ?? mine;
    }),
  );
}

/** How far a painted head reaches from its neck. Its hair is seldom exactly where the drawing has it. */
function reachIn(head?: Piece): Reach | undefined {
  const found = head && boundsOf(head.source);
  if (!found) return undefined;
  const [[x, y, w, h], { joint, density }] = [found, head];
  return [
    (x - joint[0]) / density,
    (y - joint[1]) / density,
    (x + w - joint[0]) / density,
    (y + h - joint[1]) / density,
  ];
}

/** Painted heads in the places of the drawn ones. */
const withHeads = (film: Film, headFor: (shot: Shot) => Piece): HTMLCanvasElement =>
  canvasOf(W, H, (ctx) => {
    for (const { shot, at, foot } of film.shots) {
      const { source, joint, density } = headFor(shot);
      ctx.save();
      ctx.translate(at[0] + foot[0], at[1] + foot[1]);
      ctx.scale(film.scale / density, film.scale / density);
      ctx.drawImage(source, -joint[0], -joint[1]);
      ctx.restore();
    }
  });

/** Somebody whose head is painted: that of the figure itself, or of the one it is taken from. */
interface Headed {
  puppet: DrawnPuppet;
  first: { shot: Shot; piece: Piece }[];
  ways: Way[];
  stuffs: Stuffs;
}

/** The figure from which another one has its head. */
async function headFrom(key: string): Promise<Headed> {
  const [puppet, planned] = [plan.figures?.[key] as DrawnPuppet | undefined, plan.films?.[key]];
  if (!puppet || !planned) throw new Error(`No head can be taken from ${key}, who is not painted whole`);
  const { first, ways } = await filmsOf(key, planned);
  return {
    puppet,
    first,
    ways,
    stuffs: surest(first.map(({ shot, piece }) => stuffsOf(puppet, shot, piece))),
  };
}

/** The faces that somebody needs, as `whose` has them. */
function lentTo({ name, faces }: Way, whose: Headed, notes: string[]): Way {
  const from = whose.ways.find((way) => way.faces[0]?.side === faces[0]?.side);
  const wanted = faces.flatMap((face) => {
    const found = from?.faces.find((one) => one.name === face.name);
    if (!found)
      notes.push(`${name} needs the face ${face.name}, and there is none where the head is taken from`);
    return found ? [found] : [];
  });
  return { ...(from as Way), faces: wanted };
}

/** Figures that are painted whole in every position. */
export async function cutFilms({ made, cut, notes }: Out, wanted: Wanted): Promise<void> {
  for (const [key, planned] of Object.entries(plan.films ?? {})) {
    if (!wanted(key)) continue;
    const puppet = plan.figures?.[key] as DrawnPuppet;
    const [mine, sheets]: [Sheets, HTMLCanvasElement[]] = [[], []];
    const all = await filmsOf(key, planned);
    const { look, ways } = all;
    const headAt = headsOf(puppet, planned);
    // The first painting is what all the others should be like.
    const positions: Position[] = all.first.map(({ shot, piece }) => ({
      name: `look ${shot.side ?? ''}`,
      shot,
      piece,
    }));
    // What is seen better from the front or from behind has its colour from there.
    const stuffs = surest(all.first.map(({ shot, piece }) => stuffsOf(puppet, shot, piece)));
    const lent = planned.headOf ? await headFrom(planned.headOf) : undefined;
    const whose: Headed = lent ?? { puppet, first: all.first, ways, stuffs };
    const done = new Set<string>();
    if (ways.length === 0) notes.push(`film-${look.name} is not painted yet`);
    const heads: [Sheets[number], HTMLCanvasElement][] = [];
    // Whoever has faces has the same head in every position, from whatever side.
    const calm = ways.some(({ close }) => close)
      ? calmHeads(
          whose.puppet,
          whose.first.filter(({ shot }) =>
            ways.some(({ films }) =>
              films.some(({ drawn }) => drawn.film.shots.some((one) => one.shot.side === shot.side)),
            ),
          ),
          whose.stuffs,
        )
      : undefined;
    for (const way of ways) {
      const theirs = lent && way.faces.length > 0 ? lentTo(way, lent, notes) : way;
      const faces = await facesIn(whose.puppet, theirs, whose.stuffs, notes, way.name);
      // Who has been painted standing once more, beside the steps, stands like that in the game.
      const anew = new Set<Shot['side']>();
      for (const { name, drawn } of way.films)
        for (const { shot } of drawn.film.shots)
          if (shot.name === AGAIN && (await painting(`film-${name}`))) anew.add(shot.side);
      // How large the painted heads are beside the painted bodies.
      let size: number | undefined;
      for (const { name, drawn, from, made: only } of way.films) {
        const raw = only ?? (await painting(`film-${from ?? name}`));
        if (!raw) {
          notes.push(`film-${name} is not painted yet`);
          continue;
        }
        const finished = canvasOf(raw.width, raw.height);
        const onto = finished.getContext('2d') as Ctx;
        // The finished one stands on every sheet beside the others, and is needed once.
        const fresh = (
          await chosenOf(from ?? name, drawn, headAt, shotsOn(raw, drawn, headAt, planned), planned)
        ).filter(({ one }) => !done.has(keyOf(one.shot)));
        const shots = fresh.flatMap(({ one, box, piece: found, tall, covered }) => {
          done.add(keyOf(one.shot));
          // The first painting of it tells how large the heads are, and is not in the game.
          const isIn = !(one.shot.name === 'rest' && anew.has(one.shot.side));
          const named = one.shot.name === AGAIN ? { ...one, shot: { ...one.shot, name: 'rest' } } : one;
          learn(stuffs, stuffsOf(puppet, one.shot, found));
          const { canvas, apart } = evened(puppet, one.shot, found, stuffs);
          const piece = { ...found, source: canvas };
          const where = `${name} ${[one.shot.name, one.shot.side].filter(Boolean).join(' ')}`;
          if (covered < 0.8)
            notes.push(
              `${where}: only ${Math.round(covered * 100)} % of the drawing is painted. Has the drawing been changed after it?`,
            );
          else if (Math.abs(tall - 1) > 0.06)
            notes.push(`${where}: ${Math.round(tall * 100)} % as high as the drawing`);
          for (const { drawn, by, evened: done } of apart)
            notes.push(
              done
                ? `${where}: what is drawn in ${drawn} was painted ${by} apart from the first painting. It is evened`
                : `${where}: what is drawn in ${drawn} is something else in the painting, ${by} apart. Is it still there?`,
            );
          positions.push({ name: keyOf(one.shot), shot: one.shot, piece });
          const speaks = one.shot.side === way.faces[0]?.side;
          const goal = speaks ? faces?.rest : calm?.of(one.shot.side);
          const two = goal && inTwo(puppet, one.shot, piece, stuffs);
          if (!two) {
            if (isIn) onto.drawImage(canvas, box.x, box.y);
            return isIn ? [named] : [];
          }
          const fit = fitted(two.head, goal, two.turn, !speaks ? [1] : size === undefined ? SIZES : [size]);
          if (speaks) size ??= fit.size;
          if (fit.apart > 25) notes.push(`${where}: the head is not that of the faces`);
          const seat = seated(goal, two.head, two.turn, fit, two.tall);
          const at = two.at.map((units, n) =>
            Number((units + (fit.by[n] as number) + (seat[n] as number)).toFixed(2)),
          );
          const head = {
            at: at as [number, number],
            turn: Number(two.turn.toFixed(2)),
            ...(two.before && { before: true as const }),
          };
          if (isIn) {
            const to = piece.joint.map((from, n) => from + (at[n] as number) * piece.density) as [
              number,
              number,
            ];
            const body = two.behind
              ? tucked(two.body, two.behind, goal, to, piece.density, two.turn, fit.size)
              : two.body;
            onto.drawImage(body, box.x, box.y);
          }
          return isIn ? [{ ...named, head }] : [];
        });
        mine.push({ name: `film-${name}`, film: { ...drawn.film, shots } });
        sheets.push(finished);
      }
      faces?.mine.forEach(({ name, film }, i) => {
        heads.push([
          { name, film: { ...film, scale: film.scale / (size ?? 1) } },
          faces.sheets[i] as HTMLCanvasElement,
        ]);
      });
    }
    if (mine.length === 0) continue;
    if (calm) heads.push([{ name: `film-${key}-heads`, film: calm.film }, calm.sheet]);
    for (const [one, sheet] of heads) {
      mine.push(one);
      sheets.push(sheet);
    }
    mine.forEach(({ name }, i) => {
      made[`out/${name}.webp`] = webp(sheets[i] as HTMLCanvasElement);
    });
    cut.films = { ...cut.films, [key]: mine };
    const figure = fromFilm(
      puppet,
      mine.map(({ film }) => film),
      sheets,
    );
    made[`look/film-${key}.png`] = png(contact(figure));
    const parts = comparedParts(puppet, positions);
    if (parts.size > 0) made[`look/same-${key}.png`] = png(sideBySide(parts));
    made[`look/beside-${key}.png`] = png(besideDrawing(puppet, positions));
    for (const { part, name, changed } of [...parts.values()].flat())
      for (const { how } of changed)
        notes.push(
          `${key} ${name}: ${how === 'lost' ? 'the others have something that is not' : 'something is'} on ${part} ${how === 'lost' ? 'here' : 'that the others do not have'}`,
        );
    if (heads.length > 0) made[`look/faces-${key}.png`] = png(everyFace(figure));
    if (puppet.sides?.other && !figure.sides?.other)
      notes.push(
        `${key} is not painted in every position as it looks the other way, and is turned over until then`,
      );
    else if (heads.length > 0 && figure.sides?.other)
      made[`look/faces-${key}-other.png`] = png(everyFace(figure.sides.other));
  }
}

/** Painters make a head larger or smaller on a sheet with nothing but heads. */
const SIZES = Array.from({ length: 13 }, (_, i) => 0.82 + i * 0.03);

/** Carried things, each in the middle of a square. */
export async function cutItems({ made, cut, notes }: Out): Promise<void> {
  for (const [id, item] of Object.entries(plan.items ?? {}).filter(([, { stays }]) => stays)) {
    made[`out/item-${id}.webp`] = webp(drawnItem(item));
    cut.items = [...(cut.items ?? []), id];
  }
  for (const [i, { ids, boxes, mask: small }] of itemsOf().entries()) {
    const sheet = await painting(`items-${i + 1}`);
    if (!sheet) {
      notes.push(`items-${i + 1} is not painted yet`);
      cut.open?.push(...ids.map((id) => `item-${id}`));
      continue;
    }
    const raw = written(sheet, () =>
      inSize(itemsOf()[i]?.mask as HTMLCanvasElement, sheet.width, sheet.height),
    );
    const by = raw.width / W;
    const mask = inSize(small, raw.width, raw.height);
    ids.forEach((id, n) => {
      const { x, y, w, h } = boxes[n] as Box;
      const box = {
        x: Math.round(x * by),
        y: Math.round(y * by),
        w: Math.floor(w * by),
        h: Math.floor(h * by),
      };
      const { canvas } = cutOut(raw, mask, box, 0, undefined, true);
      const round = boundsOf(canvas);
      if (!round) {
        notes.push(`item ${id} is not there`);
        return;
      }
      // In the middle of a square, as large as it goes.
      const [left, top, wide, high] = round;
      const side = Math.max(wide, high) * 1.06;
      made[`out/item-${id}.webp`] = webp(
        canvasOf(side, side, (ctx) =>
          ctx.drawImage(canvas, (side - wide) / 2 - left, (side - high) / 2 - top),
        ),
      );
      cut.items = [...(cut.items ?? []), id];
    });
  }
}

/** Places, with what stands in front and what comes and goes. */
export async function cutPlaces({ made, cut, notes }: Out, wanted: Wanted): Promise<void> {
  for (const name of Object.keys(plan.places ?? {}).filter(wanted)) {
    const { layers, drawn, whole, w, h, things = {} } = placeOf(name);
    const base = await finishedPlace(name);
    if (!base) {
      notes.push(`place-${name} is not painted yet`);
      cut.open?.push(`place-${name}`);
      continue;
    }
    const big = larger(base, w, h);
    made[`out/place-${name}.webp`] = webp(written(big, () => whole([w, h])));
    const place: Cut['places'][string] = { size: [w, h], layers: {} };
    cut.places[name] = place;
    for (const { id, paint, foot, near, speed } of layers) {
      const mask = drawn(paint, [w, h]);
      const box = boundsOf(mask);
      if (!box) throw new Error(`The layer ${id} of ${name} is empty`);
      made[`out/layer-${name}-${id}.webp`] = webp(pieceOf(big, edged(mask, 0.8), box));
      place.layers[id] = {
        box,
        foot,
        ...(near !== undefined && { near }),
        ...(speed !== undefined && { speed }),
      };
    }
    made[`look/place-${name}.png`] = png(fourWays(whole([base.width, base.height]), big));
    const waiting = Object.entries(plan.places?.[name]?.things ?? {}).filter(([, { waits }]) => waits);
    if (waiting.length > 0) {
      notes.push(
        `${name} shows these as they are drawn, and they wait: ${waiting.map(([id]) => id).join(', ')}`,
      );
      cut.open?.push(...waiting.map(([id]) => `thing-${name}-${id}`));
    }
    for (const [i, { ids, draw, bounds, view }] of thingsOf(name).entries()) {
      const sheet = await painting(`things-${name}-${i + 1}`);
      if (!sheet) {
        notes.push(`things-${name}-${i + 1} is not painted yet: ${ids.join(', ')}`);
        cut.open?.push(...ids.map((id) => `thing-${name}-${id}`));
        continue;
      }
      const shown = partOf(base, name, view);
      const mask = canvasOf(shown.width, shown.height, draw);
      const asked = canvasOf(shown.width, shown.height, (ctx) => {
        ctx.drawImage(shown, 0, 0);
        draw(ctx);
      });
      const more = laidBack(sheet, asked);
      // The rest of the picture may have come out in other colours than it had. As far as the shadow goes that is not known.
      const even = sameLight(more, shown, mask, (0.8 * ROUND * shown.width) / view[2]);
      // What was enlarged is made small again, in its own spot.
      const inPlace = (one: HTMLCanvasElement) =>
        canvasOf(w, h, (ctx) => {
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(one, ...view);
        });
      const large = view[2] === w ? larger(even, w, h) : sharper(inPlace(even), 0.5);
      const alone = inPlace(mask);
      for (const [id, [x, y, wide, high]] of bounds) {
        const box: Bounds = [x - ROUND, y - ROUND, wide + 2 * ROUND, high + 2 * ROUND];
        const { foot = 0, keep = 0 } = plan.places?.[name]?.things?.[id] ?? {};
        // What is round it would have another colour than its place, and before a figure it would be ground in the air.
        const itself = free(large, big, alone, box, foot > 0);
        const lit = keep > 0 ? recoloured(itself, alone, Math.min(wide, high) / 4, keep) : itself;
        const own = things[id]?.paint ?? [];
        const told = written(lit, () => drawn(own, [w, h]));
        made[`out/thing-${name}-${id}.webp`] = webp(pieceOf(told, wider(alone), box));
        place.things = { ...place.things, [id]: { box, foot } };
      }
      made[`look/things-${name}-${i + 1}.png`] = png(fourWays(asked, even));
    }
    // They are laid in the order of the plan, as the drawings are, and not in that of the sheets.
    const { things: done } = place;
    if (done)
      place.things = Object.fromEntries(
        Object.keys(things).flatMap((id) => (done[id] ? [[id, done[id]]] : [])),
      );
  }
}

/** What is under a mask, in a box. */
const pieceOf = (picture: HTMLCanvasElement, mask: HTMLCanvasElement, [x, y, w, h]: Bounds) =>
  canvasOf(w, h, (ctx) => {
    ctx.drawImage(mask, -x, -y);
    ctx.globalCompositeOperation = 'source-in';
    ctx.drawImage(picture, -x, -y);
  });

/** A painted thing without the place that is seen round it and through it, in a box of the picture. */
const free = (
  painted: HTMLCanvasElement,
  place: HTMLCanvasElement,
  drawn: HTMLCanvasElement,
  [x, y, w, h]: Bounds,
  behind: boolean,
): HTMLCanvasElement => {
  const [one, ground, mask] = [painted, place, drawn].map((picture) =>
    pixelsOf(canvasOf(w, h, (ctx) => ctx.drawImage(picture, -x, -y))),
  ) as [Uint8ClampedArray, Uint8ClampedArray, Uint8ClampedArray];
  return canvasOf(painted.width, painted.height, (ctx) =>
    ctx.putImageData(new ImageData(freed(one, ground, mask, w, behind), w, h), x, y),
  );
};

/** The outline with something of what is round it, which fades away: there lie the shadow and the light of a thing. */
const wider = (mask: HTMLCanvasElement): HTMLCanvasElement =>
  blurred(
    canvasOf(mask.width, mask.height, (ctx) => {
      ctx.drawImage(mask, 0, 0);
      for (let turn = 0; turn < 16; turn++)
        ctx.drawImage(
          mask,
          Math.cos((turn * Math.PI) / 8) * ROUND * 0.5,
          Math.sin((turn * Math.PI) / 8) * ROUND * 0.5,
        );
    }),
    ROUND * 0.22,
  );
