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
    const state =
      file.version === def.version ? (file.state as GameState<F>) : def.migrate?.(file.state, file.version);
    return state && isState(def, state) ? state : undefined;
  } catch {
    return undefined;
  }
}

/** Checks the shape, so a damaged save cannot break the game later. */
function isState<F extends Flags>(def: GameDef<F>, value: unknown): value is GameState<F> {
  if (!isRecord(value)) return false;
  const { view, variant, flags, items, talk, counts, hints } = value;
  if (typeof view !== 'string' || typeof variant !== 'string') return false;
  if (!isRecord(flags) || !isRecord(counts) || !isRecord(hints)) return false;
  if (!Array.isArray(items) || !items.every((i) => typeof i === 'string' && i in def.items)) return false;
  if (talk !== null && !isRecord(talk)) return false;
  const expected = def.start().flags;
  return Object.keys(expected).every((name) => typeof flags[name] === typeof expected[name]);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
