import type { Doll } from '../core/doll';
import { type Looking, lookedAt, PARTLY } from '../core/doll-look';

type Ctx = CanvasRenderingContext2D;
const known = new Map<string, { source: HTMLCanvasElement; ground: [number, number] }>();

export interface Place extends Partial<Omit<Looking, 'scale'>> {
  /** Where the ground between its feet is in the picture of the place. */
  x: number;
  y: number;
  /** How many units of the place a centimetre has there. */
  by: number;
  /** How much finer than the place it is drawn. More for what is painted on an enlarged sheet, or its lines are too thick. */
  fine?: number;
  /** Only these parts of it, where they are seen: a hat that somebody else may wear later. */
  only?: (part: string) => boolean;
}

/**
 * Draws a doll into a place: somebody of a crowd, or an animal that sits in something. Everybody is as large
 * there as they really are, if `by` goes by how far away the spot is. A doll is looked at once for each `name`, because that
 * takes a second, so a name is only given to one doll in one position.
 */
export function standIn(
  ctx: Ctx,
  name: string,
  doll: () => Doll,
  { x, y, by, fine = 1.5, only, ...how }: Place,
): void {
  const key = [name, by, fine, how.turned].join(' ');
  let made = known.get(key);
  if (!made) {
    const seen = lookedAt(doll(), {
      turned: PARTLY,
      above: 8,
      reach: { left: 110, right: 130, up: 250, down: 30 },
      deep: 110,
      farther: 0.8,
      ...how,
      scale: by * fine,
    });
    const source = document.createElement('canvas');
    [source.width, source.height] = [seen.w, seen.h];
    const onto = source.getContext('2d') as Ctx;
    for (const [part, { data, w, h }] of seen.parts) {
      if (only && !only(part)) continue;
      const one = document.createElement('canvas');
      [one.width, one.height] = [w, h];
      one.getContext('2d')?.putImageData(new ImageData(new Uint8ClampedArray(data), w, h), 0, 0);
      onto.drawImage(one, 0, 0);
    }
    made = { source, ground: seen.ground };
    known.set(key, made);
  }
  const { source, ground } = made;
  ctx.drawImage(
    source,
    x - ground[0] / fine,
    y - ground[1] / fine,
    source.width / fine,
    source.height / fine,
  );
}
