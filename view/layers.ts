import type Phaser from 'phaser';
import type { Paint } from './picture';

/**
 * Something that stands in front of the picture, such as a pillar or a bush. Figures can go behind it. It is see-through
 * where nothing is painted.
 */
export interface Layer {
  id: string;
  /** Layers with the same key are identical and are not drawn again. */
  key: string;
  paint: Paint[];
  /** The part of the stage it covers. A small box saves memory. The whole stage without this. */
  box?: { x: number; y: number; w: number; h: number };
  /** Where it meets the ground. Figures whose feet are higher up are behind it. */
  foot: number;
  /** How much it moves when the player looks around: 0 is far away, 1 is close. Follows from `foot` without this. */
  near?: number;
}

/** How close something is, from the place where it meets the ground. */
export const nearness = (foot: number, stageHeight: number): number =>
  Math.min(Math.max(foot / stageHeight, 0), 1);

interface Shown {
  layer: Layer;
  image: Phaser.GameObjects.Image;
  texture: string;
}

export class Layers {
  private readonly shown = new Map<string, Shown>();
  private made = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly size: { w: number; h: number },
    private readonly tween: (ms: number, step: (t: number) => void) => Promise<void>,
  ) {}

  get empty(): boolean {
    return this.shown.size === 0;
  }

  async show(layers: Layer[], ms: number): Promise<void> {
    const leaving: Shown[] = [];
    const coming: Shown[] = [];
    for (const [id, old] of this.shown) {
      if (layers.some((l) => l.id === id && l.key === old.layer.key)) continue;
      leaving.push(old);
      this.shown.delete(id);
    }
    for (const layer of layers) {
      const old = this.shown.get(layer.id);
      if (old) {
        old.layer = layer;
        continue;
      }
      const made = this.draw(layer);
      this.shown.set(layer.id, made);
      coming.push(made);
    }
    if (leaving.length + coming.length === 0) return;
    await this.tween(ms, (t) => {
      for (const { image } of coming) image.setAlpha(t);
      for (const { image } of leaving) image.setAlpha(1 - t);
    });
    for (const old of leaving) this.remove(old);
  }

  /** Puts everything where the player's look and the shaking of the picture take it. */
  move(offset: (near: number) => [number, number]): void {
    for (const { layer, image } of this.shown.values()) {
      const [dx, dy] = offset(layer.near ?? nearness(layer.foot, this.size.h));
      image.setPosition((layer.box?.x ?? 0) + dx, (layer.box?.y ?? 0) + dy);
    }
  }

  clear(): void {
    for (const old of this.shown.values()) this.remove(old);
    this.shown.clear();
  }

  private draw(layer: Layer): Shown {
    const box = layer.box ?? { x: 0, y: 0, ...this.size };
    const key = `layer-${++this.made}`;
    const texture = this.scene.textures.createCanvas(key, Math.ceil(box.w), Math.ceil(box.h));
    if (!texture) throw new Error('Could not create a canvas texture');
    const ctx = texture.context;
    for (const paint of layer.paint) {
      ctx.save();
      ctx.translate(-box.x, -box.y);
      paint(ctx);
      ctx.restore();
    }
    texture.refresh();
    const image = this.scene.add.image(box.x, box.y, key).setOrigin(0, 0).setDepth(layer.foot).setAlpha(0);
    return { layer, image, texture: key };
  }

  private remove({ image, texture }: Shown): void {
    image.destroy();
    this.scene.textures.remove(texture);
  }
}
