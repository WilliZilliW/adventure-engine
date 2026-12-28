import { apart } from './apart';
import type {
  Action,
  Effect,
  Flags,
  GameDef,
  GameState,
  Handler,
  HotspotDef,
  Line,
  Reply,
  TalkOption,
  Turn,
} from './types';

export interface Result<F extends Flags> {
  state: GameState<F>;
  effects: Effect<F>[];
}

export function newGame<F extends Flags>(def: GameDef<F>): Result<F> {
  const start = def.start();
  const state: GameState<F> = {
    view: start.view,
    variant: start.variant,
    flags: { ...start.flags },
    items: [...(start.items ?? [])],
    talk: null,
    counts: {},
    hints: {},
  };
  return run(def, state, (turn) => def.opening?.(turn));
}

/** Hotspots that exist right now. */
export function hotspotsFor<F extends Flags>(
  def: GameDef<F>,
  state: Readonly<GameState<F>>,
): HotspotDef<F>[] {
  return def.hotspots.filter(
    (h) =>
      h.view === state.view &&
      (h.variants === undefined || h.variants.includes(state.variant)) &&
      (h.when === undefined || h.when(state)),
  );
}

/** Options the player can choose in the open conversation. */
export function talkOptions<F extends Flags>(
  def: GameDef<F>,
  state: Readonly<GameState<F>>,
): TalkOption<F>[] {
  if (!state.talk) return [];
  const node = def.talks?.[state.talk.id]?.nodes[state.talk.node];
  return (node?.options ?? []).filter((o) => o.when === undefined || o.when(state));
}

/** For every option of the open conversation, whether the player has chosen it before. */
export function triedOptions<F extends Flags>(def: GameDef<F>, state: Readonly<GameState<F>>): boolean[] {
  const { talk } = state;
  if (!def.marksTried || !talk) return [];
  return talkOptions(def, state).map(
    (option) => (state.counts[triedKey(talk, optionIndex(def, talk, option))] ?? 0) > 0,
  );
}

const triedKey = (talk: { id: string; node: string }, option: number): string =>
  `tried:${talk.id}/${talk.node}/${option}`;

/** What happens when one carried thing is used on another. Undefined if the two have nothing to do with each other. */
const pairOf = <F extends Flags>(def: GameDef<F>, item: string, on: string): Handler<F> | undefined =>
  item === on ? undefined : (def.items[on]?.use?.[item] ?? def.items[item]?.use?.[on]);

/** Only things that are meant for each other can be used on each other. */
export const canCombine = <F extends Flags>(def: GameDef<F>, item: string, on: string): boolean =>
  pairOf(def, item, on) !== undefined;

/** Every action the player could take now. */
export function possibleActions<F extends Flags>(def: GameDef<F>, state: Readonly<GameState<F>>): Action[] {
  if (state.talk) {
    return talkOptions(def, state).map((_, option) => ({ type: 'choose', option }));
  }
  const spots = hotspotsFor(def, state);
  return [
    ...spots.map((h): Action => ({ type: 'click', hotspot: h.id })),
    ...state.items.flatMap((item) => [
      { type: 'look', item } as Action,
      ...spots.map((h): Action => ({ type: 'use', item, hotspot: h.id })),
      ...state.items
        .filter((on) => canCombine(def, item, on))
        .map((on): Action => ({ type: 'combine', item, on })),
    ]),
    ...Object.entries(def.actions ?? {})
      .filter(([, a]) => a.when === undefined || a.when(state))
      .map(([name]): Action => ({ type: 'do', name })),
  ];
}

/** Applies one action. The old state is never changed. */
export function perform<F extends Flags>(
  def: GameDef<F>,
  state: Readonly<GameState<F>>,
  action: Action,
): Result<F> {
  if (action.type === 'hint') return showHint(def, state, action.topic);
  return run(def, state, (turn) => {
    act(def, turn, action);
    def.after?.(turn, action);
  });
}

function act<F extends Flags>(def: GameDef<F>, turn: Turn<F>, action: Action): void {
  const { state } = turn;
  switch (action.type) {
    case 'click':
      findHotspot(def, state, action.hotspot).click(turn);
      return;
    case 'use': {
      const hotspot = findHotspot(def, state, action.hotspot);
      const item = findItem(def, state, action.item);
      const blocked = item.blocked?.(state);
      if (blocked) blocked(turn);
      else if (hotspot.use?.[action.item]) hotspot.use[action.item]?.(turn);
      else def.useAnything(turn, action.item, hotspot);
      return;
    }
    case 'combine': {
      const { item, on } = action;
      const [held, other] = [findItem(def, state, item), findItem(def, state, on)];
      const blocked = held.blocked?.(state) ?? other.blocked?.(state);
      const reply = pairOf(def, item, on);
      if (!reply) throw new Error(`Cannot be combined: ${item}, ${on}`);
      (blocked ?? reply)(turn);
      return;
    }
    case 'look': {
      const item = findItem(def, state, action.item);
      (item.blocked?.(state) ?? item.look)(turn);
      return;
    }
    case 'do': {
      const named = def.actions?.[action.name];
      if (!named || (named.when && !named.when(state))) {
        throw new Error(`Action not available: ${action.name}`);
      }
      named.run(turn);
      return;
    }
    case 'choose': {
      const option = talkOptions(def, state)[action.option];
      const talk = state.talk;
      if (!option || !talk) throw new Error(`No such option: ${action.option}`);
      if (def.marksTried) (turn as TurnRunner<F>).remember(triedKey(talk, optionIndex(def, talk, option)));
      choose(def, turn as TurnRunner<F>, talk.id, option);
      return;
    }
    case 'hint':
      return;
  }
}

function optionIndex<F extends Flags>(
  def: GameDef<F>,
  talk: { id: string; node: string },
  option: TalkOption<F>,
): number {
  return (def.talks?.[talk.id]?.nodes[talk.node]?.options ?? []).indexOf(option);
}

function choose<F extends Flags>(
  def: GameDef<F>,
  turn: TurnRunner<F>,
  talk: string,
  option: TalkOption<F>,
): void {
  turn.endTalk();
  option.run?.(turn);
  // The option may have started another conversation or moved the player.
  if (option.next && !turn.state.talk) turn.enter(def, talk, option.next);
}

function showHint<F extends Flags>(
  def: GameDef<F>,
  state: Readonly<GameState<F>>,
  topicId: string,
): Result<F> {
  const topic = def.hints.find((t) => t.id === topicId);
  if (!topic) throw new Error(`No such hint topic: ${topicId}`);
  const shown = Math.min((state.hints[topicId] ?? 0) + 1, topic.lines.length);
  const next = { ...clone(state), hints: { ...state.hints, [topicId]: shown } };
  return { state: next, effects: [] };
}

function findHotspot<F extends Flags>(
  def: GameDef<F>,
  state: Readonly<GameState<F>>,
  id: string,
): HotspotDef<F> {
  const hotspot = hotspotsFor(def, state).find((h) => h.id === id);
  if (!hotspot) throw new Error(`Hotspot not available: ${id}`);
  return hotspot;
}

function findItem<F extends Flags>(def: GameDef<F>, state: Readonly<GameState<F>>, id: string) {
  const item = def.items[id];
  if (!item || !state.items.includes(id)) throw new Error(`Item not carried: ${id}`);
  return item;
}

function run<F extends Flags>(
  def: GameDef<F>,
  state: Readonly<GameState<F>>,
  body: (turn: Turn<F>) => void,
): Result<F> {
  const turn = new TurnRunner(def, clone(state));
  body(turn);
  return turn.finish();
}

function clone<F extends Flags>(state: Readonly<GameState<F>>): GameState<F> {
  return {
    ...state,
    flags: { ...state.flags },
    items: [...state.items],
    talk: state.talk ? { ...state.talk } : null,
    counts: { ...state.counts },
    hints: { ...state.hints },
  };
}

class TurnRunner<F extends Flags> implements Turn<F> {
  private current: GameState<F>;
  private effects: Effect<F>[] = [];
  /** True when the screen does not show the current state yet. */
  private stale = false;

  constructor(
    private readonly def: GameDef<F>,
    state: GameState<F>,
  ) {
    this.current = state;
  }

  get state(): Readonly<GameState<F>> {
    return this.current;
  }

  set(changes: Partial<F>): void {
    this.current.flags = { ...this.current.flags, ...changes };
    this.stale = true;
  }

  give(item: string): void {
    if (!this.def.items[item]) throw new Error(`Unknown item: ${item}`);
    if (!this.has(item)) this.current.items.push(item);
    this.stale = true;
  }

  drop(item: string): void {
    this.current.items = this.current.items.filter((i) => i !== item);
    this.stale = true;
  }

  has(item: string): boolean {
    return this.current.items.includes(item);
  }

  go(place: { view?: string; variant?: string }): void {
    this.current.view = place.view ?? this.current.view;
    this.current.variant = place.variant ?? this.current.variant;
    this.stale = true;
  }

  say(...lines: (string | Line)[]): void {
    this.show();
    for (const line of lines) {
      this.effects.push({ type: 'say', line: typeof line === 'string' ? { text: line } : line });
    }
  }

  tell(...lines: string[]): void {
    this.say(...lines.map(apart));
  }

  vary(id: string, replies: Reply[]): void {
    const count = this.current.counts[id] ?? 0;
    const reply = replies[Math.min(count, replies.length - 1)];
    this.current.counts[id] = count + 1;
    if (reply !== undefined) this.say(...(Array.isArray(reply) ? reply : [reply]));
  }

  /** Counts something that no rule depends on. */
  remember(key: string): void {
    this.current.counts[key] = (this.current.counts[key] ?? 0) + 1;
  }

  cue(name: string): void {
    this.show();
    this.effects.push({ type: 'cue', name });
  }

  talk(id: string): void {
    const talk = this.def.talks?.[id];
    if (!talk) throw new Error(`Unknown conversation: ${id}`);
    this.enter(this.def, id, talk.start);
  }

  enter(def: GameDef<F>, id: string, node: string): void {
    const found = def.talks?.[id]?.nodes[node];
    if (!found) throw new Error(`Unknown conversation node: ${id}/${node}`);
    this.current.talk = found.options?.length ? { id, node } : null;
    this.stale = true;
    this.say(...found.lines);
  }

  endTalk(): void {
    this.current.talk = null;
    this.stale = true;
  }

  finish(): Result<F> {
    this.show();
    return { state: clone(this.current), effects: this.effects };
  }

  private show(): void {
    if (!this.stale) return;
    this.stale = false;
    this.effects.push({ type: 'show', state: clone(this.current) });
  }
}
