import { apart } from './apart';
import type {
  Action,
  ContainerDef,
  Effect,
  Flags,
  GameDef,
  GameState,
  Handler,
  HotspotDef,
  Line,
  Recipe,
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
    amounts: {},
    had: [...(start.items ?? [])],
    boxes: boxesOf(def),
    box: null,
    talk: null,
    counts: {},
    hints: {},
  };
  return run(def, state, (turn) => def.opening?.(turn));
}

/** What is in the containers when the game begins. */
export const boxesOf = <F extends Flags>(def: GameDef<F>): GameState<F>['boxes'] =>
  Object.fromEntries(Object.entries(def.containers ?? {}).map(([id, { holds }]) => [id, { ...holds }]));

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

const textOf = <F extends Flags>(
  text: string | ((state: Readonly<GameState<F>>) => string),
  state: Readonly<GameState<F>>,
): string => (typeof text === 'function' ? text(state) : text);

const countOf = <F extends Flags>(state: Readonly<GameState<F>>, item: string): number =>
  state.items.includes(item) ? (state.amounts[item] ?? 1) : 0;

/** What happens when one carried thing is used on another. Undefined if the two have nothing to do with each other. */
function pairOf<F extends Flags>(
  def: GameDef<F>,
  state: Readonly<GameState<F>>,
  item: string,
  on: string,
): Handler<F> | undefined {
  if (item === on) return undefined;
  const own = def.items[on]?.use?.[item] ?? def.items[item]?.use?.[on];
  if (own) return own;
  const both = (def.recipes ?? []).filter(({ of }) => of.includes(item) && of.includes(on));
  const missing = ({ of, needs }: Recipe<F>) =>
    of.filter((part) => countOf(state, part) < (needs?.[part] ?? 1));
  const ready = both.find((r) => missing(r).length === 0 && (r.when === undefined || r.when(state)));
  if (ready) return (turn) => cook(turn, ready, item, on);
  const early = both.find((r) => r.early);
  return early && ((turn) => early.early?.(turn, missing(early)));
}

/** Uses up the parts of a recipe and puts what comes of them where one of them was. */
function cook<F extends Flags>(turn: Turn<F>, recipe: Recipe<F>, item: string, on: string): void {
  const { of, makes, keeps = [], needs = {} } = recipe;
  const used = of.filter((part) => !keeps.includes(part));
  const goes = (part: string) => used.includes(part) && turn.count(part) <= (needs[part] ?? 1);
  const place = makes === undefined ? undefined : [on, item, ...used].find(goes);
  // The last one of the thing whose place it takes goes away in the swap.
  for (const part of used) turn.drop(part, (needs[part] ?? 1) - (part === place ? 1 : 0));
  if (makes !== undefined) {
    if (place === undefined) turn.give(makes);
    else turn.swap(place, makes);
  }
  recipe.run(turn);
}

/** Only things that are meant for each other can be used on each other. */
export const canCombine = <F extends Flags>(
  def: GameDef<F>,
  state: Readonly<GameState<F>>,
  item: string,
  on: string,
): boolean => pairOf(def, state, item, on) !== undefined;

/** What can be done with something besides the sensible thing, with the words for it, in the order of the game. */
export function verbsFor<F extends Flags>(
  def: GameDef<F>,
  state: Readonly<GameState<F>>,
  on: { verbs?: Record<string, Handler<F>> },
): { verb: string; label: string }[] {
  const all = Object.entries(def.verbs ?? {});
  // The right button looks also in a game that has no list of verbs.
  if (!def.verbs?.look && on.verbs?.look) all.unshift(['look', { label: '' }]);
  return all
    .filter(([verb, { other }]) => on.verbs?.[verb] || other)
    .map(([verb, { label }]) => ({ verb, label: textOf(label, state) }));
}

/** Every action the player could take now. */
export function possibleActions<F extends Flags>(def: GameDef<F>, state: Readonly<GameState<F>>): Action[] {
  if (state.talk) {
    return talkOptions(def, state).map((_, option) => ({ type: 'choose', option }));
  }
  if (state.box !== null) {
    const inside = Object.keys(state.boxes[state.box] ?? {});
    return [
      ...inside.map((item): Action => ({ type: 'take', item })),
      ...state.items.map((item): Action => ({ type: 'put', item })),
      ...[...inside, ...state.items].map((item): Action => ({ type: 'look', item })),
      { type: 'shut' },
    ];
  }
  const spots = hotspotsFor(def, state);
  return [
    ...spots.map((h): Action => ({ type: 'click', hotspot: h.id })),
    ...spots.flatMap((h) =>
      verbsFor(def, state, h).map(({ verb }): Action => ({ type: 'verb', verb, hotspot: h.id })),
    ),
    ...state.items.flatMap((item) => [
      { type: 'look', item } as Action,
      ...verbsFor(def, state, def.items[item] ?? {})
        .filter(({ verb }) => verb !== 'look')
        .map(({ verb }): Action => ({ type: 'handle', verb, item })),
      ...spots.map((h): Action => ({ type: 'use', item, hotspot: h.id })),
      ...state.items
        .filter((on) => canCombine(def, state, item, on))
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
      const own = blocked ?? hotspot.use?.[action.item];
      if (own) own(turn);
      // From the nearest to the farthest: the place, the thing, and then the game.
      else if (hotspot.useAny && hotspot.useAny(turn, action.item) !== false) return;
      else if (item.useAny && item.useAny(turn, hotspot) !== false) return;
      else def.useAnything(turn, action.item, hotspot);
      return;
    }
    case 'verb': {
      const { verb } = action;
      const { id, verbs, label } = findHotspot(def, state, action.hotspot);
      const own = verbs?.[verb];
      const other = def.verbs?.[verb]?.other;
      if (own) own(turn);
      else if (other) other(turn, { label: textOf(label, state), hotspot: id });
      else throw new Error(`Nothing to ${verb}: ${id}`);
      return;
    }
    case 'handle': {
      const { verb } = action;
      const { verbs, name, blocked } = findItem(def, state, action.item);
      const own = blocked?.(state) ?? verbs?.[verb];
      const other = def.verbs?.[verb]?.other;
      if (own) own(turn);
      else if (other) other(turn, { label: textOf(name, state), item: action.item });
      else throw new Error(`Nothing to ${verb}: ${action.item}`);
      return;
    }
    case 'combine': {
      const { item, on } = action;
      const [held, other] = [findItem(def, state, item), findItem(def, state, on)];
      const blocked = held.blocked?.(state) ?? other.blocked?.(state);
      const reply = pairOf(def, state, item, on);
      if (!reply) throw new Error(`Cannot be combined: ${item}, ${on}`);
      (blocked ?? reply)(turn);
      return;
    }
    case 'look': {
      const item = findItem(def, state, action.item);
      (item.blocked?.(state) ?? item.look)(turn);
      return;
    }
    case 'put': {
      const [id, box] = openBox(def, state);
      const item = findItem(def, state, action.item);
      const kinds = Object.keys(state.boxes[id] ?? {});
      const full = box.room !== undefined && !kinds.includes(action.item) && kinds.length >= box.room;
      const refused =
        item.blocked?.(state) ?? box.refuses?.(action.item, state) ?? (full ? box.full : undefined);
      if (refused) refused(turn);
      else if (full) throw new Error(`Nothing is said when it is full: ${id}`);
      else {
        turn.put(action.item, id);
        box.put?.(turn, action.item);
      }
      return;
    }
    case 'take': {
      const [id, box] = openBox(def, state);
      if (!state.boxes[id]?.[action.item]) throw new Error(`Not in there: ${action.item}`);
      const full = turn.hasRoom || turn.has(action.item) ? undefined : def.carries?.full;
      const refused = box.refuses?.(action.item, state) ?? full;
      if (refused) refused(turn);
      else {
        turn.take(action.item, id);
        box.taken?.(turn, action.item);
      }
      return;
    }
    case 'shut': {
      const [, box] = openBox(def, state);
      turn.shut();
      box.shut?.(turn);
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

/** Something that is carried, or that lies in the open container. */
function findItem<F extends Flags>(def: GameDef<F>, state: Readonly<GameState<F>>, id: string) {
  const item = def.items[id];
  const there = state.items.includes(id) || (state.box !== null && state.boxes[state.box]?.[id]);
  if (!item || !there) throw new Error(`Item not carried: ${id}`);
  return item;
}

function openBox<F extends Flags>(
  def: GameDef<F>,
  { box }: Readonly<GameState<F>>,
): [string, ContainerDef<F>] {
  const found = box === null ? undefined : def.containers?.[box];
  if (box === null || !found) throw new Error('No container is open');
  return [box, found];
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
    amounts: { ...state.amounts },
    had: [...state.had],
    boxes: Object.fromEntries(Object.entries(state.boxes).map(([id, inside]) => [id, { ...inside }])),
    talk: state.talk ? { ...state.talk } : null,
    counts: { ...state.counts },
    hints: { ...state.hints },
  };
}

/**
 * By lot, and still the same every time: the same action in the same state always gives the same result. Goes through
 * all of them before any comes again, and never gives the last one of a round first in the next.
 */
export function drawn(id: string, count: number, of: number): number {
  if (of < 3) return count % of;
  const order = (round: number): number[] => {
    let seed = [...`${id}/${round}`].reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) | 0, 17);
    const all = Array.from({ length: of }, (_, i) => i);
    for (let i = of - 1; i > 0; i--) {
      seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 1;
      const j = (seed >>> 0) % (i + 1);
      [all[i], all[j]] = [all[j] as number, all[i] as number];
    }
    return all;
  };
  const round = Math.floor(count / of);
  const now = order(round);
  // Two rounds never meet in the same one. The last of a round is never moved, because the next one looks at it.
  if (round > 0 && order(round - 1).at(-1) === now[0])
    [now[0], now[1]] = [now[1] as number, now[0] as number];
  return now[count % of] as number;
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

  give(item: string, count = 1): void {
    this.known(item);
    const { items } = this.current;
    const before = this.count(item);
    if (before === 0) {
      if (!this.hasRoom) throw new Error(`No room for: ${item}`);
      items.push(item);
    }
    this.number(item, before + count);
  }

  get hasRoom(): boolean {
    const most = this.def.carries?.most;
    return most === undefined || this.current.items.length < most;
  }

  had(item: string): boolean {
    return this.current.had.includes(item);
  }

  open(container: string): void {
    if (!this.def.containers?.[container]) throw new Error(`Unknown container: ${container}`);
    this.current.box = container;
    this.stale = true;
  }

  shut(): void {
    this.current.box = null;
    this.stale = true;
  }

  put(item: string, container: string, count = this.count(item)): void {
    if (count < 1 || count > this.count(item)) throw new Error(`Not that many carried: ${item}`);
    const inside = this.inside(container);
    inside[item] = (inside[item] ?? 0) + count;
    this.drop(item, count);
  }

  take(item: string, container: string, count = this.inside(container)[item] ?? 0): void {
    const inside = this.inside(container);
    const left = (inside[item] ?? 0) - count;
    if (count < 1 || left < 0) throw new Error(`Not that many in there: ${item}`);
    if (left > 0) inside[item] = left;
    else delete inside[item];
    this.give(item, count);
  }

  private inside(container: string): Record<string, number> {
    const inside = this.current.boxes[container];
    if (!inside) throw new Error(`Unknown container: ${container}`);
    return inside;
  }

  drop(item: string, count = Number.POSITIVE_INFINITY): void {
    this.number(item, this.count(item) - count);
  }

  swap(item: string, by: string): void {
    this.known(by);
    const { items } = this.current;
    const at = items.indexOf(item);
    if (at < 0) throw new Error(`Item not carried: ${item}`);
    // Where it was, or beside the others of its kind if there are more of them.
    const before = this.count(by);
    if (before === 0) {
      const beside = this.count(item) > 1;
      if (beside && !this.hasRoom) throw new Error(`No room for: ${by}`);
      items.splice(beside ? at + 1 : at, 0, by);
    }
    this.number(by, before + 1);
    this.drop(item, 1);
  }

  count(item: string): number {
    return countOf(this.current, item);
  }

  /** Sets how many there are. With none left the thing is gone. */
  private number(item: string, count: number): void {
    const { [item]: _, ...others } = this.current.amounts;
    const many = this.def.items[item]?.many && count > 1;
    this.current.amounts = many ? { ...others, [item]: count } : others;
    if (count > 0 && !this.had(item)) this.current.had.push(item);
    if (count < 1) this.current.items = this.current.items.filter((i) => i !== item);
    this.stale = true;
  }

  private known(item: string): void {
    if (!this.def.items[item]) throw new Error(`Unknown item: ${item}`);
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

  vary(id: string, replies: Reply[], after: 'stay' | 'again' | 'chance' = 'stay'): void {
    const count = this.current.counts[id] ?? 0;
    const at = { stay: Math.min(count, replies.length - 1), again: count % replies.length }[after as 'stay'];
    const reply = replies[at ?? drawn(id, count, replies.length)];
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
