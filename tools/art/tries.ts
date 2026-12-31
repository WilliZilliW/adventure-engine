import type { Shot } from '../../core/film';
import type { FilmPlan } from '../../view/art-plan';
import type { DrawnPuppet } from '../../view/figures';
import { faceName, filmsOf, paper, plan } from './drawn';
import { stuffsOf, surest } from './even';
import { asCalm, changesIn, oneHead } from './faces';
import type { Piece } from './heads';
import { boundsOf, canvasOf } from './paint-over';

/** Several paintings of one face, by what each is called. */
export type Tries = Record<string, Record<string, string>>;

const read = async (source: string): Promise<HTMLCanvasElement> => {
  const image = new Image();
  image.src = source;
  await image.decode();
  return canvasOf(image.width, image.height, (ctx) => ctx.drawImage(image, 0, 0));
};

const [WIDE, HIGH, TITLE] = [230, 250, 20];

/**
 * Every version of every face of somebody, laid on the calm head as it would be in the game. A painting on its own does not
 * tell whether it fits: a head that has turned a little gives a second nose, and a good laugh may become another person.
 *
 * On each picture there is a row for each face, first the calm head, and then the versions, those that fit best first. The
 * number tells how much of the head is somewhere else. `best` has the first one of each row. It is a proposal, since a
 * number does not see whether somebody is glad.
 */
export async function triedFaces(
  name: string,
  tries: Tries,
): Promise<{ pictures: Record<string, HTMLCanvasElement>; best: Record<string, string>; told: string[] }> {
  const film = plan.films?.[name] as FilmPlan;
  const puppet = plan.figures?.[name] as DrawnPuppet;
  const { first, ways } = await filmsOf(name, film);
  const stuffs = surest(first.map(({ shot, piece }) => stuffsOf(puppet, shot, piece)));
  const [pictures, best, told]: [Record<string, HTMLCanvasElement>, Record<string, string>, string[]] = [
    {},
    {},
    [],
  ];
  for (const { name: way, faces, close } of ways) {
    const [rest, ...others] = faces;
    if (!close || !rest) continue;
    const calm = { face: rest, piece: asCalm(puppet, close, close.picture).piece };
    const changing = changesIn(puppet, close.shot, calm.piece, faces);
    const rows: { face: string; heads: { called: string; head: Piece; away: number }[] }[] = [];
    /** The best one of each mood: whoever speaks in it is laid on that. */
    const silent = new Map<string | undefined, { face: Shot; piece: Piece }>();
    for (const face of others) {
      const called = `film-${faceName(way, face)}`;
      const under = face.mouth || face.shut ? silent.get(face.mood) : undefined;
      const heads = [];
      const pieces = new Map<string, Piece>();
      for (const [version, source] of Object.entries(tries[called] ?? {})) {
        const { piece } = asCalm(puppet, close, await read(source), calm.piece);
        const { heads: made, away } = oneHead(
          puppet,
          close.shot,
          [calm, ...(under ? [under] : []), { face, piece }],
          stuffs,
          changing,
        );
        const head = made.get(face.name);
        if (!head) continue;
        pieces.set(version, piece);
        heads.push({ called: version, head, away: away.get(face.name) ?? 0 });
      }
      heads.sort((a, b) => a.away - b.away);
      const [fits] = heads;
      if (!fits) continue;
      best[called] = fits.called;
      if (!face.mouth && !face.shut) silent.set(face.mood, { face, piece: pieces.get(fits.called) as Piece });
      rows.push({ face: called, heads });
      told.push(
        `${called}: ${heads.map((one) => `${one.called} ${(one.away * 100).toFixed(1)}`).join(', ')}`,
      );
    }
    if (rows.length === 0) continue;
    const [still] = [oneHead(puppet, close.shot, [calm], stuffs).heads.get(rest.name) as Piece];
    const across = 1 + Math.max(...rows.map(({ heads }) => heads.length));
    const [left, top, w, h] = boundsOf(still.source) as [number, number, number, number];
    const by = Math.min((WIDE - 20) / w, (HIGH - TITLE - 20) / h);
    pictures[way] = canvasOf(across * WIDE, rows.length * HIGH, (ctx) => {
      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, across * WIDE, rows.length * HIGH);
      ctx.font = '14px sans-serif';
      rows.forEach(({ face, heads }, row) => {
        const all = [{ called: face.replace(/^film-/, ''), head: still }, ...heads];
        all.forEach(({ called, head }, column) => {
          ctx.save();
          ctx.beginPath();
          ctx.rect(column * WIDE, row * HIGH, WIDE, HIGH);
          ctx.clip();
          ctx.fillStyle = '#222222';
          ctx.fillText(called, column * WIDE + 6, row * HIGH + 15);
          ctx.translate(column * WIDE + WIDE / 2, row * HIGH + HIGH - 14);
          ctx.scale(by, by);
          ctx.drawImage(head.source, -left - w / 2, -top - h);
          ctx.restore();
        });
      });
    });
  }
  return { pictures, best, told };
}
