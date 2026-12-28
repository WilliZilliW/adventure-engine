import { hotspotsFor } from '../core/rules';
import type { Flags, GameDef, GameState, HotspotDef } from '../core/types';
import { boundsOf } from './hotspots';
import { STAGE_HEIGHT, STAGE_WIDTH } from './stage-size';

/** The inventory and the buttons lie on top of the picture. */
const HUD = [
  { x: 0, y: 950, w: 380, h: 130 },
  { x: 1460, y: 966, w: 460, h: 114 },
];
/** Stage units that come to 44 pixels in a window 1024 wide. */
const MIN = 83;

/** Lays a grid over every hotspot and counts the part of it that can really be clicked. */
function problemsOf<F extends Flags>(spots: HotspotDef<F>[]): string[] {
  const boxes = spots.map((h) => boundsOf(h.area));
  const inside = (b: { x: number; y: number; w: number; h: number }, x: number, y: number) =>
    x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;
  return boxes.flatMap((box, i) => {
    const step = 8;
    let free = 0;
    for (let x = box.x + step / 2; x < box.x + box.w; x += step)
      for (let y = box.y + step / 2; y < box.y + box.h; y += step)
        if (![...boxes.slice(i + 1), ...HUD].some((b) => inside(b, x, y))) free += step * step;
    const id = spots[i]?.id ?? '';
    if (Math.min(box.w, box.h) < MIN) return [`${id} is only ${box.w} x ${box.h}`];
    if (box.x < 0 || box.y < 0 || box.x + box.w > STAGE_WIDTH || box.y + box.h > STAGE_HEIGHT)
      return [`${id} is outside`];
    return free < MIN * MIN * 0.75 ? [`${id} is mostly covered: ${free} square units free`] : [];
  });
}

/** For tests: the hotspots that are too small, outside the picture or behind something, in any of the states. */
export function hardToHit<F extends Flags>(def: GameDef<F>, states: GameState<F>[]): string[] {
  const sets = new Map<string, HotspotDef<F>[]>();
  for (const state of states) {
    // Those that follow a figure lie under all others, and where they are is not known before the game runs.
    const spots = hotspotsFor(def, state).filter((h) => h.on === undefined);
    sets.set(spots.map((h) => h.id).join(), spots);
  }
  return [...new Set([...sets.values()].flatMap(problemsOf))];
}
