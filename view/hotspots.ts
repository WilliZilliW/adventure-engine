import type { Area, Flags, GameState, HotspotDef } from '../core/types';
import { svgEl } from './dom';
import { STAGE_HEIGHT, STAGE_WIDTH } from './stage-size';

export interface PointedAt {
  id: string;
  label: string;
  kind: string;
  /** The middle of it, in stage units. */
  x: number;
  y: number;
  keyboard: boolean;
}

export interface HotspotEvents {
  /** The place is in pixels of the window. */
  choose: (id: string, at: { x: number; y: number }) => void;
  /** The right button, or what stands for it on a keyboard. */
  other: (id: string, at: { x: number; y: number }) => void;
  /** A click where there is no hotspot, in stage units. */
  miss?: (x: number, y: number) => void;
  /** Where a figure is, for the hotspots that follow one. */
  figure?: (id: string) => { x: number; y: number; scale: number } | undefined;
  /** The pointer or the keyboard focus is on a hotspot, or on none. */
  point: (spot: PointedAt | undefined) => void;
}

/** Hotspots are real buttons on top of the picture, so they work with a keyboard as well. */
export class HotspotLayer {
  readonly root = svgEl('svg', {
    viewBox: `0 0 ${STAGE_WIDTH} ${STAGE_HEIGHT}`,
    class: 'hotspots',
  }) as SVGSVGElement;

  /** The hotspot a keyboard player was on, so that they do not lose their place. */
  private place: string | null = null;
  private following: { shape: SVGElement; on: string }[] = [];

  constructor(private readonly events: HotspotEvents) {
    this.root.addEventListener('click', (event) => {
      if (event.target !== this.root) return;
      const box = this.root.getBoundingClientRect();
      this.events.miss?.(
        ((event.clientX - box.left) / box.width) * STAGE_WIDTH,
        ((event.clientY - box.top) / box.height) * STAGE_HEIGHT,
      );
    });
  }

  render<F extends Flags>(hotspots: HotspotDef<F>[], state: Readonly<GameState<F>>): void {
    this.events.point(undefined);
    this.following = [];
    // Those that belong to a figure lie under the others, so that a figure never covers something else.
    const order = [
      ...hotspots.filter((h) => h.on !== undefined),
      ...hotspots.filter((h) => h.on === undefined),
    ];
    this.root.replaceChildren(
      ...order.map((h) => {
        const label = typeof h.label === 'function' ? h.label(state) : h.label;
        const shape = shapeFor(h.area);
        const box = boundsOf(h.area);
        const point = (keyboard: boolean) => {
          const on = h.on === undefined ? undefined : this.events.figure?.(h.on);
          const { x, y, scale } = on ?? { x: 0, y: 0, scale: 1 };
          this.events.point({
            id: h.id,
            label,
            kind: h.kind,
            x: x + (box.x + box.w / 2) * scale,
            y: y + (box.y + box.h / 2) * scale,
            keyboard,
          });
        };
        if (h.on !== undefined) this.following.push({ shape, on: h.on });
        shape.setAttribute('class', `hotspot hotspot-${h.kind}`);
        shape.setAttribute('role', 'button');
        shape.setAttribute('tabindex', '0');
        shape.setAttribute('aria-label', label);
        shape.setAttribute('data-id', h.id);
        const middle = () => {
          const { x, y, width, height } = shape.getBoundingClientRect();
          return { x: x + width / 2, y: y + height / 2 };
        };
        shape.addEventListener('click', (event) => {
          const { clientX: x, clientY: y } = event as MouseEvent;
          this.events.choose(h.id, { x, y });
        });
        shape.addEventListener('contextmenu', (event) => {
          event.preventDefault();
          event.stopPropagation();
          const { clientX: x, clientY: y, button } = event as MouseEvent;
          this.events.other(h.id, button === 2 ? { x, y } : middle());
        });
        shape.addEventListener('keydown', (event) => {
          const { key, shiftKey } = event as KeyboardEvent;
          if (key !== 'Enter' && key !== ' ') return;
          event.preventDefault();
          event.stopPropagation();
          if (shiftKey) this.events.other(h.id, middle());
          else this.events.choose(h.id, middle());
        });
        shape.addEventListener('pointerenter', () => point(false));
        shape.addEventListener('pointerleave', () => this.events.point(undefined));
        shape.addEventListener('focus', () => {
          if (shape.matches(':focus-visible')) point(true);
        });
        shape.addEventListener('blur', () => this.events.point(undefined));
        return shape;
      }),
    );
    this.follow();
    if (this.place) this.root.querySelector<SVGElement>(`[data-id="${CSS.escape(this.place)}"]`)?.focus();
  }

  /** Moves the hotspots of figures to where the figures are. */
  follow(): void {
    for (const { shape, on } of this.following) {
      const at = this.events.figure?.(on);
      shape.toggleAttribute('hidden', !at);
      if (at) shape.setAttribute('transform', `translate(${at.x} ${at.y}) scale(${at.scale})`);
    }
  }

  revealAll(on: boolean): void {
    this.root.classList.toggle('reveal', on);
  }

  setActive(on: boolean): void {
    const focused = document.activeElement;
    if (!on && focused instanceof SVGElement && this.root.contains(focused)) {
      this.place = focused.matches(':focus-visible') ? focused.getAttribute('data-id') : null;
      // Otherwise the hotspot would swallow the key that moves the text on.
      focused.blur();
    }
    this.root.toggleAttribute('inert', !on);
  }
}

function shapeFor(area: Area): SVGElement {
  if ('points' in area) {
    return svgEl('polygon', { points: area.points.map((p) => p.join(',')).join(' ') });
  }
  return svgEl('rect', { x: area.x, y: area.y, width: area.w, height: area.h, rx: 10 });
}

export function boundsOf(area: Area): { x: number; y: number; w: number; h: number } {
  if (!('points' in area)) return area;
  const xs = area.points.map((p) => p[0]);
  const ys = area.points.map((p) => p[1]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
