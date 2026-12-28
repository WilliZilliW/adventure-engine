import { hotspotsFor } from '../core/rules';
import type { Flags, GameDef, GameState, HotspotDef } from '../core/types';
import { boundsOf } from './hotspots';
import { STAGE_HEIGHT, STAGE_WIDTH } from './stage-size';

interface Size {
  w: number;
  h: number;
}
interface Box extends Size {
  x: number;
  y: number;
}
const STAGE: Size = { w: STAGE_WIDTH, h: STAGE_HEIGHT };

/**
 * The inventory and the buttons lie on top of the picture. In one that is larger than the screen they are in the way only
 * at the very ends, because the camera brings everything else out from under them.
 */
const hud = ({ w, h }: Size, heroes: number): Box[] => [
  { x: 0, y: h - 130, w: 380, h: 130 },
  { x: w - 460, y: h - 114, w: 460, h: 114 },
  ...(heroes > 1 ? [{ x: w - 120, y: 90, w: 96, h: (heroes - 1) * 108 }] : []),
];
/** Stage units that come to 44 pixels in a window 1024 wide. */
const MIN = 83;

/** Lays a grid over every hotspot and counts the part of it that can really be clicked. */
function problemsOf<F extends Flags>(spots: HotspotDef<F>[], size: Size, heroes: number): string[] {
  const above = hud(size, heroes);
  const boxes = spots.map((h) => boundsOf(h.area));
  const inside = (b: Box, x: number, y: number) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;
  return boxes.flatMap((box, i) => {
    const step = 8;
    let free = 0;
    for (let x = box.x + step / 2; x < box.x + box.w; x += step)
      for (let y = box.y + step / 2; y < box.y + box.h; y += step)
        if (![...boxes.slice(i + 1), ...above].some((b) => inside(b, x, y))) free += step * step;
    const id = spots[i]?.id ?? '';
    if (Math.min(box.w, box.h) < MIN) return [`${id} is only ${box.w} x ${box.h}`];
    if (box.x < 0 || box.y < 0 || box.x + box.w > size.w || box.y + box.h > size.h)
      return [`${id} is outside`];
    return free < MIN * MIN * 0.75 ? [`${id} is mostly covered: ${free} square units free`] : [];
  });
}

/**
 * For tests: the hotspots that are too small, outside the picture or behind something, in any of the states. `sizes` has
 * the views that are larger than the stage.
 */
export function hardToHit<F extends Flags>(
  def: GameDef<F>,
  states: GameState<F>[],
  sizes: Record<string, Size> = {},
): string[] {
  const sets = new Map<string, { spots: HotspotDef<F>[]; size: Size }>();
  for (const state of states) {
    // Those that follow a figure lie under all others, and where they are is not known before the game runs.
    const spots = hotspotsFor(def, state).filter((h) => h.on === undefined);
    sets.set(spots.map((h) => h.id).join(), { spots, size: sizes[state.view] ?? STAGE });
  }
  const heroes = Object.keys(def.heroes ?? {}).length;
  return [...new Set([...sets.values()].flatMap(({ spots, size }) => problemsOf(spots, size, heroes)))];
}
