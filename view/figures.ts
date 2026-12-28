import type Phaser from 'phaser';
import { layOut, type Move, mix, type Pose, type Puppet, poseAt, together } from '../core/puppet';
import { alongPath, type Floor, lengthOf, pathOn, type Spot, scaleAt } from '../core/walk';
import { nearness } from './layers';

/** A puppet with drawings that the screen can show. */
export type DrawnPuppet = Puppet<HTMLCanvasElement | HTMLImageElement>;

/** Somebody or something in the picture that moves. */
export interface Cast {
  id: string;
  /** Which puppet it is. The one with the same name as the figure without this. */
  puppet?: string;
  /** The name that stands before its lines, so that the right mouth moves. */
  name?: string;
  /** Where its feet are. */
  x: number;
  y: number;
  /** Follows from the floor without this. */
  scale?: number;
  faces?: 'left' | 'right';
  mood?: string;
  /** What it does while nothing happens. `rest` without this. */
  move?: string;
  /** Goes to a new place on foot instead of just being there. */
  walks?: boolean;
  /** Its place in the order from back to front, if it is not that of its feet. */
  foot?: number;
}

/** Milliseconds in which one position changes softly into another. */
const SOFT = 160;
/** Units in a second for a figure of full size. */
const SPEED = 620;
/** No walk takes longer than this. Somebody who has far to go hurries. */
const LONGEST = 1500;
const MOUTH = 110;
const BLINK = 130;

/** How long a mouth moves for a text. */
export const speakingTime = (text: string): number => 300 + 42 * text.length;

/** How somebody moves through the air, or anywhere else where there is no floor. */
export interface Glide {
  ms: number;
  /** What they do on the way: the name of a move. */
  move?: string;
  /** How high they go in the middle, for a jump or a throw. */
  rise?: number;
  /** The size at the end. As before without this. */
  scale?: number;
  faces?: 'left' | 'right';
  /** From how much of the time has passed to how much of the way has been gone, both 0 to 1. Even without this. */
  pace?: (time: number) => number;
}

interface Walk {
  from: Spot;
  path: Spot[];
  length: number;
  ms: number;
  passed: number;
  faces?: 'left' | 'right';
  /** Not on foot. */
  glide?: Glide & { fromScale: number };
  done: (arrived: boolean) => void;
}

class Figure {
  readonly box: Phaser.GameObjects.Container;
  cast: Cast;
  at: Spot;
  faces: 'left' | 'right';
  mood?: string;
  walk?: Walk;
  /** Somebody in the air does not get smaller for being higher up, and stays in front of the same things. */
  hold?: { scale: number; foot: number };
  private puppet: DrawnPuppet;
  private images = new Map<string, Phaser.GameObjects.Image>();
  private loop: string;
  private loopPassed = 0;
  private gesture?: { move: Move; passed: number };
  private speaking = 0;
  private untilBlink = 1500;
  private last: Pose = {};
  private soft?: { from: Pose; passed: number };

  constructor(
    private readonly figures: Figures,
    cast: Cast,
    puppet: DrawnPuppet,
  ) {
    this.box = figures.scene.add.container(cast.x, cast.y);
    this.cast = cast;
    this.puppet = puppet;
    this.at = { x: cast.x, y: cast.y };
    this.faces = cast.faces ?? 'right';
    this.mood = cast.mood;
    this.loop = cast.move ?? 'rest';
    // Two of a kind must not blink and breathe together.
    const shift = [...cast.id].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 997, 7);
    this.untilBlink += shift * 3;
    this.loopPassed = shift;
  }

  get scale(): number {
    return this.hold?.scale ?? this.cast.scale ?? scaleAt(this.figures.floor, this.at.y);
  }

  /** Its place in the order from back to front. */
  get foot(): number {
    return this.cast.foot ?? this.hold?.foot ?? this.at.y;
  }

  dress(puppet: DrawnPuppet): void {
    this.puppet = puppet;
    this.box.removeAll(true);
    this.images.clear();
  }

  /** Changes what it does all the time. */
  settle(move: string): void {
    this.gesture = undefined;
    if (this.loop === move) return;
    this.soften();
    this.loop = move;
    this.loopPassed = 0;
  }

  play(name: string): number {
    const move = this.puppet.moves[name];
    if (!move) {
      console.warn(`No such move: ${name} of ${this.cast.id}`);
      return 0;
    }
    if (move.loop) {
      this.settle(name);
      return 0;
    }
    this.soften();
    this.gesture = { move, passed: 0 };
    return move.ms;
  }

  feel(mood: string | undefined): void {
    if (mood !== undefined && !this.puppet.moods?.[mood])
      console.warn(`No such mood: ${mood} of ${this.cast.id}`);
    if (mood !== this.mood) this.soften();
    this.mood = mood;
  }

  speak(ms: number): void {
    this.speaking = ms;
  }

  step(ms: number, calm: boolean): void {
    this.go(ms);
    if (this.gesture) {
      this.gesture.passed += ms;
      if (this.gesture.passed >= this.gesture.move.ms && !this.gesture.move.stays) {
        this.soften();
        this.gesture = undefined;
      }
    }
    this.loopPassed += ms;
    this.speaking = Math.max(this.speaking - ms, 0);
    this.untilBlink -= ms;
    if (this.untilBlink < -BLINK) this.untilBlink = 2200 + ((this.loopPassed * 7) % 3100);
    this.pose(calm);
  }

  private go(ms: number): void {
    const { walk } = this;
    if (!walk) return;
    walk.passed += ms;
    const part = walk.ms > 0 ? Math.min(walk.passed / walk.ms, 1) : 1;
    const { glide } = walk;
    const gone = glide?.pace?.(part) ?? part;
    const { x, y, dx } = alongPath(walk.from, walk.path, walk.length * gone);
    this.at = { x, y: y - (glide?.rise ?? 0) * 4 * part * (1 - part) };
    if (glide && this.hold)
      this.hold.scale = glide.fromScale + ((glide.scale ?? glide.fromScale) - glide.fromScale) * gone;
    if (glide?.faces) this.faces = glide.faces;
    else if (Math.abs(dx) > 1) this.faces = dx < 0 ? 'left' : 'right';
    if (part >= 1) this.endWalk(true);
  }

  endWalk(arrived: boolean): void {
    const { walk } = this;
    if (!walk) return;
    this.walk = undefined;
    this.soften();
    if (arrived) {
      this.at = walk.path.at(-1) ?? this.at;
      if (this.hold && walk.glide?.scale !== undefined) this.hold.scale = walk.glide.scale;
      if (walk.faces) this.faces = walk.faces;
    }
    walk.done(arrived);
  }

  soften(): void {
    this.soft = { from: this.last, passed: 0 };
  }

  private pose(calm: boolean): void {
    const { puppet, walk } = this;
    const resting = puppet.moves[this.loop];
    const walking = walk && puppet.moves[walk.glide ? (walk.glide.move ?? '') : 'walk'];
    let base: Pose = {};
    if (walk && walking && walk.glide) base = poseAt(walking, walk.passed);
    else if (walk && walking) {
      const gone = walk.length * Math.min(walk.passed / (walk.ms || 1), 1);
      base = poseAt(
        walking,
        puppet.stride ? (gone / (puppet.stride * this.scale)) * walking.ms : walk.passed,
      );
    } else if (resting) base = poseAt(resting, calm && resting.loop ? 0 : this.loopPassed);
    const mouth = puppet.talk;
    const target = together(
      base,
      this.mood === undefined ? undefined : puppet.moods?.[this.mood],
      mouth && this.speaking > 0
        ? { [mouth.part]: { shows: mouth.shows[Math.floor(this.speaking / MOUTH) % mouth.shows.length] } }
        : undefined,
      this.untilBlink < 0 && !calm ? puppet.blink : undefined,
      this.gesture && poseAt(this.gesture.move, this.gesture.passed),
    );
    this.last = this.softly(target);
    this.show(this.last);
  }

  private softly(target: Pose): Pose {
    const { soft } = this;
    if (!soft) return target;
    soft.passed += this.figures.frame;
    if (soft.passed >= SOFT) {
      this.soft = undefined;
      return target;
    }
    const between = mix(soft.from, target, soft.passed / SOFT);
    // Only turns and places change softly. A new drawing is seen at once.
    for (const [id, bend] of Object.entries(between)) {
      if (target[id]?.shows === undefined) delete bend.shows;
      else bend.shows = target[id]?.shows;
    }
    return between;
  }

  private show(pose: Pose): void {
    const { box, puppet, scale } = this;
    const laid = layOut(puppet, pose);
    for (const [i, part] of laid.entries()) {
      const drawing = puppet.parts.find((p) => p.id === part.id)?.drawings[part.shows];
      let image = this.images.get(part.id);
      if (!drawing) {
        image?.setVisible(false);
        continue;
      }
      const texture = this.figures.textureOf(drawing.source);
      if (!image) {
        image = this.figures.scene.make.image({ key: texture }, false);
        this.images.set(part.id, image);
        box.add(image);
      }
      if (image.texture.key !== texture) image.setTexture(texture);
      const density = drawing.density ?? 1;
      image
        .setVisible(true)
        .setOrigin(drawing.joint[0] / image.width, drawing.joint[1] / image.height)
        .setPosition(part.x, part.y)
        .setAngle(part.turn)
        .setScale(part.wide / density, part.tall / density);
      if (box.getIndex(image) !== i && i < box.length) box.moveTo(image, i);
    }
    const mirrored = this.faces !== (puppet.faces ?? 'right');
    box.setScale(mirrored ? -scale : scale, scale).setDepth(this.foot);
  }
}

/** Everybody in the picture. */
export class Figures {
  floor?: Floor;
  /** How long the frame that is being drawn took, in milliseconds. */
  frame = 0;
  private puppets: Record<string, DrawnPuppet> = {};
  private readonly all = new Map<string, Figure>();
  private readonly textures = new Map<HTMLCanvasElement | HTMLImageElement, string>();
  private made = 0;

  constructor(
    readonly scene: Phaser.Scene,
    private readonly stageHeight: number,
    private readonly tween: (ms: number, step: (t: number) => void) => Promise<void>,
    private readonly calm: () => boolean,
  ) {}

  get empty(): boolean {
    return this.all.size === 0;
  }

  /** Takes the drawings of another look into use. Everybody stays where they are. */
  setPuppets(puppets: Record<string, DrawnPuppet>): void {
    this.puppets = puppets;
    for (const [id, figure] of this.all) {
      const puppet = puppets[figure.cast.puppet ?? id];
      if (puppet) figure.dress(puppet);
      else this.remove(id);
    }
    const used = new Set(
      Object.values(puppets)
        .flatMap((p) => p.parts.flatMap((q) => Object.values(q.drawings)))
        .map((d) => d.source),
    );
    for (const [source, key] of this.textures) {
      if (used.has(source)) continue;
      this.scene.textures.remove(key);
      this.textures.delete(source);
    }
  }

  /**
   * Puts everybody in their places. Somebody who has walked stays there, until the cast gives them another place than
   * the last time. `cut` means that this is a new room, so nobody was here before.
   */
  async cast(list: Cast[], ms: number, cut: boolean): Promise<void> {
    if (cut) for (const id of [...this.all.keys()]) this.remove(id);
    const waits: Promise<unknown>[] = [];
    for (const [id, figure] of this.all)
      if (!list.some((c) => c.id === id))
        waits.push(this.fade(figure, 0, ms).then(() => this.remove(id, figure)));
    for (const cast of list) {
      const figure = this.all.get(cast.id);
      if (!figure) {
        const made = this.make(cast);
        if (made && !cut) waits.push(this.fade(made, 1, ms));
        continue;
      }
      const old = figure.cast;
      figure.cast = cast;
      if (old.puppet !== cast.puppet) {
        const puppet = this.puppets[cast.puppet ?? cast.id];
        if (puppet) figure.dress(puppet);
      }
      figure.feel(cast.mood);
      figure.settle(cast.move ?? 'rest');
      const moved = old.x !== cast.x || old.y !== cast.y || old.scale !== cast.scale;
      if (moved && cast.walks) waits.push(this.walk(cast.id, cast, cast.faces));
      else if (moved || (cast.faces !== undefined && old.faces !== cast.faces))
        this.place(cast.id, moved ? cast : {}, cast.faces);
    }
    await Promise.all(waits);
  }

  has(id: string): boolean {
    return this.all.has(id);
  }

  placeOf(id: string): (Spot & { scale: number; faces: 'left' | 'right' }) | undefined {
    const figure = this.all.get(id);
    return figure && { ...figure.at, scale: figure.scale, faces: figure.faces };
  }

  /** Puts somebody somewhere at once. */
  place(id: string, at: Partial<Spot>, faces?: 'left' | 'right'): void {
    const figure = this.all.get(id);
    if (!figure) return;
    figure.endWalk(false);
    if (at.x !== undefined || at.y !== undefined) figure.hold = undefined;
    figure.at = { x: at.x ?? figure.at.x, y: at.y ?? figure.at.y };
    if (faces) figure.faces = faces;
  }

  /** Begins a move. Gives the time it takes, in milliseconds, so that a cue can wait for it. */
  play(id: string, move: string): number {
    return this.all.get(id)?.play(move) ?? 0;
  }

  mood(id: string, mood: string | undefined): void {
    this.all.get(id)?.feel(mood);
  }

  /** Everybody looks the way the cast says again. */
  calmDown(): void {
    for (const figure of this.all.values()) {
      figure.feel(figure.cast.mood);
      figure.speak(0);
    }
  }

  /** The figure that says the lines of a speaker. */
  speaker(name: string): string | undefined {
    for (const [id, figure] of this.all) if ((figure.cast.name ?? id) === name) return id;
    return undefined;
  }

  speak(id: string, ms: number): void {
    this.all.get(id)?.speak(ms);
  }

  /** Looks towards a place. */
  face(id: string, x: number): void {
    const figure = this.all.get(id);
    if (figure && Math.abs(x - figure.at.x) > 4) figure.faces = x < figure.at.x ? 'left' : 'right';
  }

  /**
   * Walks somewhere, around whatever is in the way. True when it got there, false if something else came between. A player
   * who wants a still picture sees a short fade instead.
   */
  async walk(id: string, to: Spot, faces?: 'left' | 'right'): Promise<boolean> {
    const figure = this.all.get(id);
    if (!figure) return true;
    figure.endWalk(false);
    figure.hold = undefined;
    const path = this.floor ? pathOn(this.floor, figure.at, to) : [{ x: to.x, y: to.y }];
    const length = lengthOf(figure.at, path);
    if (length < 6) {
      if (faces) figure.faces = faces;
      return true;
    }
    if (this.calm()) {
      await this.fade(figure, 0, 110);
      this.place(id, path.at(-1) ?? to, faces);
      await this.fade(figure, 1, 110);
      return true;
    }
    const ms = Math.min((length / (SPEED * Math.max(figure.scale, 0.3))) * 1000, LONGEST);
    figure.soften();
    return new Promise((done) => {
      figure.walk = { from: { ...figure.at }, path, length, ms, passed: 0, faces, done };
    });
  }

  /**
   * Moves straight to a place without minding the floor: up a ladder, through the air, out of the picture. The one who
   * moves stays as large and as far in front as they were, until the cast or a walk puts them on the ground again.
   */
  async glide(id: string, to: Spot, how: Glide): Promise<boolean> {
    const figure = this.all.get(id);
    if (!figure) return true;
    figure.endWalk(false);
    figure.hold = { scale: figure.scale, foot: figure.foot };
    const { fromScale, foot } = { fromScale: figure.scale, foot: figure.foot };
    if (this.calm()) {
      await this.fade(figure, 0, 110);
      this.place(id, to, how.faces);
      figure.hold = { scale: how.scale ?? fromScale, foot };
      await this.fade(figure, 1, 110);
      return true;
    }
    const path = [{ x: to.x, y: to.y }];
    const from = { ...figure.at };
    figure.soften();
    return new Promise((done) => {
      figure.walk = {
        from,
        path,
        length: lengthOf(from, path),
        ms: how.ms,
        passed: 0,
        faces: how.faces,
        glide: { ...how, fromScale },
        done,
      };
    });
  }

  /** Somebody who is walking is there at once. */
  hurry(id: string): void {
    this.all.get(id)?.endWalk(true);
  }

  /** Somebody who is walking stops where they are. */
  stop(id: string): void {
    this.all.get(id)?.endWalk(false);
  }

  step(ms: number, offset: (near: number) => [number, number]): void {
    this.frame = ms;
    for (const figure of this.all.values()) {
      figure.step(ms, this.calm());
      const [dx, dy] = offset(nearness(figure.foot, this.stageHeight));
      figure.box.setPosition(figure.at.x + dx, figure.at.y + dy);
    }
  }

  textureOf(source: HTMLCanvasElement | HTMLImageElement): string {
    const known = this.textures.get(source);
    if (known) return known;
    const key = `drawing-${++this.made}`;
    if (source instanceof HTMLCanvasElement) this.scene.textures.addCanvas(key, source);
    else this.scene.textures.addImage(key, source);
    this.textures.set(source, key);
    return key;
  }

  private make(cast: Cast): Figure | undefined {
    const puppet = this.puppets[cast.puppet ?? cast.id];
    if (!puppet) {
      console.warn(`No such puppet: ${cast.puppet ?? cast.id}`);
      return undefined;
    }
    const figure = new Figure(this, cast, puppet);
    this.all.set(cast.id, figure);
    return figure;
  }

  private remove(id: string, figure = this.all.get(id)): void {
    if (!figure) return;
    figure.endWalk(false);
    figure.box.destroy();
    if (this.all.get(id) === figure) this.all.delete(id);
  }

  private fade(figure: Figure, to: number, ms: number): Promise<void> {
    const from = to === 0 ? figure.box.alpha : 0;
    return this.tween(ms, (t) => {
      if (figure.box.scene) figure.box.setAlpha(from + (to - from) * t);
    });
  }
}
