/**
 * The vocabulary of the engine: rooms with hotspots, things to carry, conversations and hints.
 * Nothing in the engine knows which game it is running.
 */

export type FlagValue = boolean | number | string;
export type Flags = Record<string, FlagValue>;

/** Everything that is saved. Plain data only. */
export interface GameState<F extends Flags = Flags> {
  /** The picture on screen: a room or a close-up. */
  view: string;
  /** Which version of the pictures is shown, for example a time of day. */
  variant: string;
  /** Facts about the world. All rules depend on these. */
  flags: F;
  /** What the player carries, in the order it was picked up. */
  items: string[];
  /** The open conversation, if any. */
  talk: { id: string; node: string } | null;
  /** How often a varied reply has been given. Never used by rules. */
  counts: Record<string, number>;
  /** How many hint lines have been shown for each topic. */
  hints: Record<string, number>;
}

/** Areas are given in stage units, see `view/stage-size.ts`. */
export type Area = { x: number; y: number; w: number; h: number } | { points: [number, number][] };

/** Where the hero stands while doing something. They walk there first, if the game has somebody who walks. */
export interface Stand {
  x: number;
  y: number;
  /** Which way they look. Towards the hotspot without this. */
  face?: 'left' | 'right';
}

export type HotspotKind = 'look' | 'act' | 'take' | 'go' | 'back';

type Text<F extends Flags> = string | ((state: Readonly<GameState<F>>) => string);

export type Handler<F extends Flags> = (turn: Turn<F>) => void;

export interface HotspotDef<F extends Flags = Flags> {
  id: string;
  view: string;
  /** Leave out if the hotspot is the same in every variant. */
  variants?: string[];
  when?: (state: Readonly<GameState<F>>) => boolean;
  area: Area;
  /**
   * The name of a figure that this belongs to. The area is then measured from the feet of the figure at its full
   * size, and follows it. It lies under all other hotspots, so that it never covers one.
   */
  on?: string;
  stand?: Stand;
  label: Text<F>;
  kind: HotspotKind;
  click: Handler<F>;
  /** Replies for a carried item used here. */
  use?: Record<string, Handler<F>>;
}

export interface ItemDef<F extends Flags = Flags> {
  name: Text<F>;
  look: Handler<F>;
  /** Replies for another carried item used on this one. It does not matter which of the two is in the hand. */
  use?: Record<string, Handler<F>>;
  /** If this returns a handler, the item cannot be used now and the handler says why. */
  blocked?: (state: Readonly<GameState<F>>) => Handler<F> | undefined;
}

export interface TalkOption<F extends Flags = Flags> {
  text: string;
  when?: (state: Readonly<GameState<F>>) => boolean;
  run?: Handler<F>;
  /** The next node. Leave out to end the conversation. */
  next?: string;
}

export interface TalkNode<F extends Flags = Flags> {
  lines: Line[];
  options?: TalkOption<F>[];
}

export type TalkDef<F extends Flags = Flags> = { start: string; nodes: Record<string, TalkNode<F>> };

export interface HintTopic<F extends Flags = Flags> {
  id: string;
  title: string;
  /** Has the player met this problem? */
  open: (state: Readonly<GameState<F>>) => boolean;
  solved: (state: Readonly<GameState<F>>) => boolean;
  /** From a gentle nudge to the exact answer. The last line is the answer. */
  lines: string[];
}

export interface Line {
  text: string;
  speaker?: string;
  /** Something happens. Shown in a form of its own, so that it is not taken for one more reply to a click. */
  apart?: boolean;
  /** How the speaker looks while saying this: the name of a mood of the figure. */
  mood?: string;
  /** What the speaker does while saying this: the name of a move of the figure. */
  move?: string;
  /** How others look while this is said, by the names of the figures. */
  others?: Record<string, string>;
}

/** What a varied reply says: one line, or several after each other. */
export type Reply = string | Line | (string | Line)[];

export interface GameDef<F extends Flags = Flags> {
  id: string;
  /** Raise this when a change makes old saves wrong, and handle the old ones in `migrate`. */
  version: number;
  start: () => { view: string; variant: string; flags: F; items?: string[] };
  /** What happens when a new game begins. */
  opening?: Handler<F>;
  hotspots: HotspotDef<F>[];
  items: Record<string, ItemDef<F>>;
  talks?: Record<string, TalkDef<F>>;
  hints: HintTopic<F>[];
  /** Things the player can do that are not hotspots, for example buttons on a panel. */
  actions?: Record<string, { when?: (state: Readonly<GameState<F>>) => boolean; run: Handler<F> }>;
  /** The reply when an item has no reply of its own on a hotspot. */
  useAnything: (turn: Turn<F>, item: string, hotspot: HotspotDef<F>) => void;
  /**
   * The reply when two carried items have nothing to do with each other. Without this, items cannot be used on each
   * other at all: a click on another item takes it in the hand instead.
   */
  combineAnything?: (turn: Turn<F>, item: string, on: string) => void;
  /** Answers that have been given are remembered, so that the screen can show which ones are new. */
  marksTried?: boolean;
  /** Runs after every player action. The place for events that follow progress. */
  after?: (turn: Turn<F>, action: Action) => void;
  migrate?: (state: unknown, fromVersion: number) => GameState<F> | undefined;
}

export type Action =
  | { type: 'click'; hotspot: string }
  | { type: 'use'; item: string; hotspot: string }
  | { type: 'combine'; item: string; on: string }
  | { type: 'look'; item: string }
  | { type: 'do'; name: string }
  | { type: 'choose'; option: number }
  | { type: 'hint'; topic: string };

/** What the screen should do, in order. */
export type Effect<F extends Flags = Flags> =
  { type: 'show'; state: GameState<F> } | { type: 'say'; line: Line } | { type: 'cue'; name: string };

/** What a handler can do. Changes apply at once and are shown in order. */
export interface Turn<F extends Flags = Flags> {
  readonly state: Readonly<GameState<F>>;
  set(changes: Partial<F>): void;
  give(item: string): void;
  drop(item: string): void;
  has(item: string): boolean;
  go(place: { view?: string; variant?: string }): void;
  say(...lines: (string | Line)[]): void;
  /** Like `say`, for what happens in the story, as against what a click tells about a thing. */
  tell(...lines: string[]): void;
  /** Gives the next reply of a list each time, and stays on the last one. */
  vary(id: string, replies: Reply[]): void;
  /** Asks the presentation to play a sound or an animation by name. */
  cue(name: string): void;
  talk(id: string): void;
}
