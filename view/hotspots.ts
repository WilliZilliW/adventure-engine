import type { Area, Flags, GameState, HotspotDef } from '../core/types';
import { svgEl } from './dom';
import { STAGE_HEIGHT, STAGE_WIDTH } from './stage-size';

export interface PointedAt {
  id: string;
  /** The name, as it is written in the game. */
  label: string;
  kind: string;
  /** The direction of the arrow of an exit. */
  way?: string;
  /** The middle of it, in units of the picture. */
  x: number;
  y: number;
  keyboard: boolean;
}

export interface HotspotEvents {
  /** The place is in pixels of the window. */
  choose: (id: string, at: { x: number; y: number }) => void;
  /** The right button, or what stands for it on a keyboard. */
  other: (id: string, at: { x: number; y: number }) => void;
  /** A click where there is no hotspot, in units of the picture. */
  miss?: (x: number, y: number) => void;
  /** The button is held down where there is no hotspot. Comes again and again, with the place where the pointer is. */
  drive?: (x: number, y: number) => void;
  /** Where a figure is, for the hotspots that follow one. */
  figure?: (id: string) => { x: number; y: number; scale: number } | undefined;
  /** Puts a name into the language of the player. */
  say: (name: string) => string;
  /** The pointer or the keyboard focus is on a hotspot, or on none. */
  point: (spot: PointedAt | undefined) => void;
}

/** Milliseconds after which a button that is down is held and not clicked. */
const HELD = 280;
/** How often the hero is told where the pointer is now. */
const DRIVE = 90;

/** Hotspots are real buttons on top of the picture, so they work with a keyboard as well. */
export class HotspotLayer {
  readonly root = svgEl('svg', {
    viewBox: `0 0 ${STAGE_WIDTH} ${STAGE_HEIGHT}`,
    class: 'hotspots',
  }) as SVGSVGElement;

  /** The hotspot a keyboard player was on, so that they do not lose their place. */
  private place: string | null = null;
  private following: { shape: SVGElement; on: string }[] = [];
  private box = '';
  private seen = { x: 0, y: 0, w: STAGE_WIDTH, h: STAGE_HEIGHT };
  /** The button was held down, so the click at the end of it is not one. */
  private drove = false;

  constructor(private readonly events: HotspotEvents) {
    this.root.addEventListener('click', (event) => {
      if (event.target !== this.root || this.drove) return;
      this.events.miss?.(...this.inPicture(event));
    });
    this.root.addEventListener('pointerdown', (event) => {
      this.drove = false;
      if (event.button !== 0 || event.target !== this.root || !this.events.drive) return;
      let at: PointerEvent = event;
      const move = (next: PointerEvent) => {
        at = next;
      };
      const begun = performance.now();
      const timer = window.setInterval(() => {
        if (performance.now() - begun < HELD) return;
        this.drove = true;
        this.events.drive?.(...this.inPicture(at));
      }, DRIVE);
      const end = () => {
        window.clearInterval(timer);
        window.removeEventListener('pointermove', move);
      };
      window.addEventListener('pointermove', move);
      for (const type of ['pointerup', 'pointercancel', 'blur'])
        window.addEventListener(type, end, { once: true });
    });
  }

  /** Shows the part of the picture that the camera sees. */
  look({ x, y, w, h }: { x: number; y: number; w: number; h: number }): void {
    const box = [x, y, w, h].map((n) => Math.round(n * 100) / 100).join(' ');
    if (box === this.box) return;
    this.box = box;
    this.seen = { x, y, w, h };
    this.root.setAttribute('viewBox', box);
  }

  private inPicture({ clientX, clientY }: MouseEvent): [number, number] {
    const { left, top, width, height } = this.root.getBoundingClientRect();
    const { x, y, w, h } = this.seen;
    return [x + ((clientX - left) / width) * w, y + ((clientY - top) / height) * h];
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
            way: h.way,
            x: x + (box.x + box.w / 2) * scale,
            y: y + (box.y + box.h / 2) * scale,
            keyboard,
          });
        };
        if (h.on !== undefined) this.following.push({ shape, on: h.on });
        shape.setAttribute('class', `hotspot hotspot-${h.kind}`);
        shape.setAttribute('role', 'button');
        shape.setAttribute('tabindex', '0');
        shape.setAttribute('aria-label', this.events.say(label));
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
