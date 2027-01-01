import type { PiecePlan } from '../../view/art-plan';
import { type Cut, loadImage } from '../../view/painted';
import { drawnItem, paper, placeOf, plan } from './drawn';
import { canvasOf } from './paint-over';

/** How much room each of them has, and the strip with its name. */
const [WIDE, HIGH, NAME, GAP] = [560, 420, 44, 16];

const pieceOfDrawing = ({ place, box: [x, y, w, h], things: shown = [] }: PiecePlan): HTMLCanvasElement => {
  const { w: width, h: height, things = {}, whole, drawn } = placeOf(place);
  const strange = shown.filter((id) => !things[id]);
  if (strange.length > 0) throw new Error(`No ${strange.join(', ')} in ${place}`);
  // Twice as large as the game shows it: one looks at what is small.
  const size: [number, number] = [width * 2, height * 2];
  return canvasOf(w * 2, h * 2, (ctx) => {
    ctx.drawImage(whole(size), -x * 2, -y * 2);
    ctx.drawImage(
      drawn(
        shown.flatMap((id) => things[id]?.paint ?? []),
        size,
      ),
      -x * 2,
      -y * 2,
    );
  });
};

const finished = (name: string): Promise<HTMLImageElement> => loadImage(`/${plan.out}/${name}.webp`);

/** The same piece as the game shows it, if the place is painted. */
async function pieceOfPainting(
  { place, box: [x, y, w, h], things: shown = [] }: PiecePlan,
  cut: Cut | undefined,
): Promise<HTMLCanvasElement | undefined> {
  const painted = cut?.places[place];
  if (!painted) return undefined;
  const whole = await finished(`place-${place}`);
  const { things = {} } = placeOf(place);
  const by = whole.naturalWidth / painted.size[0];
  const pieces = await Promise.all(
    shown.map(async (id) => {
      const at = painted.things?.[id]?.box;
      return { id, at, image: at && (await finished(`thing-${place}-${id}`)) };
    }),
  );
  return canvasOf(w * by, h * by, (ctx) => {
    ctx.drawImage(whole, -x * by, -y * by);
    ctx.scale(by, by);
    ctx.translate(-x, -y);
    for (const { id, image, at } of pieces) {
      if (image && at) ctx.drawImage(image, ...at);
      // Not painted yet: the game shows it as it is drawn.
      else for (const paint of things[id]?.paint ?? []) paint(ctx);
    }
  });
}

/** What is seen from afar beside what is seen from near by, a line for each: as it is drawn, and below that as it is painted. */
export async function pairsOf(wanted: string[], cut?: Cut): Promise<HTMLCanvasElement> {
  const { pairs = {}, items = {} } = plan;
  const names = wanted.length > 0 ? wanted : Object.keys(pairs);
  if (names.length === 0) throw new Error('Say in the plan what is seen more than once: `pairs`');
  const lines: { name: string; views: (CanvasImageSource & { width: number; height: number })[] }[] = [];
  for (const name of names) {
    const views = pairs[name];
    if (!views) throw new Error(`No ${name}. There are ${Object.keys(pairs).join(', ')}`);
    lines.push({
      name,
      views: views.map((view) => {
        if (typeof view !== 'string') return pieceOfDrawing(view);
        const item = items[view];
        if (!item) throw new Error(`${name}: there is no carried thing ${view} in the plan`);
        return drawnItem(item);
      }),
    });
    const painted = await Promise.all(
      views.map((view) =>
        typeof view !== 'string'
          ? pieceOfPainting(view, cut)
          : cut?.items?.includes(view) && !items[view]?.stays
            ? finished(`item-${view}`)
            : undefined,
      ),
    );
    // Beside what is painted stands what is not: in the game they are seen like that.
    if (painted.some(Boolean))
      lines.push({
        name: `${name}, painted`,
        views: painted.map((one, i) => one ?? (lines.at(-1)?.views[i] as HTMLCanvasElement)),
      });
  }
  const across = Math.max(...lines.map(({ views }) => views.length));
  const high = HIGH + NAME + GAP;
  return canvasOf(across * (WIDE + GAP) + GAP, lines.length * high + GAP, (ctx) => {
    ctx.fillStyle = paper;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.font = '26px sans-serif';
    for (const [i, { name, views }] of lines.entries()) {
      ctx.fillStyle = '#1c1a26';
      ctx.fillText(name, GAP, GAP + i * high + 28);
      for (const [j, view] of views.entries()) {
        const by = Math.min(WIDE / view.width, HIGH / view.height);
        const [w, h] = [view.width * by, view.height * by];
        const [x, y] = [GAP + j * (WIDE + GAP), GAP + i * high + NAME];
        ctx.drawImage(view, x + (WIDE - w) / 2, y + (HIGH - h) / 2, w, h);
      }
    }
  });
}
