import type { Flags, GameDef, GameState } from '../core/types';
import { el } from './dom';

export interface CarriedItem {
  id: string;
  name: string;
  icon: string;
  blocked: boolean;
}

export function carriedItems<F extends Flags>(
  def: GameDef<F>,
  state: Readonly<GameState<F>>,
  icons: Record<string, string>,
): CarriedItem[] {
  return state.items.flatMap((id) => {
    const item = def.items[id];
    if (!item) return [];
    return {
      id,
      name: typeof item.name === 'function' ? item.name(state) : item.name,
      icon: icons[id] ?? '',
      blocked: item.blocked?.(state) !== undefined,
    };
  });
}

/** Click an item to hold it, click it again to look at it. */
export class InventoryBar {
  readonly root = el('div', { class: 'inventory', role: 'toolbar', 'aria-label': 'Carried things' });
  private items: CarriedItem[] = [];
  held: CarriedItem | undefined;

  constructor(
    private readonly events: {
      hold: (item: CarriedItem | undefined) => void;
      look: (id: string) => void;
      point: (label: string | undefined) => void;
    },
  ) {}

  render(items: CarriedItem[]): void {
    const isNew = (id: string) => !this.items.some((i) => i.id === id);
    const buttons = items.map((item) =>
      el(
        'button',
        {
          type: 'button',
          class: `item${item.blocked ? ' blocked' : ''}${isNew(item.id) ? ' new' : ''}`,
          'data-id': item.id,
          'aria-label': item.name,
          'aria-pressed': String(this.held?.id === item.id),
          click: () => this.pick(item),
          pointerenter: () =>
            this.events.point(this.held?.id === item.id ? `Look at ${item.name}` : item.name),
          pointerleave: () => this.events.point(undefined),
        },
        el('img', { src: item.icon, alt: '', draggable: 'false' }),
      ),
    );
    this.items = items;
    this.root.replaceChildren(...buttons);
    this.root.classList.toggle('empty', items.length === 0);
    if (this.held && !items.some((i) => i.id === this.held?.id && !i.blocked)) this.hold(undefined);
  }

  hold(item: CarriedItem | undefined): void {
    this.held = item;
    for (const button of this.root.children) {
      button.setAttribute('aria-pressed', String(button.getAttribute('data-id') === item?.id));
    }
    this.events.hold(item);
  }

  private pick(item: CarriedItem): void {
    if (item.blocked || this.held?.id === item.id) {
      this.hold(undefined);
      this.events.look(item.id);
    } else {
      this.hold(item);
    }
  }
}
