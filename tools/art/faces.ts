import { apartFrom, fromLab, type Lab } from '../../core/colour';
import { headIn, headParts, poseOf, type Shot } from '../../core/film';
import type { DrawnPuppet } from '../../view/figures';
import { stamp } from '../../view/plain';
import type { Close } from './drawn';
import type { Stuffs } from './even';
import { type Fit, farFrom, fitted, inTwo, type Piece } from './heads';
import { blurred, boundsOf, canvasOf, cutOut, labAt, pixelsOf } from './paint-over';

/** A painted face, laid on the calm one of the same size. */
interface Found {
  face: Shot;
  piece: Piece;
}

type Point = [x: number, y: number];
type Weight = (i: number) => number;

/** From this distance on, two colours of a face are not the same any more. */
const OTHER = 7;

/** Two paintings of a face are this far apart where one of them has a nose, or a line, that the other has somewhere else. */
const ELSEWHERE = 20;

/** If so much of the head is somewhere else, the head has turned. */
const TURNED = 0.018;
/** The jaw of an animal reaches below its eyes, and the whole snout moves with it. Its good ones came to 0.054. */
const TURNED_SNOUT = 0.08;

/** So much of the head has to look different at least, or nobody sees that it is another face. */
const LITTLE = 0.004;

/** Whoever paints one face fills the picture with it. It has to become as large again as the calm one. */
const LARGER = Array.from({ length: 18 }, (_, i) => 0.6 + i * 0.03);

/** What two paintings of a head are compared in: the head as it is drawn, and a little of the empty air round it. */
function roundHead(
  puppet: DrawnPuppet,
  shot: Shot,
  { source, joint, density }: Piece,
): { mask: HTMLCanvasElement; box: [x: number, y: number, w: number, h: number] } {
  const { width: w, height: h } = source;
  const { seen, pose } = poseOf(puppet, shot);
  const mine = headParts(seen);
  const drawn = canvasOf(w, h, (ctx) =>
    stamp(ctx, seen as DrawnPuppet, pose, ...joint, density, (part) =>
      mine.has(part) ? 'source-over' : 'destination-out',
    ),
  );
  const box = boundsOf(drawn);
  if (!box) throw new Error('There is no head');
  const [far, pixels] = [farFrom(drawn), pixelsOf(source)];
  const mask = canvasOf(w, h, (ctx) => {
    const all = ctx.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      const is = far[i] as number;
      if (is === 0 || (is < box[3] * AIR && (pixels[i * 4 + 3] as number) < 128)) all.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(all, 0, 0);
  });
  return { mask, box };
}
/** How wide that air is, in heads. */
const AIR = 0.06;

/** A painting of one face, cut out and laid on the calm head: a painter moves a head a little, and likes to make it larger. */
export function asCalm(
  puppet: DrawnPuppet,
  close: Close,
  raw: HTMLCanvasElement,
  calm?: Piece,
): { piece: Piece; fit?: Fit } {
  const [w, h] = [raw.width, raw.height];
  const by = w / close.picture.width;
  const [joint, density] = [close.joint.map((at) => at * by) as Point, close.density * by];
  const { seen, pose } = poseOf(puppet, close.shot);
  const doll = canvasOf(w, h, (ctx) => stamp(ctx, seen as DrawnPuppet, pose, ...joint, density));
  const { canvas } = cutOut(raw, doll, { x: 0, y: 0, w, h });
  const piece: Piece = { source: canvas, joint, density };
  if (!calm) return { piece };
  const { mask, box } = roundHead(puppet, close.shot, calm);
  // The ground is far below the picture, so they are laid on each other by the lower edge of the head.
  const [x, y] = [box[0] + box[2] / 2, box[1] + box[3]];
  const byHead = (one: Piece): Piece => ({ ...one, joint: [x, y] });
  const fit = fitted(byHead(calm), byHead(piece), 0, LARGER, {
    finer: [-0.02, -0.01, 0.01, 0.02],
    only: mask,
  });
  const source = canvasOf(w, h, (ctx) => {
    ctx.translate(x + fit.by[0] * density, y + fit.by[1] * density);
    ctx.scale(fit.size, fit.size);
    ctx.drawImage(canvas, -x, -y);
  });
  return { piece: { ...piece, source }, fit };
}

/** Where the drawing of a head changes with its faces, and the middle of what moves when it speaks and when it shuts its eyes. */
export interface Changes {
  far: Float32Array;
  mouth?: Point;
  eyes?: Point;
}

/** Looks for that in all the faces of somebody. A mouth alone does not tell where the eyes are. */
export function changesIn(
  puppet: DrawnPuppet,
  shot: Shot,
  { source: { width: w, height: h }, joint, density }: Piece,
  faces: Shot[],
): Changes {
  const dolls = new Map(
    faces.map((face) => {
      const { mood, mouth, shut } = face;
      const { seen, pose } = poseOf(puppet, { ...shot, mood, mouth, shut });
      // A mood holds the head in its own way. That is not in the painting.
      const { head } = poseOf(puppet, shot).pose;
      const same = {
        ...pose,
        head: { ...pose.head, turn: head?.turn ?? 0, x: head?.x ?? 0, y: head?.y ?? 0 },
      };
      return [
        face.name,
        pixelsOf(canvasOf(w, h, (ctx) => stamp(ctx, seen as DrawnPuppet, same, ...joint, density))),
      ] as const;
    }),
  );
  /** Where two drawings of the face are different. */
  const changes = (one: string, other: string): Uint8Array | undefined => {
    const [a, b] = [dolls.get(one), dolls.get(other)];
    if (!a || !b) return undefined;
    return Uint8Array.from({ length: w * h }, (_, i) =>
      Math.abs((a[i * 4 + 3] as number) - (b[i * 4 + 3] as number)) > 100 ||
      ((a[i * 4 + 3] as number) > 128 && apartFrom(labAt(a, i * 4), labAt(b, i * 4)) > 12)
        ? 1
        : 0,
    );
  };
  const all = new Uint8Array(w * h);
  // The middle of everything that moves in one way: the mouth when somebody speaks, and the eyes when they are shut.
  const middleOf = (which: ({ mouth, shut }: Shot) => boolean): Point | undefined => {
    let [x, y, count] = [0, 0, 0];
    for (const face of faces) {
      if (!which(face)) continue;
      changes(silent(face), face.name)?.forEach((is, i) => {
        if (!is) return;
        x += i % w;
        y += Math.floor(i / w);
        count++;
      });
    }
    return count > 0 ? [x / count, y / count] : undefined;
  };
  for (const face of faces)
    changes('rest', face.name)?.forEach((is, i) => {
      if (is) all[i] = 1;
    });
  const mouth = middleOf(({ mouth: open }) => open !== undefined);
  const eyes = middleOf(({ shut }) => shut === true);
  const far = farFrom(
    canvasOf(w, h, (ctx) => {
      const data = ctx.createImageData(w, h);
      all.forEach((is, i) => {
        data.data[i * 4 + 3] = is ? 255 : 0;
      });
      ctx.putImageData(data, 0, 0);
    }),
  );
  return { far, ...(mouth && { mouth }), ...(eyes && { eyes }) };
}

/**
 * Puts the faces of somebody together. `heads` are the heads alone, upright and with the neck at their joint, by the name of
 * the face. They differ in what the drawing changes in a face, and in nothing else. `same` are those that nobody can tell
 * from each other. `turned` are those where the painter has turned the head: only the mouth or the eyes are taken from them,
 * and the nose or the cheek would be seen twice. `away` tells how much of each head is somewhere else than in the calm one,
 * besides what a face changes: the less, the better it fits. `changing` is needed when not all the faces are among them.
 */
export function oneHead(
  puppet: DrawnPuppet,
  shot: Shot,
  found: Found[],
  stuffs?: Stuffs,
  changing?: Changes,
): { heads: Map<string, Piece>; same: [string, string][]; turned: Shot[]; away: Map<string, number> } {
  const [calm] = found as [Found];
  const { source, joint, density } = calm.piece;
  const { width: w, height: h } = source;
  const held = headIn(puppet, shot) as { at: Point; turn: number };
  const { mask, box } = roundHead(puppet, shot, calm.piece);
  const counts = pixelsOf(mask);
  // The head of an animal is not on top of its neck but before it.
  const above = (puppet.tall + held.at[1]) * density;
  const isSnout = box[3] > above * 1.4;
  const high = isSnout ? box[3] : above;

  const { far, mouth, eyes } =
    changing ??
    changesIn(
      puppet,
      shot,
      calm.piece,
      found.map(({ face }) => face),
    );
  /** A painter does not put an eye exactly where the drawing has it. */
  const inFace: Weight = (i) => ((far[i] as number) < high * 0.13 ? 1 : 0);
  /** Of a mouth that speaks only what is nearer to the mouth than to the eyes, and of shut eyes the other half. */
  const near = (mine: Point | undefined, other: Point | undefined): Weight => {
    if (!mine || !other) return inFace;
    const to = (i: number, [x, y]: Point) => Math.hypot((i % w) - x, Math.floor(i / w) - y);
    return (i) => (to(i, mine) < to(i, other) ? inFace(i) : 0);
  };

  const done = new Map<string, HTMLCanvasElement>([[calm.face.name, source]]);
  const turned: Shot[] = [];
  const away = new Map<string, number>();
  for (const { face, piece } of found.slice(1)) {
    const over = pixelsOf(
      canvasOf(w, h, (ctx) =>
        ctx.drawImage(piece.source, joint[0] - piece.joint[0], joint[1] - piece.joint[1]),
      ),
    );
    const base = done.get(silent(face)) ?? source;
    const where =
      silent(face) === face.name || !done.has(silent(face))
        ? inFace
        : face.shut
          ? near(eyes, mouth)
          : near(mouth, eyes);
    const [before, after] = [pixelsOf(base), over].map((pixels) => softly(pixels, w, h)) as [
      Uint8ClampedArray,
      Uint8ClampedArray,
    ];
    let [elsewhere, everywhere] = [0, 0];
    for (let i = 0; i < w * h; i++) {
      if (where(i) || (counts[i * 4 + 3] as number) < 128) continue;
      const [a, b] = [before[i * 4 + 3] as number, after[i * 4 + 3] as number];
      if (a < 128 && b < 128) continue;
      const is = apartFrom(labAt(before, i * 4), labAt(after, i * 4)) > ELSEWHERE;
      if (is && inFace(i)) elsewhere++;
      if (is || a < 128 || b < 128) everywhere++;
    }
    away.set(face.name, everywhere / (high * high));
    if (elsewhere > (isSnout ? TURNED_SNOUT : TURNED) * high * high) turned.push(face);
    done.set(face.name, patched(base, over, where, high));
  }

  const same: [string, string][] = [];
  const seen = [...done].map(([name, canvas]) => [name, pixelsOf(blurred(canvas, 1.5))] as const);
  for (const [i, [name, a]] of seen.entries())
    for (const [other, b] of seen.slice(i + 1)) {
      let count = 0;
      for (let n = 0; n < w * h; n++)
        if (inFace(n) && apartFrom(labAt(a, n * 4), labAt(b, n * 4)) > OTHER * 1.5) count++;
      if (count < LITTLE * high * high) same.push([name, other]);
    }

  const heads = new Map(
    [...done].flatMap(([name, canvas]) => {
      const two = inTwo(puppet, shot, { source: canvas, joint, density }, stuffs);
      return two ? [[name, upright(two.head, two.turn)] as const] : [];
    }),
  );
  return { heads, same, turned, away };
}

/** The face of the same mood that says nothing. */
const silent = ({ mood }: Shot): string => (mood ? `rest~${mood}` : 'rest');

export function upright({ source, joint, density, edge }: Piece, turn: number): Piece {
  const { width: w, height: h } = source;
  const angle = (-turn * Math.PI) / 180;
  return {
    source: canvasOf(w, h, (ctx) => {
      ctx.translate(...joint);
      ctx.rotate((-turn * Math.PI) / 180);
      ctx.drawImage(source, -joint[0], -joint[1]);
    }),
    joint,
    density,
    ...(edge && {
      edge: edge.map(([x, y]) => [
        x * Math.cos(angle) - y * Math.sin(angle),
        x * Math.sin(angle) + y * Math.cos(angle),
      ]),
    }),
  };
}

/** `base` with what another painting of the same head has there instead, and only `where` a face can change. */
function patched(
  base: HTMLCanvasElement,
  over: Uint8ClampedArray,
  where: Weight,
  high: number,
): HTMLCanvasElement {
  const { width: w, height: h } = base;
  const [under, soft] = [pixelsOf(base), softly(over, w, h)];
  const before = softly(under, w, h);
  // The whole face may have come out a little lighter or darker.
  const shift: Lab = [0, 0, 0];
  let count = 0;
  for (let i = 0; i < w * h; i++) {
    if (!where(i) || (under[i * 4 + 3] as number) < 250 || (over[i * 4 + 3] as number) < 250) continue;
    const [a, b] = [labAt(before, i * 4), labAt(soft, i * 4)];
    if (apartFrom(a, b) > OTHER * 1.6) continue;
    for (const n of [0, 1, 2] as const) shift[n] += a[n] - b[n];
    count++;
  }
  const lighter = shift.map((sum) => sum / Math.max(count, 1)) as Lab;
  const evenly = (pixels: Uint8ClampedArray, i: number) =>
    labAt(pixels, i).map((c, n) => c + (lighter[n] as number)) as Lab;
  const different = canvasOf(w, h, (ctx) => {
    const data = ctx.createImageData(w, h);
    for (let i = 0; i < w * h; i++) {
      if (!where(i)) continue;
      const edge = Math.abs((under[i * 4 + 3] as number) - (over[i * 4 + 3] as number)) > 100;
      const colour =
        (under[i * 4 + 3] as number) > 128 && apartFrom(labAt(before, i * 4), evenly(soft, i * 4)) > OTHER;
      data.data[i * 4 + 3] = edge || colour ? 255 : 0;
    }
    ctx.putImageData(data, 0, 0);
  });
  const room = high * 0.035;
  const share = pixelsOf(
    blurred(
      canvasOf(w, h, (ctx) => {
        const data = ctx.createImageData(w, h);
        farFrom(different).forEach((distance, i) => {
          data.data[i * 4 + 3] = distance < room ? 255 : 0;
        });
        ctx.putImageData(data, 0, 0);
      }),
      room * 0.5,
    ),
  );
  return canvasOf(w, h, (ctx) => {
    const data = ctx.createImageData(w, h);
    for (let i = 0; i < share.length; i += 4) {
      const part = (share[i + 3] as number) / 255;
      const [lower, upper] = [(under[i + 3] as number) * (1 - part), (over[i + 3] as number) * part];
      if (lower + upper === 0) continue;
      fromLab(evenly(over, i)).forEach((c, n) => {
        data.data[i + n] = ((under[i + n] as number) * lower + c * upper) / (lower + upper);
      });
      data.data[i + 3] = lower + upper;
    }
    ctx.putImageData(data, 0, 0);
  });
}

const softly = (pixels: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray =>
  pixelsOf(
    blurred(
      canvasOf(w, h, (ctx) => {
        const data = ctx.createImageData(w, h);
        data.data.set(pixels);
        ctx.putImageData(data, 0, 0);
      }),
      1.2,
    ),
  );
