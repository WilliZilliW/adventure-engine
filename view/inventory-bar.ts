import type { Flags, GameDef, GameState } from '../core/types';
import { el } from './dom';

/** The picture of a carried thing. It may depend on what has been done to the thing. */
export type Icon<F extends Flags> = string | ((state: Readonly<GameState<F>>) => string);

export interface CarriedItem {
  id: string;
  name: string;
  icon: string;
  blocked: boolean;
}

export function carriedItems<F extends Flags>(
  def: GameDef<F>,
  state: Readonly<GameState<F>>,
  icons: Record<string, Icon<F>>,
): CarriedItem[] {
  return state.items.flatMap((id) => {
    const item = def.items[id];
    if (!item) return [];
    const icon = icons[id] ?? '';
    return {
      id,
      name: typeof item.name === 'function' ? item.name(state) : item.name,
      icon: typeof icon === 'function' ? icon(state) : icon,
      blocked: item.blocked?.(state) !== undefined,
    };
  });
}

/** A movement that began then, and is not to begin again. */
const goingOn = (since: number): string => `animation-delay: ${Math.round(since - performance.now())}ms`;

/** Click an item to hold it, click it again to look at it. */
export class InventoryBar {
  readonly root = el('div', { class: 'inventory', role: 'toolbar', 'aria-label': 'Carried things' });
  private items: CarriedItem[] = [];
  /** What has come in or changed, and when: the bar is made anew all the time, and a movement goes on in the next one. */
  private readonly news = new Map<string, { how: 'new' | 'changed'; since: number }>();
  /** One thing lies on another for as long as it is talked about. */
  private pair: { item: string; on: string; since: number } | undefined;
  held: CarriedItem | undefined;

  constructor(
    private readonly events: {
      hold: (item: CarriedItem | undefined) => void;
      look: (id: string) => void;
      /** One thing used on another. Without this a click on another thing takes it in the hand instead. */
      combine?: (item: string, on: string) => void;
      point: (label: string | undefined) => void;
    },
  ) {}

  render(items: CarriedItem[]): void {
    const before = (id: string) => this.items.find((i) => i.id === id);
    // Something new comes in, and something that has another picture than before draws the eye to it.
    for (const { id, icon } of items) {
      const old = before(id);
      if (old?.icon !== icon) this.news.set(id, { how: old ? 'changed' : 'new', since: performance.now() });
    }
    // Two things that have become something else say so themselves.
    const { pair } = this;
    const same = (id: string) => items.some((i) => i.id === id && i.icon === before(id)?.icon);
    if (pair && !(same(pair.item) && same(pair.on))) this.pair = undefined;
    const buttons = items.map((item) => {
      const news = this.news.get(item.id);
      return el(
        'button',
        {
          type: 'button',
          class: `item${item.blocked ? ' blocked' : ''}${news ? ` ${news.how}` : ''}`,
          style: news ? goingOn(news.since) : '',
          'data-id': item.id,
          'aria-label': item.name,
          'aria-pressed': String(this.held?.id === item.id),
          click: () => this.pick(item),
          pointerenter: () => this.events.point(this.labelFor(item)),
          pointerleave: () => this.events.point(undefined),
        },
        el('img', { src: item.icon, alt: '', draggable: 'false' }),
      );
    });
    this.items = items;
    this.root.replaceChildren(...buttons);
    this.root.classList.toggle('empty', items.length === 0);
    this.showPair();
    if (this.held && !items.some((i) => i.id === this.held?.id && !i.blocked)) this.hold(undefined);
  }

  /** Lays one thing on another, until they are taken apart. */
  together(item: string, on: string): void {
    this.pair = { item, on, since: performance.now() };
    this.showPair();
  }

  apart(): void {
    if (!this.pair) return;
    this.pair = undefined;
    this.showPair();
  }

  private showPair(): void {
    const { pair } = this;
    for (const button of this.root.children) {
      const id = button.getAttribute('data-id');
      button.classList.toggle('lent', id === pair?.item);
      const laid = button.querySelector('.laid');
      if (id !== pair?.on) laid?.remove();
      else if (!laid) {
        const src = this.items.find((i) => i.id === pair.item)?.icon ?? '';
        const style = goingOn(pair.since);
        button.append(el('img', { class: 'laid', src, alt: '', draggable: 'false', style }));
      }
    }
  }

  hold(item: CarriedItem | undefined): void {
    this.held = item;
    for (const button of this.root.children) {
      button.setAttribute('aria-pressed', String(button.getAttribute('data-id') === item?.id));
    }
    this.events.hold(item);
  }

  private labelFor(item: CarriedItem): string {
    if (this.held?.id === item.id) return `Look at ${item.name}`;
    return this.held && this.events.combine ? `Use ${this.held.name} on: ${item.name}` : item.name;
  }

  private pick(item: CarriedItem): void {
    const { held } = this;
    this.apart();
    if (held && held.id !== item.id && this.events.combine) {
      this.hold(undefined);
      this.events.combine(held.id, item.id);
    } else if (item.blocked || this.held?.id === item.id) {
      this.hold(undefined);
      this.events.look(item.id);
    } else {
      this.hold(item);
    }
  }
}
