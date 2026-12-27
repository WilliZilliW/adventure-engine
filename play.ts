import { type HintEntry, hintEntries } from './core/hints';
import { hotspotsFor, newGame, perform, possibleActions, talkOptions } from './core/rules';
import { type SaveSlot, type SaveStore, saveSlot } from './core/save';
import { loadSettings, type Settings, storeSettings } from './core/settings';
import type { Action, Effect, Flags, GameDef, GameState, Line } from './core/types';
import { Captions, SAME_CLICK } from './view/captions';
import { Cursor } from './view/cursor';
import { el } from './view/dom';
import { HotspotLayer } from './view/hotspots';
import { carriedItems, InventoryBar } from './view/inventory-bar';
import { Panels } from './view/panel';
import { createPictureGame, type Look, type Picture, type PictureScene } from './view/picture';
import { settingsForm } from './view/settings-form';
import { SoundDesk, type SoundFile } from './view/sound-desk';
import { fitStage } from './view/stage-size';

/** What a cue can use to put on its show. */
export interface Stage<F extends Flags> {
  picture: PictureScene;
  sound: SoundDesk;
  settings: Readonly<Settings>;
  /** The state that is on the screen now. */
  state: Readonly<GameState<F>>;
  /**
   * Shows the current state with something changed only in the picture, for example a door that is
   * open for a moment. The next real change of state forgets it.
   */
  repaint: (changes: Record<string, string | number>, ms: number) => Promise<void>;
  /** Describes a sound in words, if the player wants that. */
  describe: (text: string) => void;
  /** Waits, unless the player has clicked to skip. */
  wait: (ms: number) => Promise<void>;
  readonly skipped: boolean;
  root: HTMLElement;
}

export type Cue<F extends Flags> = (stage: Stage<F>) => Promise<void> | void;

export interface Art<F extends Flags> {
  look: Look;
  /** Loads the pictures that this state needs. Asking again costs nothing when they are here. */
  load: (state: Readonly<GameState<F>>, progress: (part: number) => void) => Promise<void>;
  /** Loads what will be needed later, once the player has begun. */
  ahead?: () => Promise<void>;
  paint: (state: Readonly<GameState<F>>, changes?: Record<string, string | number>) => Picture;
}

export interface JournalPage {
  title: string;
  paragraphs: string[];
  /** Lines in the margin that are not hints. */
  margin?: string[];
  /** A small note below the page, in the voice of the game. */
  footer?: string;
  /** A named action offered at the bottom of the page. */
  action?: { name: string; label: string };
}

export interface Presentation<F extends Flags> {
  title: string;
  tagline: string;
  warnings: string[];
  startLabel: string;
  continueLabel: string;
  /** The first one is used unless the player has chosen another. */
  arts: Art<F>[];
  icons: Record<string, string>;
  sounds: Record<string, SoundFile>;
  /** Background sounds and their levels. */
  loops: (state: Readonly<GameState<F>>) => Record<string, number>;
  cues: Record<string, Cue<F>>;
  /** Called whenever a state is about to be shown. */
  follow?: (state: Readonly<GameState<F>>) => void;
  /** How many milliseconds a new place takes to come out of the dark. Normally only a moment. */
  arrival?: (from: Readonly<GameState<F>>, to: Readonly<GameState<F>>) => number | undefined;
  journal?: (state: Readonly<GameState<F>>) => JournalPage;
  /** What this game calls its journal. Used on the button and as the name of the panel. */
  journalTitle?: string;
  hintsTitle: string;
  hintsIntro: string;
}

/** A cue with this name opens the journal. */
export const OPEN_JOURNAL = 'journal';
/** How long a cue plays before a click can skip it. The player may still be clicking through the text before it. */
const CUE_BEGINS = 700;
/** Milliseconds in which a line that matters can not be clicked away, so that nobody loses it before seeing it. */
const SEEN = 900;
/** How many times the cursor also says in words that a click moves the text on. */
const TOLD = 5;
/** An action with this name is offered as a button that leaves a close-up. */
export const BACK = 'back';

export interface Running<F extends Flags> {
  readonly state: GameState<F>;
  readonly busy: boolean;
  act: (action: Action) => Promise<void>;
  picture: PictureScene;
}

export async function play<F extends Flags>(
  def: GameDef<F>,
  show: Presentation<F>,
  parent: HTMLElement,
  store: SaveStore = window.localStorage,
): Promise<Running<F>> {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const settings = loadSettings(def.id, store, { stillCamera: calm });
  const canvas = el('div', { class: 'canvas' });
  const picture = await createPictureGame(canvas);
  return new Player(def, show, parent, canvas, picture, store, settings);
}

class Player<F extends Flags> implements Running<F> {
  state: GameState<F>;
  busy = false;
  private readonly save: SaveSlot<F>;
  private readonly sound: SoundDesk;
  private readonly stage = el('div', { class: 'stage' });
  private readonly hud = el('div', { class: 'hud', hidden: true });
  private readonly shield = el('div', { class: 'shield', hidden: true });
  private readonly captions = new Captions();
  private readonly cursor: Cursor;
  private readonly panels: Panels;
  private readonly hotspots: HotspotLayer;
  private readonly inventory: InventoryBar;
  private readonly backButton = this.hudButton('Step back', 'back', () =>
    this.act({ type: 'do', name: BACK }),
  );
  private readonly lookButton = this.hudButton('Look', 'look', () => this.nextArt());
  private art: Art<F>;
  private soundLoading?: Promise<void>;
  private shown: GameState<F>;
  private skip?: () => void;
  private skipped = false;
  /** When the player last moved something on, and the moment before which clicks do nothing. */
  private moved = 0;
  private deaf = 0;
  private told = 0;
  /** The moment before which the last line stays. */
  private stays = 0;
  private started = false;
  private readonly said: Line[] = [];

  constructor(
    private readonly def: GameDef<F>,
    private readonly show: Presentation<F>,
    parent: HTMLElement,
    canvas: HTMLElement,
    readonly picture: PictureScene,
    private readonly store: SaveStore,
    private settings: Settings,
  ) {
    this.save = saveSlot(def, store);
    this.sound = new SoundDesk(show.sounds, settings);
    this.art = this.savedArt();
    this.state = newGame(def).state;
    this.shown = this.state;

    this.cursor = new Cursor(this.stage);
    this.panels = new Panels(() => [this.hotspots.root as unknown as HTMLElement, this.hud]);
    this.hotspots = new HotspotLayer({
      choose: (id) => this.useOrClick(id),
      point: (spot) => {
        if (!spot) this.cursor.set('idle');
        else {
          const held = this.inventory.held;
          this.cursor.set(
            held ? 'act' : spot.kind,
            held ? `Use ${held.name} on: ${spot.label}` : spot.label,
            spot.keyboard ? this.toPixels(spot) : undefined,
          );
        }
      },
    });
    this.inventory = new InventoryBar({
      hold: (item) => {
        this.cursor.hold(item?.icon);
        this.cursor.set('idle');
      },
      look: (id) => this.act({ type: 'look', item: id }),
      point: (label) => this.cursor.set(label ? 'act' : 'idle', label),
    });
    this.hud.append(
      this.inventory.root,
      el(
        'div',
        { class: 'buttons' },
        this.backButton,
        this.hudButton('Show what can be touched (H)', 'reveal', () => this.reveal()),
        ...(show.journal
          ? [this.hudButton(`${this.journalTitle} and hints (J)`, 'journal', () => this.openJournal())]
          : []),
        this.hudButton('Settings (Esc)', 'settings', () => this.openSettings()),
      ),
      this.lookButton,
    );
    this.stage.append(
      canvas,
      this.hotspots.root as unknown as HTMLElement,
      this.hud,
      this.shield,
      this.captions.root,
      this.panels.root,
    );
    parent.replaceChildren(this.stage, this.cursor.root);
    this.shield.addEventListener('click', () => this.moveOn());
    window.addEventListener('keydown', (event) => this.key(event));
    window.addEventListener('resize', () => this.fit());
    window.addEventListener('pointermove', (event) => this.look(event));
    this.fit();
    this.applySettings();
    this.lookButton.hidden = show.arts.length < 2;
    this.openTitle();
  }

  // Playing

  async act(action: Action): Promise<void> {
    if (this.busy || !this.started) return;
    this.captions.clear();
    const result = perform(this.def, this.state, action);
    await this.perform(result.state, result.effects);
  }

  private async perform(state: GameState<F>, effects: Effect<F>[]): Promise<void> {
    this.state = state;
    // Saved before the show, so that closing the page in the middle loses nothing.
    this.save.write(state);
    this.setBusy(true);
    try {
      for (const [i, effect] of effects.entries()) {
        // The last line stays on the screen without waiting for a click.
        const last = effects.slice(i + 1).every((later) => later.type === 'show');
        if (effect.type === 'show') await this.showState(effect.state);
        else if (effect.type === 'say') await this.sayLine(effect.line, last && !state.talk);
        else await this.playCue(effect.name);
      }
      // The second half of a double click must not reach the picture and wipe out the last line.
      await pause(Math.max(this.moved + SAME_CLICK, this.stays) - performance.now());
    } finally {
      this.shown = state;
      this.setBusy(false);
      this.refresh();
    }
  }

  private async showState(state: GameState<F>): Promise<void> {
    const before = this.shown;
    this.shown = state;
    this.renderHud(state);
    this.sound.setLoops(this.show.loops(state));
    const next = this.art.paint(state);
    if (before.view === state.view && before.variant === state.variant) {
      this.show.follow?.(state);
      await this.picture.show(next, 220);
      return;
    }
    // Moving somewhere else: through a short darkness.
    await this.picture.darken(1, 140);
    await this.fetch(state);
    this.show.follow?.(state);
    await this.picture.show(next, 0);
    await this.picture.darken(0, this.show.arrival?.(before, state) ?? 220);
  }

  /** Waits in the dark until the pictures of a new place are here. Normally they were loaded long ago. */
  private async fetch(state: GameState<F>): Promise<void> {
    const slow = window.setTimeout(() => this.cursor.wait('Loading'), 400);
    for (let tries = 1; ; tries++) {
      try {
        await this.art.load(state, () => {});
        break;
      } catch (error) {
        console.warn('The pictures could not be loaded', error);
        this.cursor.wait('Loading. The connection is slow');
        await pause(Math.min(tries * 2000, 10_000));
      }
    }
    window.clearTimeout(slow);
    this.cursor.wait(undefined);
  }

  private async sayLine(line: Line, last: boolean): Promise<void> {
    this.said.push(line);
    if (this.said.length > 60) this.said.shift();
    if (last) {
      this.captions.leave(line);
      if (line.apart) this.stays = performance.now() + SEEN;
      return;
    }
    this.deaf = performance.now() + SAME_CLICK;
    this.cursor.wait(this.told++ < TOLD ? 'Go on' : '');
    await this.captions.say(line);
    this.cursor.wait(undefined);
  }

  private async playCue(name: string): Promise<void> {
    if (name === OPEN_JOURNAL) {
      this.openJournal();
      return;
    }
    const cue = this.show.cues[name];
    if (!cue) {
      console.warn(`No such cue: ${name}`);
      return;
    }
    this.skipped = false;
    this.deaf = performance.now() + CUE_BEGINS;
    this.captions.clear();
    const player = this;
    await cue({
      picture: this.picture,
      sound: this.sound,
      settings: this.settings,
      state: this.shown,
      root: this.stage,
      repaint: (changes, ms) => this.picture.show(this.art.paint(this.shown, changes), ms),
      describe: (text) => this.captions.describe(text),
      wait: (ms) => this.wait(ms),
      get skipped() {
        return player.skipped;
      },
    });
  }

  private wait(ms: number): Promise<void> {
    if (this.skipped || ms <= 0) return Promise.resolve();
    return new Promise((done) => {
      const finish = () => {
        window.clearTimeout(timer);
        this.skip = undefined;
        done();
      };
      const timer = window.setTimeout(finish, ms);
      this.skip = finish;
    });
  }

  /** A click or a key while something is being shown. */
  private moveOn(): void {
    const time = performance.now();
    if (time < this.deaf) return;
    this.moved = time;
    this.deaf = time + SAME_CLICK;
    if (this.captions.advance()) return;
    this.skipped = true;
    this.skip?.();
  }

  private useOrClick(hotspot: string): void {
    const held = this.inventory.held;
    if (held) {
      this.inventory.hold(undefined);
      this.act({ type: 'use', item: held.id, hotspot });
    } else {
      this.act({ type: 'click', hotspot });
    }
  }

  // Screen

  private setBusy(busy: boolean): void {
    this.busy = busy;
    this.shield.hidden = !busy;
    this.hotspots.setActive(!busy && !this.panels.open);
    this.hud.toggleAttribute('inert', busy || this.panels.open);
    if (busy) this.cursor.set('idle');
  }

  private refresh(): void {
    const { state } = this;
    this.renderHud(state);
    this.hotspots.render(state.talk ? [] : hotspotsFor(this.def, state), state);
    this.captions.choose(
      talkOptions(this.def, state).map((o) => o.text),
      (option) => {
        this.captions.choose([], () => {});
        this.act({ type: 'choose', option });
      },
    );
  }

  private renderHud(state: GameState<F>): void {
    this.inventory.render(carriedItems(this.def, state, this.show.icons));
    this.backButton.hidden = !possibleActions(this.def, state).some(
      (a) => a.type === 'do' && a.name === BACK,
    );
  }

  private hudButton(label: string, name: string, click: () => void): HTMLButtonElement {
    return el('button', {
      type: 'button',
      class: `hud-button hud-${name}`,
      'aria-label': label,
      click,
      pointerenter: () => this.cursor.set('act', label),
      pointerleave: () => this.cursor.set('idle'),
    });
  }

  private reveal(on = !this.stage.classList.contains('revealing')): void {
    this.stage.classList.toggle('revealing', on);
    this.hotspots.revealAll(on);
  }

  private fit(): void {
    const box = fitStage(window.innerWidth, window.innerHeight);
    Object.assign(this.stage.style, {
      left: `${box.left}px`,
      top: `${box.top}px`,
      width: `${box.width}px`,
      height: `${box.height}px`,
    });
    document.documentElement.style.setProperty('--u', `${box.unit}px`);
  }

  private toPixels(point: { x: number; y: number }): { x: number; y: number } {
    const { unit } = fitStage(window.innerWidth, window.innerHeight);
    return { x: point.x * unit, y: point.y * unit };
  }

  private look(event: PointerEvent): void {
    if (this.settings.stillCamera) return;
    this.picture.panTo(
      (event.clientX / window.innerWidth - 0.5) * 2,
      (event.clientY / window.innerHeight - 0.5) * 2,
    );
  }

  private key(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    const { key } = event;
    if (this.busy) {
      if (key === 'Enter' || key === ' ') {
        event.preventDefault();
        if (!event.repeat) this.moveOn();
      }
      return;
    }
    if (this.panels.open || !this.started) return;
    if (key === 'Escape') {
      if (this.inventory.held) this.inventory.hold(undefined);
      else if (!this.backButton.hidden) this.act({ type: 'do', name: BACK });
      else this.openSettings();
    } else if (key === 'h' || key === 'H') this.reveal();
    else if ((key === 'j' || key === 'J') && this.show.journal) this.openJournal();
    else if (key === 'l' || key === 'L') this.nextArt();
  }

  // Settings and art

  private applySettings(): void {
    const { settings } = this;
    const root = document.documentElement;
    root.style.setProperty('--text', String(settings.textSize));
    root.classList.toggle('plain-text', settings.plainText);
    root.classList.toggle('system-cursor', settings.systemCursor);
    this.captions.soundsOn = settings.captions;
    this.captions.auto = settings.autoText;
    root.classList.toggle('still', settings.stillCamera);
    this.sound.apply(settings);
    this.picture.calm = settings.stillCamera;
    if (settings.stillCamera) this.picture.panTo(0, 0);
  }

  private changeSettings(changes: Partial<Settings>): void {
    this.settings = { ...this.settings, ...changes };
    storeSettings(this.def.id, this.store, this.settings);
    this.applySettings();
  }

  private savedArt(): Art<F> {
    let saved: string | null = null;
    try {
      saved = this.store.getItem(`${this.def.id}.look`);
    } catch {}
    const art = this.show.arts.find((a) => a.look.id === saved) ?? this.show.arts[0];
    if (!art) throw new Error('A game needs at least one art');
    return art;
  }

  private async useArt(
    art: Art<F>,
    state: GameState<F>,
    progress: (part: number) => void = () => {},
  ): Promise<void> {
    await art.load(state, progress);
    this.art = art;
    this.picture.setLook(art.look);
    this.stage.dataset.look = art.look.id;
    this.lookButton.setAttribute('aria-label', `Look: ${art.look.name} (L)`);
    this.lookButton.textContent = art.look.name;
    if (this.started) await this.picture.show(art.paint(this.shown), 0);
  }

  private async nextArt(): Promise<void> {
    if (this.busy || this.show.arts.length < 2) return;
    const next = this.show.arts[(this.show.arts.indexOf(this.art) + 1) % this.show.arts.length] as Art<F>;
    this.setBusy(true);
    try {
      // The old look stays until the new one is here, so that a slow line never leaves the dark.
      await next.load(this.shown, (part) => {
        this.lookButton.textContent = `${next.look.name} ${Math.round(part * 100)} %`;
      });
      await this.picture.darken(1, 150);
      await this.useArt(next, this.shown);
      try {
        this.store.setItem(`${this.def.id}.look`, next.look.id);
      } catch {}
      await this.picture.darken(0, 250);
    } catch (error) {
      console.error(error);
      this.lookButton.textContent = `${next.look.name}: could not be loaded`;
    } finally {
      this.setBusy(false);
    }
  }

  // Pages

  private openTitle(): void {
    const { show } = this;
    const saved = this.save.read();
    const status = el('p', { class: 'loading', 'aria-live': 'polite' }, 'Loading');
    const begin = async (state: GameState<F> | undefined) => {
      // The click that starts the game also allows sound.
      await this.sound.unlock().catch(() => {});
      this.soundLoading ??= this.sound.load();
      await this.soundLoading;
      // Somebody who starts over may need other pictures than the saved game.
      await this.art.load(state ?? this.state, (part) => {
        status.textContent = `Loading ${Math.round(part * 100)} %`;
      });
      title.close();
      this.start(state);
    };
    const start = el('button', { type: 'button', class: 'main', disabled: true }, show.startLabel);
    const resume = el('button', { type: 'button', class: 'main', disabled: true }, show.continueLabel);
    start.addEventListener('click', () => {
      if (!saved || start.classList.contains('sure')) begin(undefined);
      else {
        start.classList.add('sure');
        start.textContent = 'Really? The saved game will be lost.';
      }
    });
    resume.addEventListener('click', () => begin(saved));
    const title = this.panels.show({
      label: show.title,
      className: 'title-screen',
      closable: false,
      body: el(
        'div',
        { class: 'sheet' },
        el('h1', {}, show.title),
        el('p', { class: 'tagline' }, show.tagline),
        el('div', { class: 'warnings' }, ...show.warnings.map((w) => el('p', {}, w))),
        settingsForm(this.settings, (c) => this.changeSettings(c)),
        el('div', { class: 'start' }, saved && resume, start, status),
      ),
    });
    this.useArt(this.art, saved ?? this.state, (part) => {
      status.textContent = `Loading ${Math.round(part * 100)} %`;
    }).then(
      () => {
        status.textContent = '';
        start.disabled = false;
        resume.disabled = false;
        (saved ? resume : start).focus({ preventScroll: true });
      },
      (error) => {
        console.error(error);
        status.textContent = 'The pictures could not be loaded. Please reload the page.';
      },
    );
  }

  private start(saved: GameState<F> | undefined): void {
    this.started = true;
    this.hud.hidden = false;
    this.art.ahead?.().catch((error) => console.warn('Not loaded ahead of time', error));
    if (saved) {
      this.state = saved;
      this.shown = saved;
      this.show.follow?.(saved);
      this.sound.setLoops(this.show.loops(saved));
      this.picture.show(this.art.paint(saved), 0);
      this.setBusy(false);
      this.refresh();
      return;
    }
    const first = newGame(this.def);
    this.shown = first.state;
    this.renderHud(first.state);
    this.show.follow?.(first.state);
    this.sound.setLoops(this.show.loops(first.state));
    this.picture.show(this.art.paint(first.state), 0);
    this.perform(first.state, first.effects);
  }

  private openSettings(): void {
    if (this.panels.open) return;
    const log = this.said.map((l) => el('p', {}, l.speaker ? `${l.speaker}: ${l.text}` : l.text));
    this.openPanel(
      'Settings',
      'settings-panel',
      el(
        'div',
        { class: 'sheet' },
        el('h2', {}, 'Settings'),
        settingsForm(this.settings, (c) => this.changeSettings(c)),
        log.length > 0 && el('details', {}, el('summary', {}, 'Read again what was said'), ...log.reverse()),
      ),
    );
  }

  private get journalTitle(): string {
    return this.show.journalTitle ?? 'Journal';
  }

  private openJournal(): void {
    if (this.panels.open || !this.show.journal) return;
    const book = el('div', { class: 'book' });
    const draw = () => {
      const page = this.show.journal?.(this.state);
      if (!page) return;
      const { action } = page;
      const canAct =
        action &&
        possibleActions(this.def, this.state).some((a) => a.type === 'do' && a.name === action.name);
      book.replaceChildren(
        el(
          'section',
          { class: 'page' },
          el('h2', {}, page.title),
          ...page.paragraphs.map((p) => el('p', {}, p)),
          canAct &&
            el(
              'button',
              {
                type: 'button',
                class: 'main',
                click: () => {
                  this.panels.close();
                  this.act({ type: 'do', name: action.name });
                },
              },
              action.label,
            ),
          page.footer && el('p', { class: 'help' }, page.footer),
        ),
        el(
          'aside',
          { class: 'margin', 'aria-label': this.show.hintsTitle },
          el('h3', {}, this.show.hintsTitle),
          el('p', { class: 'help' }, this.show.hintsIntro),
          ...(page.margin ?? []).map((line) => el('p', { class: 'note' }, line)),
          ...hintEntries(this.def, this.state).map((entry) => this.hint(entry, draw)),
        ),
      );
    };
    draw();
    this.openPanel(this.journalTitle, 'journal-panel', book);
  }

  private hint(entry: HintEntry, redraw: () => void): HTMLElement {
    const ask = () => {
      const result = perform(this.def, this.state, { type: 'hint', topic: entry.id });
      this.state = result.state;
      this.save.write(this.state);
      redraw();
    };
    return el(
      'div',
      { class: `hint${entry.solved ? ' solved' : ''}` },
      el('h4', {}, entry.title),
      ...entry.shown.map((line) => el('p', {}, line)),
      entry.more &&
        el(
          'button',
          { type: 'button', click: ask },
          entry.nextIsAnswer ? 'Tell me the answer' : entry.shown.length ? 'A little more' : 'Give me a hint',
        ),
    );
  }

  private openPanel(label: string, className: string, body: HTMLElement): void {
    this.captions.clear();
    this.inventory.hold(undefined);
    this.panels.show({
      label,
      className,
      body,
      onClose: () => this.setBusy(this.busy),
    });
  }
}

const pause = (ms: number): Promise<void> =>
  ms > 0 ? new Promise((done) => window.setTimeout(done, ms)) : Promise.resolve();
