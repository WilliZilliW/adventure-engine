import type { SaveStore } from './save';

export interface Settings {
  /** 0 to 1. */
  volume: number;
  ambience: number;
  effects: number;
  captions: boolean;
  /** Text goes on after time enough to read it, without a click. */
  autoText: boolean;
  /** Replaces sudden sounds and pictures with slow ones. */
  soft: boolean;
  /** Turns off camera movement and shaking. */
  stillCamera: boolean;
  /** Replaces handwriting with a plain font. */
  plainText: boolean;
  textSize: 1 | 1.25 | 1.5;
  systemCursor: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  volume: 0.8,
  ambience: 0.8,
  effects: 0.9,
  captions: true,
  autoText: true,
  soft: false,
  stillCamera: false,
  plainText: false,
  textSize: 1,
  systemCursor: false,
};

export function loadSettings(id: string, store: SaveStore, defaults: Partial<Settings> = {}): Settings {
  const base = { ...DEFAULT_SETTINGS, ...defaults };
  try {
    const saved: unknown = JSON.parse(store.getItem(`${id}.settings`) ?? '{}');
    if (typeof saved !== 'object' || saved === null) return base;
    return { ...base, ...valid(saved as Record<string, unknown>) };
  } catch {
    return base;
  }
}

export function storeSettings(id: string, store: SaveStore, settings: Settings): void {
  try {
    store.setItem(`${id}.settings`, JSON.stringify(settings));
  } catch {
    // Storage can be full or switched off.
  }
}

function valid(saved: Record<string, unknown>): Partial<Settings> {
  const kept: Record<string, unknown> = {};
  for (const [name, standard] of Object.entries(DEFAULT_SETTINGS)) {
    const value = saved[name];
    if (typeof value !== typeof standard) continue;
    if (name === 'textSize' && ![1, 1.25, 1.5].includes(value as number)) continue;
    if (typeof value === 'number' && name !== 'textSize' && !(value >= 0 && value <= 1)) continue;
    kept[name] = value;
  }
  return kept as Partial<Settings>;
}
