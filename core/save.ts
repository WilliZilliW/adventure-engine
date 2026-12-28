import { boxesOf, castOf } from './rules';
import type { Flags, GameDef, GameState } from './types';

/** The part of `Storage` that saves need, so tests can use their own. */
export type SaveStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

interface SaveFile {
  game: string;
  version: number;
  savedAt: string;
  state: unknown;
}

export interface SaveSlot<F extends Flags> {
  write(state: GameState<F>): boolean;
  /** Undefined if there is no save or it cannot be used. */
  read(): GameState<F> | undefined;
  clear(): void;
}

export function saveSlot<F extends Flags>(def: GameDef<F>, store: SaveStore, slot = 'auto'): SaveSlot<F> {
  const key = `${def.id}.save.${slot}`;
  return {
    write(state) {
      const file: SaveFile = {
        game: def.id,
        version: def.version,
        savedAt: new Date().toISOString(),
        state,
      };
      try {
        store.setItem(key, JSON.stringify(file));
        return true;
      } catch {
        // Storage can be full or switched off. The game goes on without saving.
        return false;
      }
    },
    read() {
      let raw: string | null = null;
      try {
        raw = store.getItem(key);
      } catch {
        return undefined;
      }
      if (raw === null) return undefined;
      const state = open(def, raw);
      if (state === undefined) {
        // Keep a save we cannot read, in case a later version can.
        try {
          store.setItem(`${key}.unreadable`, raw);
        } catch {}
      }
      return state;
    },
    clear() {
      try {
        store.removeItem(key);
      } catch {}
    },
  };
}

function open<F extends Flags>(def: GameDef<F>, raw: string): GameState<F> | undefined {
  try {
    const file = JSON.parse(raw) as Partial<SaveFile>;
    if (file.game !== def.id || typeof file.version !== 'number') return undefined;
    const state = mended(
      def,
      file.version === def.version ? file.state : def.migrate?.(file.state, file.version),
    );
    return isState(def, state) ? state : undefined;
  } catch {
    return undefined;
  }
}

/**
 * A save from an earlier version of the game or the engine lacks what has been added since. New flags get the value that
 * they have at the beginning. Whatever needs more than that is for `migrate`.
 */
function mended<F extends Flags>(def: GameDef<F>, state: unknown): unknown {
  if (!isRecord(state) || !isRecord(state.flags)) return state;
  const items = Array.isArray(state.items) ? state.items : [];
  const boxes = { ...boxesOf(def), ...(isRecord(state.boxes) ? state.boxes : {}) };
  const start = def.start();
  const flags = { ...start.flags, ...state.flags };
  const cast = castOf(def, start.view);
  // Heroes that a new version brings are where the game puts them in the beginning.
  const hero = state.hero ?? cast.hero;
  const { [hero as string]: _, ...others } = {
    ...cast.others,
    ...(isRecord(state.others) ? state.others : {}),
  };
  const seen = [state.view];
  return { amounts: {}, had: [...items], box: null, seen, ...state, boxes, flags, hero, others };
}

/** Checks the shape, so a damaged save cannot break the game later. */
function isState<F extends Flags>(def: GameDef<F>, value: unknown): value is GameState<F> {
  if (!isRecord(value)) return false;
  const { view, variant, flags, items, amounts, had, boxes, box, talk, counts, hints } = value;
  if (typeof view !== 'string' || typeof variant !== 'string') return false;
  if (!isRecord(flags) || ![amounts, counts, hints].every(isRecord)) return false;
  if (!Array.isArray(had) || !isRecord(boxes) || !Object.values(boxes).every(isRecord)) return false;
  const { seen, hero, others } = value;
  if (!Array.isArray(seen) || !isRecord(others) || !Object.values(others).every(isRecord)) return false;
  if (hero !== null && !(typeof hero === 'string' && def.heroes?.[hero])) return false;
  if (!Object.keys(others).every((id) => def.heroes?.[id])) return false;
  if (box !== null && !(typeof box === 'string' && def.containers?.[box])) return false;
  if (!Array.isArray(items) || !items.every((i) => typeof i === 'string' && i in def.items)) return false;
  if (talk !== null && !isRecord(talk)) return false;
  const expected = def.start().flags;
  return Object.keys(expected).every((name) => typeof flags[name] === typeof expected[name]);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
