import { type HintEntry, hintEntries } from './core/hints';
import {
  canCombine,
  heroesFor,
  hotspotsFor,
  newGame,
  perform,
  possibleActions,
  regionsFor,
  talkOptions,
  triedOptions,
  verbsFor,
} from './core/rules';
import { type SaveSlot, type SaveStore, saveSlot } from './core/save';
import { loadSettings, type Settings, storeSettings } from './core/settings';
import type {
  Action,
  Effect,
  Faces,
  Flags,
  GameDef,
  GameState,
  HotspotDef,
  Line,
  RegionDef,
  Text,
} from './core/types';
import { alongAll, type Floor, nearest, onFloor, type Spot, within } from './core/walk';
import type { Camera, Shot } from './view/camera';
import { Captions, SAME_CLICK } from './view/captions';
import { Clocks } from './view/clocks';
import { ContainerBox } from './view/container-box';
import { Cursor } from './view/cursor';
import { Curtain, type Passing } from './view/curtain';
import { el, spoken } from './view/dom';
import { type Cast, type DrawnPuppet, type Figures, type Glide, speakingTime } from './view/figures';
import { HeroesBar } from './view/heroes-bar';
import { boundsOf, HotspotLayer, type PointedAt } from './view/hotspots';
import { type CarriedItem, carriedItems, type Icon, InventoryBar } from './view/inventory-bar';
import { Overhead } from './view/overhead';
import { Panels } from './view/panel';
import { createPictureGame, type Look, type Picture, type PictureScene } from './view/picture';
import { settingsForm } from './view/settings-form';
import { SoundDesk, type SoundFile } from './view/sound-desk';
import { fitStage } from './view/stage-size';
import { VerbBar } from './view/verb-bar';
import { type MenuChoice, VerbMenu } from './view/verb-menu';
import { fill, WORDS, type Words } from './view/words';

/** What a cue can use to put on its show. */
export interface Stage<F extends Flags> {
  picture: PictureScene;
  /** Everybody who can move. */
  figures: Figures;
  /** Looks somewhere, comes nearer, shakes. After the show it goes back to the hero by itself. */
  camera: Camera;
  /** Starts a move of a figure and waits until it is over, unless the player has clicked to skip. */
  move: (figure: string, name: string) => Promise<void>;
  /** Somebody walks somewhere. A click takes them there at once. */
  walk: (figure: string, to: Spot, faces?: Faces) => Promise<void>;
  /** Somebody moves without minding the floor: climbs, jumps, falls or leaves. A click takes them there at once. */
  glide: (figure: string, to: Spot, how: Glide) => Promise<void>;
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
  /**
   * How the figures of the cast look here. Asked for every time that pictures have been loaded, so it has to give the
   * same object again if nothing has changed.
   */
  puppets?: () => Record<string, DrawnPuppet>;
}

/** Something the player tries to do. */
export interface Goal {
  text: string;
  done: boolean;
  /** Smaller things on the way. */
  steps?: { text: string; done: boolean }[];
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
  tagline?: string;
  warnings?: string[];
  startLabel?: string;
  continueLabel?: string;
  /** The first one is used unless the player has chosen another. */
  arts: Art<F>[];
  /** Pictures of what can be carried. One that depends on the state shows what has happened to the thing. */
  icons?: Record<string, Icon<F>>;
  sounds?: Record<string, SoundFile>;
  /** Background sounds and their levels. */
  loops?: (state: Readonly<GameState<F>>) => Record<string, number>;
  cues?: Record<string, Cue<F>>;
  /** Called whenever a state is about to be shown. */
  follow?: (state: Readonly<GameState<F>>) => void;
  /** How many milliseconds a new place takes to come out of the dark. Normally only a moment. */
  arrival?: (from: Readonly<GameState<F>>, to: Readonly<GameState<F>>) => number | undefined;
  /** How one place gives way to another. Through a short darkness without this. `arrival` gives the time. */
  passing?: (from: Readonly<GameState<F>>, to: Readonly<GameState<F>>) => Passing | undefined;
  /** From where and how near a place is seen. What is left out follows the hero in a wide place. */
  camera?: (state: Readonly<GameState<F>>) => Shot | undefined;
  journal?: (state: Readonly<GameState<F>>) => JournalPage;
  /** What this game calls its journal. Used on the button and as the name of the panel. */
  journalTitle?: string;
  hintsTitle?: string;
  hintsIntro?: string;
  /**
   * What the player is trying to do, in the order it came up. The first one that is not done stands in the corner of
   * the picture, and the whole list is in the journal.
   */
  goals?: (state: Readonly<GameState<F>>) => Goal[];
  goalsTitle?: string;
  /**
   * The figure that the player moves. It also says the lines that have no speaker. In a game with several `heroes` it is
   * the figure with the name of the one who the player is.
   */
  hero?: Text<F>;
  /** Pictures of the heroes, for the buttons with which the player becomes another one. */
  portraits?: Record<string, Icon<F>>;
  /**
   * Who is where. Somebody who has walked stays there until this gives them another place than before. `from` is the
   * view from which the player came into this one.
   */
  cast?: (state: Readonly<GameState<F>>, from?: string) => Cast[];
  /** Where the hero can walk now, and how large figures are. Without one they stay where they are. */
  floor?: (state: Readonly<GameState<F>>) => Floor | undefined;
  /** The settings that this game has use for. Without a list, those that follow from what is in it. */
  settings?: (keyof Settings)[];
  /**
   * How `verbs` of the game are offered.
   * - `button`, the usual one: the left button does the sensible thing, and the right one looks. If more can be done, it
   *   opens a small menu.
   * - `menu`: the left button opens the menu as well, with the sensible thing first. A double click takes it at once.
   * - `bar`: all of them are in sight. One is taken first, and then a thing. Every verb needs a reply for everything.
   */
  verbs?: 'button' | 'menu' | 'bar';
  /** How many carried things are in sight at a time. The rest is behind arrows. */
  pocket?: number;
  /** The words of the engine that this game says in its own way, or all of them in another language. */
  words?: Partial<Words>;
}

/** Things in sight in the bar, unless the game says otherwise. */
const POCKET = 8;
type Point = { x: number; y: number };

/** A cue with this name opens the journal. */
export const OPEN_JOURNAL = 'journal';
/** How long a cue plays before a click can skip it. The player may still be clicking through the text before it. */
const CUE_BEGINS = 700;
/** Milliseconds in which a line that matters can not be clicked away, so that nobody loses it before seeing it. */
const SEEN = 900;
/** How long the camera takes back to the hero when something has been shown. */
const CAMERA = 420;
/** How long another place takes to come, when it does not come out of the dark. */
const PASSES = 480;
/** How many times the name also tells that the right button does something. */
const RIGHT = 4;
/** How many times the cursor also says in words that a click moves the text on. */
const TOLD = 5;
/** An action with this name is offered as a button that leaves a close-up. */
export const BACK = 'back';

export interface Running<F extends Flags> {
  readonly state: GameState<F>;
  readonly busy: boolean;
  /** The hero is on the way somewhere. */
  readonly walking: boolean;
  /** The hero is there at once. */
  hurry: () => void;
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

interface Way {
  hotspot?: string;
  verb?: string;
  /** Goes on there after something on the way. */
  again?: () => void;
}

class Player<F extends Flags> implements Running<F> {
  state: GameState<F>;
  private working = false;
  /** Where the hero is going: a hotspot, or a place on the floor. */
  private way?: Way;
  /** The view from which the player came into this one. */
  private from?: string;
  private puppets?: Record<string, DrawnPuppet>;
  private readonly save: SaveSlot<F>;
  private readonly sound: SoundDesk;
  private readonly stage = el('div', { class: 'stage' });
  private readonly hud = el('div', { class: 'hud', hidden: true });
  private readonly shield = el('div', { class: 'shield', hidden: true });
  private readonly captions = new Captions();
  private readonly cursor: Cursor;
  private readonly words: Words;
  private readonly panels: Panels;
  private readonly hotspots: HotspotLayer;
  private readonly inventory: InventoryBar;
  private readonly menu = new VerbMenu();
  private readonly box: ContainerBox;
  /** The player uses the keyboard now, and not the mouse. */
  private byKeyboard = false;
  private readonly verbBar?: VerbBar;
  private readonly heroes: HeroesBar;
  private readonly curtain: Curtain;
  private readonly overhead: Overhead;
  private readonly clocks: Clocks<F>;
  /** Those who stand still because of the player. */
  private readonly attended: { pointed?: string; sought?: string } = {};
  /** Parts of the ground on which the hero stands. */
  private readonly inside = new Set<string>();
  /** Where the hero was in the last frame. */
  private trod?: Spot;
  /** Where the heroes were when the player became somebody else. */
  private readonly left = new Map<string, Spot & { view: string; faces: Faces }>();
  /** Ends what the hero does with the hands before the thing happens. */
  private reached?: () => void;
  private rightTold = 0;
  private readonly backButton: HTMLButtonElement;
  private readonly lookButton: HTMLButtonElement;
  /** Only text: the whole list is behind the button of the journal. */
  private readonly goalLine = el('div', { class: 'goal', 'aria-live': 'polite', hidden: true });
  private art: Art<F>;
  private soundLoading?: Promise<void>;
  private shown: GameState<F>;
  private skip?: () => void;
  private skipped = false;
  /** When the player last moved something on, and the moment before which clicks do nothing. */
  private moved = 0;
  private deaf = 0;
  /** When the last show ended and answers could be given. */
  private ended = 0;
  /** The last click or key of the player during a show, also one that did nothing. A key has no place. */
  private pressed: { time: number; at?: Point } = { time: 0 };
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
    this.sound = new SoundDesk(show.sounds ?? {}, settings);
    this.art = this.savedArt();
    this.state = newGame(def).state;
    this.shown = this.state;

    const words = { ...WORDS, ...show.words };
    this.words = words;
    this.cursor = new Cursor(this.stage);
    this.panels = new Panels(() => [this.hotspots.root as unknown as HTMLElement, this.hud], words.close);
    this.hotspots = new HotspotLayer({
      choose: (id, at) => this.choose(id, at),
      other: (id, at) => this.askWhat(id, at),
      miss: (x, y) => this.stroll(x, y),
      drive: (x, y) => this.drive(x, y),
      figure: (id) => this.picture.figures.placeOf(id),
      point: (spot) => this.pointAt(spot),
    });
    const point = (label?: string) => this.cursor.set(label ? 'act' : 'idle', label);
    this.inventory = new InventoryBar(
      {
        hold: (item) => {
          if (item) this.verbBar?.take(undefined);
          this.cursor.hold(item?.icon);
          this.cursor.set('idle');
        },
        look: (id) => this.act({ type: 'look', item: id }),
        other: (id, at) => this.handle(id, at),
        fits: (item, on) => canCombine(def, this.state, item, on),
        combine: (item, on) => this.act({ type: 'combine', item, on }),
        letGo: (on) => {
          const id = on?.closest('.hotspot')?.getAttribute('data-id');
          const { held } = this.inventory;
          if (id) this.approach(id);
          else if (held && on?.closest('.container-box')) {
            this.inventory.hold(undefined);
            this.act({ type: 'put', item: held.id });
          }
        },
        point: (label) => {
          const verb = label && this.verbOf(this.verbBar?.taken);
          const box = label && this.boxLabel();
          if (box && !this.inventory.held) point(fill(words.putIn, { item: label, on: box }));
          else point(verb ? fill(words.verbOn, { verb, on: label }) : label);
        },
        instead: (item) => {
          const verb = this.verbBar?.taken;
          if (this.state.box !== null)
            return () => {
              this.inventory.hold(undefined);
              this.act({ type: 'put', item });
            };
          if (!verb) return undefined;
          return () => {
            this.verbBar?.take(undefined);
            this.act(verb === 'look' ? { type: 'look', item } : { type: 'handle', verb, item });
          };
        },
      },
      words,
      show.pocket ?? POCKET,
    );
    this.box = new ContainerBox(
      {
        take: (item) => this.act({ type: 'take', item }),
        look: (item) => this.act({ type: 'look', item }),
        shut: () => this.act({ type: 'shut' }),
        drag: (item) => this.cursor.hold(item?.icon),
        point,
      },
      words,
    );
    if (show.verbs === 'bar') {
      const mute = Object.entries(def.verbs ?? {}).filter(([, { other }]) => !other);
      // A bar offers every verb for everything, and the player always gets an answer.
      if (mute.length > 0)
        throw new Error(`Verbs in a bar need \`other\`: ${mute.map(([v]) => v).join(', ')}`);
      this.verbBar = new VerbBar(words.whatToDo, {
        point,
        take: (verb) => {
          if (verb && this.inventory.held) this.inventory.hold(undefined);
        },
      });
    }
    this.heroes = new HeroesBar({ become: (hero) => this.become(hero), point }, (name) =>
      fill(words.become, { name }),
    );
    this.curtain = new Curtain(picture, canvas);
    this.clocks = new Clocks(def);
    this.overhead = new Overhead((id) => {
      const at = picture.figures.placeOf(id);
      return at && this.toPixels({ x: at.x, y: at.y - at.tall * 1.04 });
    });
    picture.figures.mutter = (id, text) => this.overhead.say(id, text, speakingTime(text) + 1600);
    this.backButton = this.hudButton(words.back, 'back', () => this.act({ type: 'do', name: BACK }));
    this.lookButton = this.hudButton('', 'look', () => this.nextArt());
    this.hud.append(
      ...(this.verbBar ? [this.verbBar.root] : []),
      this.box.root,
      this.inventory.root,
      el(
        'div',
        { class: 'buttons' },
        this.backButton,
        this.hudButton(words.reveal, 'reveal', () => this.reveal()),
        ...(this.hasJournal
          ? [
              this.hudButton(fill(words.journalAndHints, { journal: this.journalTitle }), 'journal', () =>
                this.openJournal(),
              ),
            ]
          : []),
        this.hudButton(words.settingsButton, 'settings', () => this.openSettings()),
      ),
      this.lookButton,
      ...(def.heroes ? [this.heroes.root] : []),
      ...(show.goals ? [this.goalLine] : []),
    );
    this.stage.append(
      canvas,
      this.curtain.root,
      this.overhead.root,
      this.hotspots.root as unknown as HTMLElement,
      this.hud,
      this.shield,
      this.captions.root,
      this.menu.root,
      this.panels.root,
    );
    parent.replaceChildren(this.stage, this.cursor.root);
    this.shield.addEventListener('click', ({ clientX, clientY }) => this.moveOn({ x: clientX, y: clientY }));
    // The right button belongs to the game. Where there is nothing else for it, it empties the hand.
    this.stage.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      this.emptyHand();
    });
    for (const type of ['keydown', 'pointerdown'])
      window.addEventListener(type, () => (this.byKeyboard = type === 'keydown'), { capture: true });
    window.addEventListener('keydown', (event) => this.key(event));
    window.addEventListener('resize', () => this.fit());
    window.addEventListener('pointermove', (event) => this.look(event));
    this.fit();
    this.applySettings();
    this.lookButton.hidden = show.arts.length < 2;
    picture.camera.target = () => {
      const at = this.hero === undefined ? undefined : picture.figures.placeOf(this.hero);
      return at && { x: at.x, y: at.y - at.tall * 0.6 };
    };
    picture.onFrame = (ms) => this.live(ms);
    this.openTitle();
  }

  // Playing

  /** Something is going on, and the player cannot do anything new before it is over. */
  get busy(): boolean {
    return this.working || this.walking;
  }

  get walking(): boolean {
    return this.way !== undefined;
  }

  hurry(): void {
    const { hero, way } = this;
    if (!way || hero === undefined) return;
    if (this.reached) {
      this.reached();
      return;
    }
    // Nobody jumps over a place where something happens.
    const { figures } = this.picture;
    const met = this.firstOn(figures.ahead(hero));
    if (!met) figures.hurry(hero);
    else {
      figures.place(hero, met.spot);
      this.tread(met.region, way);
    }
  }

  /** The figure of the player. */
  private get hero(): string | undefined {
    const { hero } = this.show;
    return (typeof hero === 'function' ? hero(this.shown) : hero) ?? this.shown.hero ?? undefined;
  }

  /** Nothing is being shown or chosen, and no page is open. The world lives its own life. */
  private get free(): boolean {
    const { state } = this;
    return this.started && !this.working && !this.panels.open && !state.talk && state.box === null;
  }

  /** What goes on in every frame. */
  private live(ms: number): void {
    const { picture, hotspots, free } = this;
    const { figures, camera } = picture;
    figures.free = free;
    hotspots.look(camera.box);
    if (!figures.empty) hotspots.follow();
    this.overhead.step(this.panels.open ? 0 : ms);
    if (!free) return;
    this.feelGround();
    if (this.walking || this.working || this.menu.open || this.captions.reading) return;
    const clock = this.clocks.step(this.state, ms);
    if (clock !== undefined) this.act({ type: 'tick', clock });
  }

  /** Finds out where the hero has stepped. Only what the player has walked to counts. */
  private feelGround(): void {
    const { way, hero } = this;
    const regions = regionsFor(this.def, this.state);
    if (regions.length === 0 && this.inside.size === 0) return;
    const { figures } = this.picture;
    const now = hero === undefined ? undefined : figures.placeOf(hero);
    const before = this.trod;
    this.trod = now && { x: now.x, y: now.y };
    // On a slow computer the hero comes far between two frames, but not over anything narrow without stepping on it.
    const met = way && before && now ? this.firstOn(alongAll(before, [now])) : undefined;
    if (way && met && hero !== undefined) {
      figures.place(hero, met.spot);
      this.trod = met.spot;
      this.tread(met.region, way);
      return;
    }
    for (const region of regions) {
      const on = now !== undefined && within(region.area, now);
      if (on === this.inside.has(region.id)) continue;
      if (way) {
        this.tread(region, way, !on);
        return;
      }
      if (on) this.inside.add(region.id);
      else this.inside.delete(region.id);
    }
    for (const id of this.inside) if (!regions.some((region) => region.id === id)) this.inside.delete(id);
  }

  /** The first place on a way where something happens. */
  private firstOn(spots: Spot[]): { spot: Spot; region: RegionDef<F> } | undefined {
    const regions = regionsFor(this.def, this.state).filter(({ id, on }) => on && !this.inside.has(id));
    if (regions.length === 0) return undefined;
    for (const spot of spots) {
      const region = regions.find(({ area }) => within(area, spot));
      if (region) return { spot, region };
    }
    return undefined;
  }

  /** Steps on a part of the ground or off it. */
  private async tread(region: RegionDef<F>, way: Way, off = false): Promise<void> {
    if (off) this.inside.delete(region.id);
    else this.inside.add(region.id);
    if (off ? !region.off : !region.on) return;
    const { view } = this.state;
    await this.act({ type: 'step', region: region.id, ...(off ? { off } : {}) });
    // Whoever comes away from the ground here is there no more.
    if (region.passes && this.state.view === view && this.free) way.again?.();
  }

  private async become(hero: string): Promise<void> {
    if (this.working || !this.started) return;
    const { hero: figure } = this;
    const at = figure === undefined ? undefined : this.picture.figures.placeOf(figure);
    if (figure !== undefined && at)
      this.left.set(figure, { x: at.x, y: at.y, faces: at.faces, view: this.state.view });
    await this.act({ type: 'become', hero });
  }

  async act(action: Action): Promise<void> {
    if (this.working || !this.started) return;
    this.stopWalking();
    this.quiet();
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
      const { camera } = this.picture;
      if (camera.held) await camera.release(CAMERA);
      // The second half of a double click must not reach the picture and wipe out the last line.
      await pause(Math.max(this.moved + SAME_CLICK, this.stays) - performance.now());
    } finally {
      this.shown = state;
      this.ended = performance.now();
      this.setBusy(false);
      this.refresh();
    }
  }

  private async showState(state: GameState<F>): Promise<void> {
    const before = this.shown;
    this.shown = state;
    this.renderHud(state);
    this.sound.setLoops(this.show.loops?.(state) ?? {});
    const next = this.art.paint(state);
    if (before.view === state.view && before.variant === state.variant) {
      this.show.follow?.(state);
      await Promise.all([this.picture.show(next, 220), this.arrange(state, 220, false)]);
      return;
    }
    // Somebody else has been there all the time, and has not come from anywhere.
    if (before.hero !== state.hero) this.from = undefined;
    else if (before.view !== state.view) this.from = before.view;
    this.inside.clear();
    this.trod = undefined;
    this.overhead.clear();
    const passing = this.show.passing?.(before, state) ?? 'dark';
    const ms = this.show.arrival?.(before, state) ?? (passing === 'dark' ? 220 : PASSES);
    // What lets the old place be seen while the new one comes has to have the new one first.
    if (passing !== 'dark') await this.fetch(state);
    this.skip = () => this.curtain.hurry();
    await this.curtain.pass(passing, ms, async () => {
      if (passing === 'dark') await this.fetch(state);
      this.show.follow?.(state);
      await this.picture.show(next, 0);
      await this.arrange(state, 0, before.view !== state.view);
    });
    this.skip = undefined;
  }

  /** Gives the figures the drawings that have been loaded by now. */
  private dress(art: Art<F>): void {
    const puppets = art.puppets?.();
    if (!puppets || puppets === this.puppets) return;
    this.puppets = puppets;
    this.picture.figures.setPuppets(puppets);
  }

  /** Waits in the dark until the pictures of a new place are here. Normally they were loaded long ago. */
  private async fetch(state: GameState<F>): Promise<void> {
    const { words } = this;
    let part = 0;
    let waiting = false;
    const tell = () => {
      if (waiting)
        this.cursor.wait(
          part > 0 ? fill(words.loadingPart, { part: Math.round(part * 100) }) : words.loading,
        );
    };
    const slow = window.setTimeout(() => {
      waiting = true;
      tell();
    }, 400);
    for (let tries = 1; ; tries++) {
      try {
        await this.art.load(state, (now) => {
          part = now;
          tell();
        });
        break;
      } catch (error) {
        console.warn('The pictures could not be loaded', error);
        waiting = false;
        this.cursor.wait(words.slowLoading);
        await pause(Math.min(tries * 2000, 10_000));
      }
    }
    window.clearTimeout(slow);
    this.cursor.wait(undefined);
    this.dress(this.art);
  }

  /** Puts everybody in the places that a state gives them. */
  private async arrange(state: GameState<F>, ms: number, cut: boolean): Promise<void> {
    const { figures, camera } = this.picture;
    camera.wish = this.show.camera?.(state);
    if (this.show.cast) {
      figures.floor = this.show.floor?.(state);
      const all = figures.cast(this.show.cast(state, this.from), ms, cut);
      const { hero } = this;
      const left = hero === undefined ? undefined : this.left.get(hero);
      if (hero !== undefined && left) {
        this.left.delete(hero);
        if (cut && left.view === state.view) figures.place(hero, left, left.faces);
      }
      if (!cut) await all;
    }
    if (cut) camera.cut();
    this.hotspots.look(camera.box);
    this.hotspots.follow();
  }

  /** Moves the mouth of whoever says a line, and gives everybody the faces that go with it. */
  private express(line: Line): string | undefined {
    const { figures } = this.picture;
    if (!this.show.cast || line.apart) return undefined;
    const speaker = line.speaker === undefined ? this.hero : figures.speaker(line.speaker);
    for (const [id, mood] of Object.entries(line.others ?? {})) figures.mood(id, mood);
    if (speaker === undefined) return undefined;
    if (line.mood !== undefined) figures.mood(speaker, line.mood);
    if (line.move !== undefined) figures.play(speaker, line.move);
    figures.speak(speaker, speakingTime(line.text));
    return speaker;
  }

  /** Makes room for the next thing: no text, and ordinary faces. */
  private quiet(): void {
    this.captions.clear();
    this.picture.figures.calmDown();
  }

  private async sayLine(line: Line, last: boolean): Promise<void> {
    this.said.push(line);
    if (this.said.length > 60) this.said.shift();
    const speaker = this.express(line);
    if (last) {
      this.captions.leave(line);
      if (line.apart) this.stays = performance.now() + SEEN;
      return;
    }
    this.deaf = performance.now() + SAME_CLICK;
    // On a slow computer the line is seen a good while later than it was written.
    requestAnimationFrame(() => {
      this.deaf = performance.now() + SAME_CLICK;
    });
    this.cursor.wait(this.told++ < TOLD ? this.words.goOn : '');
    await this.captions.say(line);
    this.cursor.wait(undefined);
    if (speaker !== undefined) this.picture.figures.speak(speaker, 0);
  }

  private async playCue(name: string): Promise<void> {
    if (name === OPEN_JOURNAL) {
      this.openJournal();
      return;
    }
    const cue = this.show.cues?.[name];
    if (!cue) {
      console.warn(`No such cue: ${name}`);
      return;
    }
    this.skipped = false;
    this.deaf = performance.now() + CUE_BEGINS;
    this.captions.clear();
    const player = this;
    const { figures } = this.picture;
    const arrive = async (figure: string, there: Promise<boolean>) => {
      if (this.skipped) figures.hurry(figure);
      else this.skip = () => figures.hurry(figure);
      await there;
      this.skip = undefined;
    };
    await cue({
      picture: this.picture,
      figures,
      camera: this.picture.camera,
      move: (figure, move) => this.wait(figures.play(figure, move)),
      walk: (figure, to, faces) => arrive(figure, figures.walk(figure, to, faces)),
      glide: (figure, to, how) => arrive(figure, figures.glide(figure, to, how)),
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
  private moveOn(at?: Point): void {
    const time = performance.now();
    this.pressed = { time, at };
    if (time < this.deaf) return;
    this.moved = time;
    this.deaf = time + SAME_CLICK;
    if (this.captions.advance()) return;
    this.skipped = true;
    this.skip?.();
  }

  /** Puts back what is in the hand, or the verb that has been taken. */
  private emptyHand(): void {
    this.verbBar?.take(undefined);
    if (this.inventory.held) this.inventory.hold(undefined);
  }

  /** What a verb is called now. */
  private verbOf(verb: string | undefined): string | undefined {
    if (verb === undefined) return undefined;
    const label = this.def.verbs?.[verb]?.label;
    if (label === undefined) return this.words.look;
    return typeof label === 'function' ? label(this.state) : label;
  }

  /** What the open container is called. */
  private boxLabel(): string | undefined {
    const label = this.shown.box === null ? undefined : this.def.containers?.[this.shown.box]?.label;
    return typeof label === 'function' ? label(this.shown) : label;
  }

  private hotspot(id: string): HotspotDef<F> | undefined {
    return hotspotsFor(this.def, this.state).find((h) => h.id === id);
  }

  /** The words beside the cursor: what a click would do. */
  /** Somebody who goes about stands still while the hero comes to them, or the player is about to click them. */
  private attend(why: 'pointed' | 'sought', on?: string): void {
    const before = this.attended[why];
    this.attended[why] = on;
    const { figures } = this.picture;
    for (const id of new Set([before, on]))
      if (id !== undefined && id !== this.hero) figures.wait(id, Object.values(this.attended).includes(id));
  }

  private pointAt(spot: PointedAt | undefined): void {
    this.attend('pointed', spot && this.hotspot(spot.id)?.on);
    this.picture.camera.glance(spot?.keyboard ? spot : undefined);
    if (!spot) {
      this.cursor.set('idle');
      return;
    }
    const { held } = this.inventory;
    const verb = this.verbOf(this.verbBar?.taken);
    const hotspot = this.hotspot(spot.id);
    const words = hotspot?.person ? this.words.giveTo : this.words.useOn;
    // Players forget the right button, so the name tells about it the first times.
    const other = !held && !verb && !spot.keyboard && hotspot && this.rightDoes(hotspot);
    const on = other ? fill(this.words.alsoRight, { on: spot.label, verb: other }) : spot.label;
    this.cursor.set(
      held || verb ? 'act' : spot.kind,
      held ? fill(words, { item: held.name, on }) : verb ? fill(this.words.verbOn, { verb, on }) : on,
      spot.keyboard ? this.toPixels(spot) : undefined,
      spot.way,
    );
  }

  /** What the right button does here, if the player has not been told often enough. */
  private rightDoes(hotspot: HotspotDef<F>): string | undefined {
    if ((this.show.verbs ?? 'button') !== 'button' || this.rightTold >= RIGHT) return undefined;
    const [first] = verbsFor(this.def, this.state, hotspot);
    if (!first) return undefined;
    this.rightTold++;
    return this.verbOf(first.verb);
  }

  /**
   * Somebody who hurries the text on with many clicks has not meant the one that comes just after the end of it. A
   * click in another place is meant.
   */
  private hurried(at: Point): boolean {
    const { time, at: before } = this.pressed;
    if (performance.now() > this.ended + SAME_CLICK || time < this.ended - 2 * SAME_CLICK) return false;
    if (!before || this.byKeyboard) return !before && this.byKeyboard;
    return Math.hypot(at.x - before.x, at.y - before.y) < 40;
  }

  /** The left button. Does what is in the hand, what has been taken from the bar, or the sensible thing. */
  private choose(id: string, at: Point): void {
    if (this.working || !this.started || this.hurried(at)) return;
    const hotspot = this.hotspot(id);
    const verb = this.verbBar?.taken;
    this.verbBar?.take(undefined);
    const ask = this.show.verbs === 'menu' && !this.inventory.held && this.way?.hotspot !== id;
    if (!hotspot || !ask || hotspot.kind === 'go') this.approach(id, verb);
    else this.ask(hotspot, at, true);
  }

  /** The right button on a place. */
  private askWhat(id: string, at: Point): void {
    if (this.working || !this.started) return;
    this.rightTold = RIGHT;
    const hotspot = this.hotspot(id);
    if (this.inventory.held || this.verbBar?.taken) this.emptyHand();
    else if (hotspot) this.ask(hotspot, at, false);
  }

  /** Offers what can be done to a place. If there is only one thing, it is done at once. */
  private ask(hotspot: HotspotDef<F>, at: Point, sensible: boolean): void {
    const { does } = hotspot;
    const word = (typeof does === 'function' ? does(this.state) : does) ?? this.words.sensible;
    this.offer(hotspot.label, at, [
      ...(sensible ? [{ label: word, pick: () => this.approach(hotspot.id) }] : []),
      ...verbsFor(this.def, this.state, hotspot).map(({ verb }) => ({
        label: this.verbOf(verb) ?? verb,
        pick: () => this.approach(hotspot.id, verb),
      })),
    ]);
  }

  /** The right button on a carried thing. A look is always possible. */
  private handle(item: string, at: Point): void {
    if (this.working || !this.started) return;
    const def = this.def.items[item];
    if (!def) return;
    const others = verbsFor(this.def, this.state, def).filter(({ verb }) => verb !== 'look');
    this.offer(def.name, at, [
      { label: this.verbOf('look') ?? this.words.look, pick: () => this.act({ type: 'look', item }) },
      ...others.map(({ verb, label }) => ({ label, pick: () => this.act({ type: 'handle', verb, item }) })),
    ]);
  }

  private offer(name: Text<F>, at: Point, choices: MenuChoice[]): void {
    if (choices.length < 2) {
      choices[0]?.pick();
      return;
    }
    this.stopWalking();
    this.quiet();
    this.cursor.set('idle');
    const { left, top } = this.stage.getBoundingClientRect();
    const label = typeof name === 'function' ? name(this.state) : name;
    this.menu.show(label, choices, { x: at.x - left, y: at.y - top });
  }

  /** The hero goes to a hotspot and does something there. A second click takes them there at once. */
  private async approach(id: string, verb?: string, kept?: CarriedItem): Promise<void> {
    if (this.working || !this.started) return;
    const hotspot = this.hotspot(id);
    if (!hotspot) return;
    if (this.way?.hotspot === id && this.way.verb === verb && verb !== 'look') {
      this.hurry();
      return;
    }
    const held = kept ?? this.inventory.held;
    this.inventory.hold(undefined);
    if (verb === 'look') {
      // One sees from afar.
      this.stopWalking();
      this.faceTo(hotspot);
      await this.act({ type: 'verb', verb, hotspot: id });
      return;
    }
    const { on } = hotspot;
    // Somebody who does things by themselves waits for the hero.
    this.attend('sought', on);
    const way: Way = { hotspot: id, verb, again: () => this.approach(id, verb, held) };
    const arrived = (await this.walkTo(hotspot, way)) && (await this.reach(hotspot, way));
    if (this.attended.sought === on) this.attend('sought');
    // Something may have happened on the way.
    if (!arrived || this.working || !this.hotspot(id)) return;
    if (held && !this.state.items.includes(held.id)) return;
    if (held) await this.act({ type: 'use', item: held.id, hotspot: id });
    else await this.act(verb ? { type: 'verb', verb, hotspot: id } : { type: 'click', hotspot: id });
  }

  /** True when the hero is where something is done, or when there is nobody who walks. */
  private async walkTo(hotspot: HotspotDef<F>, way: Way): Promise<boolean> {
    const { hero } = this;
    const { figures } = this.picture;
    const { stand, on } = hotspot;
    if (hero === undefined || !figures.has(hero) || on === hero) return true;
    const arrived = !stand || !figures.floor || (await this.go(stand, way));
    if (arrived) this.faceTo(hotspot);
    return arrived;
  }

  /** The hero stretches out a hand, or whatever the thing needs. False if something else came between. */
  private async reach({ stand }: HotspotDef<F>, way: Way): Promise<boolean> {
    const { hero } = this;
    const { figures } = this.picture;
    if (!stand?.move || hero === undefined || !figures.has(hero)) return true;
    figures.play(hero, stand.move);
    this.way = way;
    await new Promise<void>((done) => {
      const timer = window.setTimeout(done, figures.touch(hero, stand.move as string));
      this.reached = () => {
        window.clearTimeout(timer);
        done();
      };
    });
    this.reached = undefined;
    const still = this.way === way;
    if (still) this.way = undefined;
    return still;
  }

  private faceTo({ stand, on, area }: HotspotDef<F>): void {
    const { hero } = this;
    const { figures } = this.picture;
    if (hero === undefined || !figures.has(hero) || on === hero) return;
    const place = on === undefined ? undefined : figures.placeOf(on);
    const box = boundsOf(area);
    if (stand?.face) figures.place(hero, {}, stand.face);
    else figures.face(hero, place ? place.x : box.x + box.w / 2);
  }

  /** A click on nothing. The hero walks there, if it is a place where feet can be. */
  private async stroll(x: number, y: number): Promise<void> {
    if (this.working || !this.started) return;
    if (this.state.box !== null) {
      await this.act({ type: 'shut' });
      return;
    }
    const { floor } = this.picture.figures;
    const onIt = floor !== undefined && this.hero !== undefined && onFloor(floor, { x, y });
    if (this.way && (this.way.hotspot !== undefined || !onIt)) this.hurry();
    else if (onIt && !this.state.talk) await this.go({ x, y }, this.wayTo({ x, y }));
    else {
      const at = this.toPixels({ x, y });
      const { left, top } = this.stage.getBoundingClientRect();
      this.cursor.ring(left + at.x, top + at.y);
    }
  }

  private wayTo(to: Spot): Way {
    return { again: () => this.go(to, this.wayTo(to)) };
  }

  /** The button is held down on the ground: the hero goes after the pointer. */
  private drive(x: number, y: number): void {
    const { floor } = this.picture.figures;
    if (!this.free || !floor || this.hero === undefined) return;
    const to = nearest(floor, { x, y });
    const at = this.picture.figures.placeOf(this.hero);
    // The further away the pointer is, the more hurry there is.
    const hurry = Math.min(Math.max((at ? Math.hypot(at.x - x, at.y - y) : 0) / 350, 1), 2);
    this.go(to, this.wayTo(to), this.picture.figures.paceOf(this.hero) * hurry);
  }

  private async go(to: Spot, way: Way, pace?: number): Promise<boolean> {
    const { hero } = this;
    if (hero === undefined) return true;
    const { figures } = this.picture;
    // Walking on somewhere else is one walk, so the old one is not stopped first.
    this.reached?.();
    this.picture.camera.glance();
    this.quiet();
    this.way = way;
    const met = this.picture.calm ? this.firstOn(figures.plan(hero, to)) : undefined;
    const arrived = await figures.walk(hero, met?.spot ?? to, undefined, pace);
    if (met && this.way === way) {
      this.tread(met.region, way);
      return false;
    }
    // Somebody who has been sent somewhere else on the way has a new goal by now.
    if (this.way === way) this.way = undefined;
    this.hotspots.follow();
    return arrived;
  }

  private stopWalking(): void {
    if (!this.way || this.hero === undefined) return;
    this.way = undefined;
    this.reached?.();
    this.picture.figures.stop(this.hero);
  }

  // Screen

  private setBusy(busy: boolean): void {
    if (busy && !this.working) this.inventory.keepPlace();
    this.working = busy;
    this.shield.hidden = !busy;
    this.hotspots.setActive(!busy && !this.panels.open);
    this.hud.toggleAttribute('inert', busy || this.panels.open);
    if (busy) this.cursor.set('idle');
  }

  private refresh(): void {
    const { state } = this;
    this.renderHud(state);
    this.hotspots.render(state.talk || state.box !== null ? [] : hotspotsFor(this.def, state), state);
    this.inventory.backToPlace();
    this.captions.choose(
      talkOptions(this.def, state).map((o) => o.text),
      (option) => {
        // Somebody who hurries the text on with many clicks must not give an answer that they have not seen.
        if (performance.now() < this.ended + SAME_CLICK) return;
        this.captions.choose([], () => {});
        this.act({ type: 'choose', option });
      },
      triedOptions(this.def, state),
    );
  }

  private renderHud(state: GameState<F>): void {
    const carried = carriedItems(this.def, state, this.show.icons ?? {});
    this.inventory.render(carried);
    const inside = state.box === null ? {} : (state.boxes[state.box] ?? {});
    this.box.render(
      this.boxLabel(),
      carriedItems(
        this.def,
        { ...state, items: Object.keys(inside), amounts: inside },
        this.show.icons ?? {},
      ),
      this.byKeyboard,
    );
    this.verbBar?.render(
      Object.keys(this.def.verbs ?? {}).map((verb) => ({ verb, label: this.verbOf(verb) ?? verb })),
    );
    // Text stands above the carried things as soon as they reach it, and above the verbs.
    this.captions.root.classList.toggle('lifted', carried.length > 3);
    this.captions.root.classList.toggle('over-verbs', this.verbBar !== undefined);
    this.backButton.hidden = !possibleActions(this.def, state).some(
      (a) => a.type === 'do' && a.name === BACK,
    );
    this.heroes.render(this.heroChoices(state));
    const goal = this.show.goals?.(state).find((g) => !g.done)?.text;
    if (goal !== undefined && goal !== this.goalLine.textContent) {
      this.goalLine.textContent = goal;
      // It comes in anew, so that the change is seen.
      this.goalLine.classList.remove('new');
      void this.goalLine.offsetWidth;
      this.goalLine.classList.add('new');
    }
    this.goalLine.hidden = goal === undefined;
  }

  /** The others whom the player can become. */
  private heroChoices(state: GameState<F>): { id: string; name: string; icon?: string }[] {
    if (state.talk || state.box !== null) return [];
    return heroesFor(this.def, state).map((id) => {
      const name = this.def.heroes?.[id]?.name ?? id;
      const icon = this.show.portraits?.[id];
      return {
        id,
        name: typeof name === 'function' ? name(state) : name,
        icon: typeof icon === 'function' ? icon(state) : icon,
      };
    });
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

  /** From a place in the picture to a place on the stage. */
  private toPixels(point: { x: number; y: number }): { x: number; y: number } {
    const { width, height } = fitStage(window.innerWidth, window.innerHeight);
    const { x, y, w, h } = this.picture.camera.box;
    return { x: ((point.x - x) / w) * width, y: ((point.y - y) / h) * height };
  }

  private look(event: PointerEvent): void {
    // Over a button at the edge the player wants the button, and not what is beyond the edge.
    const free = event.target instanceof Element && event.target.closest('.hotspots, .canvas') !== null;
    const { left, width } = this.stage.getBoundingClientRect();
    this.picture.camera.pointer =
      free && event.pointerType !== 'touch' ? (event.clientX - left) / width : undefined;
    if (this.settings.stillCamera) return;
    this.picture.panTo(
      (event.clientX / window.innerWidth - 0.5) * 2,
      (event.clientY / window.innerHeight - 0.5) * 2,
    );
  }

  private key(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    const { key } = event;
    if (this.working) {
      if (key === 'Enter' || key === ' ') {
        event.preventDefault();
        if (!event.repeat) this.moveOn();
      }
      return;
    }
    if (this.panels.open) {
      if (key === 'Escape') this.panels.dismiss();
      return;
    }
    if (!this.started) return;
    if (key === 'Escape') {
      if (this.menu.open) this.menu.close();
      else if (this.state.box !== null) this.act({ type: 'shut' });
      else if (this.inventory.held || this.verbBar?.taken) this.emptyHand();
      else if (!this.backButton.hidden) this.act({ type: 'do', name: BACK });
      else this.openSettings();
    } else if (key === 'h' || key === 'H') this.reveal();
    else if (key === 'j' || key === 'J') this.openJournal();
    else if (key === 'l' || key === 'L') this.nextArt();
    else if (this.def.heroes && /^[1-9]$/.test(key)) {
      const hero = Object.keys(this.def.heroes)[Number(key) - 1];
      if (hero !== undefined && heroesFor(this.def, this.state).includes(hero) && !this.state.talk)
        this.become(hero);
    }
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
    this.dress(art);
    this.stage.dataset.look = art.look.id;
    this.lookButton.setAttribute('aria-label', fill(this.words.lookButton, { look: art.look.name }));
    this.lookButton.textContent = art.look.name;
    if (this.started) await this.picture.show(art.paint(this.shown), 0);
  }

  private async nextArt(): Promise<void> {
    if (this.working || this.show.arts.length < 2) return;
    this.stopWalking();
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
      this.lookButton.textContent = fill(this.words.lookFailed, { look: next.look.name });
    } finally {
      this.setBusy(false);
    }
  }

  // Pages

  private openTitle(): void {
    const { show, words } = this;
    const saved = this.save.read();
    const status = el('p', { class: 'loading', 'aria-live': 'polite' }, words.loading);
    const progress = (part: number) => {
      status.textContent = fill(words.loadingPart, { part: Math.round(part * 100) });
    };
    const begin = async (state: GameState<F> | undefined) => {
      // The click that starts the game also allows sound.
      await this.sound.unlock().catch(() => {});
      this.soundLoading ??= this.sound.load();
      await this.soundLoading;
      // Somebody who starts over may need other pictures than the saved game.
      await this.art.load(state ?? this.state, progress);
      title.close();
      this.start(state);
    };
    const start = el(
      'button',
      { type: 'button', class: 'main', disabled: true },
      show.startLabel ?? words.start,
    );
    const resume = el(
      'button',
      { type: 'button', class: 'main', disabled: true },
      show.continueLabel ?? words.goOnFromSave,
    );
    start.addEventListener('click', () => {
      if (!saved || start.classList.contains('sure')) begin(undefined);
      else {
        start.classList.add('sure');
        start.textContent = words.sureToStart;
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
        show.tagline && el('p', { class: 'tagline' }, show.tagline),
        show.warnings?.length &&
          el('div', { class: 'warnings' }, ...show.warnings.map((w) => el('p', {}, w))),
        settingsForm(this.settings, (c) => this.changeSettings(c), this.offered, words),
        el('div', { class: 'start' }, saved && resume, start, status),
      ),
    });
    this.useArt(this.art, saved ?? this.state, progress).then(
      () => {
        status.textContent = '';
        start.disabled = false;
        resume.disabled = false;
        (saved ? resume : start).focus({ preventScroll: true });
      },
      (error) => {
        console.error(error);
        status.textContent = words.loadingFailed;
      },
    );
  }

  private start(saved: GameState<F> | undefined): void {
    this.started = true;
    this.clocks.clear();
    this.hud.hidden = false;
    this.art.ahead?.().catch((error) => console.warn('Not loaded ahead of time', error));
    if (saved) {
      this.state = saved;
      this.shown = saved;
      this.show.follow?.(saved);
      this.sound.setLoops(this.show.loops?.(saved) ?? {});
      this.picture.show(this.art.paint(saved), 0);
      this.arrange(saved, 0, true);
      this.setBusy(false);
      this.refresh();
      return;
    }
    const first = newGame(this.def);
    this.shown = first.state;
    this.renderHud(first.state);
    this.show.follow?.(first.state);
    this.sound.setLoops(this.show.loops?.(first.state) ?? {});
    this.picture.show(this.art.paint(first.state), 0);
    this.arrange(first.state, 0, true);
    this.perform(first.state, first.effects);
  }

  /** The settings that this game has use for: its own list, or what follows from what it has in it. */
  private get offered(): (keyof Settings)[] {
    if (this.show.settings) return this.show.settings;
    const loud = Object.keys(this.show.sounds ?? {}).length > 0;
    const style = getComputedStyle(document.documentElement);
    const font = (name: string) => style.getPropertyValue(name).trim();
    const handwriting = [font('--font-hand'), font('--font-margin')].some((f) => f !== font('--font-text'));
    const all: [keyof Settings, boolean][] = [
      ['soft', loud],
      ['captions', loud],
      ['autoText', true],
      ['stillCamera', true],
      ['plainText', handwriting],
      ['systemCursor', true],
      ['textSize', true],
      ['volume', loud],
      ['ambience', loud],
      ['effects', loud],
    ];
    return all.flatMap(([name, used]) => (used ? [name] : []));
  }

  private openSettings(): void {
    if (this.panels.open) return;
    const { words } = this;
    const log = this.said.map((l) => el('p', {}, l.speaker && `${l.speaker}: `, ...spoken(l.text)));
    this.openPanel(
      words.settings,
      'settings-panel',
      el(
        'div',
        { class: 'sheet' },
        el('h2', {}, words.settings),
        settingsForm(this.settings, (c) => this.changeSettings(c), this.offered, words),
        log.length > 0 && el('details', {}, el('summary', {}, words.readAgain), ...log.reverse()),
      ),
    );
  }

  /** Without a page of its own the journal has the goals and the hints. */
  private get hasJournal(): boolean {
    return this.show.journal !== undefined || this.show.goals !== undefined || this.def.hints.length > 0;
  }

  private get journalTitle(): string {
    return this.show.journalTitle ?? this.words.journal;
  }

  private openJournal(): void {
    if (this.panels.open || !this.hasJournal) return;
    const book = el('div', { class: 'book' });
    const hintsTitle = this.show.hintsTitle ?? this.words.hints;
    const draw = () => {
      const page: JournalPage = this.show.journal?.(this.state) ?? {
        title: this.journalTitle,
        paragraphs: [],
      };
      const { action } = page;
      const written = this.show.journal !== undefined || this.show.goals !== undefined;
      const canAct =
        action &&
        possibleActions(this.def, this.state).some((a) => a.type === 'do' && a.name === action.name);
      // With nothing but hints in it, the book has only its margin.
      book.classList.toggle('only-margin', !written);
      book.replaceChildren(
        el(
          'section',
          { class: 'page', hidden: !written },
          el('h2', {}, page.title),
          ...this.goalList(),
          ...page.paragraphs.map((p) => el('p', {}, ...spoken(p))),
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
          { class: 'margin', 'aria-label': hintsTitle, hidden: this.def.hints.length === 0 && !page.margin },
          el('h3', {}, hintsTitle),
          this.show.hintsIntro && el('p', { class: 'help' }, this.show.hintsIntro),
          ...(page.margin ?? []).map((line) => el('p', { class: 'note' }, ...spoken(line))),
          ...hintEntries(this.def, this.state).map((entry) => this.hint(entry, draw)),
        ),
      );
    };
    draw();
    this.openPanel(this.journalTitle, 'journal-panel', book);
  }

  private goalList(): HTMLElement[] {
    const goals = this.show.goals?.(this.state) ?? [];
    if (goals.length === 0) return [];
    const row = (text: string, done: boolean, ...inside: HTMLElement[]) =>
      el(
        'li',
        { class: done ? 'done' : '' },
        done ? el('s', { 'aria-label': fill(this.words.done, { text }) }, text) : text,
        ...inside,
      );
    return [
      el('h3', {}, this.show.goalsTitle ?? this.words.toDo),
      el(
        'ul',
        { class: 'goals' },
        ...goals.map(({ text, done, steps = [] }) =>
          row(
            text,
            done,
            ...(done || steps.length === 0 ? [] : [el('ul', {}, ...steps.map((s) => row(s.text, s.done)))]),
          ),
        ),
      ),
    ];
  }

  private hint(entry: HintEntry, redraw: () => void): HTMLElement {
    const { words } = this;
    const ask = () => {
      const result = perform(this.def, this.state, { type: 'hint', topic: entry.id });
      this.state = result.state;
      this.save.write(this.state);
      redraw();
      // The button that was pressed is gone. The keyboard goes on from the next one of the same hint, or from the way out.
      const next = this.panels.root.querySelector<HTMLElement>(
        `.hint[data-id="${CSS.escape(entry.id)}"] button`,
      );
      (next ?? this.panels.root.querySelector<HTMLElement>('.close'))?.focus({ preventScroll: true });
    };
    return el(
      'div',
      { class: `hint${entry.solved ? ' solved' : ''}`, 'data-id': entry.id },
      el('h4', {}, entry.title),
      ...entry.shown.map((line) => el('p', {}, ...spoken(line))),
      entry.more &&
        el(
          'button',
          { type: 'button', click: ask },
          entry.nextIsAnswer ? words.answer : entry.shown.length ? words.nextHint : words.firstHint,
        ),
    );
  }

  private openPanel(label: string, className: string, body: HTMLElement): void {
    this.stopWalking();
    this.quiet();
    this.inventory.hold(undefined);
    this.panels.show({
      label,
      className,
      body,
      onClose: () => this.setBusy(this.working),
    });
  }
}

const pause = (ms: number): Promise<void> =>
  ms > 0 ? new Promise((done) => window.setTimeout(done, ms)) : Promise.resolve();
