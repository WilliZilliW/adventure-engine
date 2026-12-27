import Phaser from 'phaser';
import { STAGE_HEIGHT, STAGE_WIDTH } from './stage-size';

/** Draws something on a 1920 x 1080 canvas. An image, a crop of one, or shapes. */
export type Paint = (ctx: CanvasRenderingContext2D) => void;

/**
 * One picture, split into passes. A pass holds the light of one source, so that each source can
 * flicker on its own. A look decides which passes there are and how they are mixed.
 */
export interface Picture {
  /** Pictures with the same key are identical and are not drawn again. */
  key: string;
  passes: Record<string, Paint[]>;
}

export type UniformValue = number | number[];

export interface Look {
  id: string;
  name: string;
  passes: string[];
  /**
   * GLSL that defines `vec3 look(vec2 uv)`. Samplers `uPass0`, `uPass1` ... follow `passes`, then
   * `uExtra0` ... follow `extras`. `uTime` and `uPan` are always there,
   * and `uCalm`, which is 1 when the player wants no movement that is not part of the story.
   */
  fragment: string;
  extras?: HTMLCanvasElement[] | (() => HTMLCanvasElement[]);
  uniforms: (seconds: number) => Record<string, UniformValue>;
}

class Sheet {
  readonly shader: Phaser.GameObjects.Shader;
  key = '';
  opacity = 0;
  private readonly canvases: Phaser.Textures.CanvasTexture[];

  constructor(
    scene: Phaser.Scene,
    name: string,
    private readonly look: Look,
    extras: string[],
    screen: PictureScene,
  ) {
    this.canvases = look.passes.map((_, i) => {
      const texture = scene.textures.createCanvas(`${name}-${i}`, STAGE_WIDTH, STAGE_HEIGHT);
      if (!texture) throw new Error('Could not create a canvas texture');
      return texture;
    });
    const samplers = [...look.passes.map((_, i) => `uPass${i}`), ...extras.map((_, i) => `uExtra${i}`)];
    this.shader = scene.add.shader(
      {
        name: `look-${look.id}`,
        fragmentSource: fragmentSource(look, samplers),
        setupUniforms: (set: (name: string, value: unknown) => void) => {
          samplers.forEach((sampler, i) => {
            set(sampler, i);
          });
          set('uTime', screen.seconds);
          set('uPan', screen.pan);
          set('uCalm', screen.calm ? 1 : 0);
          set('uShake', screen.shake);
          set('uOpacity', this.opacity);
          set('uDark', screen.darkness);
          for (const [key, value] of Object.entries(look.uniforms(screen.seconds))) set(key, value);
        },
      },
      STAGE_WIDTH / 2,
      STAGE_HEIGHT / 2,
      STAGE_WIDTH,
      STAGE_HEIGHT,
      [...this.canvases, ...extras.map((key) => scene.textures.get(key))],
    );
  }

  draw(picture: Picture): void {
    if (this.key === picture.key) return;
    this.key = picture.key;
    this.look.passes.forEach((pass, i) => {
      const texture = this.canvases[i] as Phaser.Textures.CanvasTexture;
      const ctx = texture.context;
      ctx.save();
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
      for (const paint of picture.passes[pass] ?? []) {
        ctx.save();
        paint(ctx);
        ctx.restore();
      }
      ctx.restore();
      texture.refresh();
    });
  }

  destroy(): void {
    this.shader.destroy();
    for (const canvas of this.canvases) canvas.destroy();
  }
}

/** Shows pictures and fades between them. */
export class PictureScene extends Phaser.Scene {
  seconds = 0;
  calm = false;
  /** Where the head leans, from -1 to 1 across and down. A look decides how far that moves things. */
  pan: [number, number] = [0, 0];
  /** Moves the whole picture, in stage units. */
  shake: [number, number] = [0, 0];
  /** 0 is normal, 1 is black. */
  darkness = 0;
  private wantedPan: [number, number] = [0, 0];
  private look?: Look;
  private front?: Sheet;
  private back?: Sheet;
  private current?: Picture;
  private generation = 0;
  private fades = new Set<{ step: (ms: number) => boolean; done: () => void }>();

  constructor(private readonly onReady: () => void) {
    super('picture');
  }

  create(): void {
    this.onReady();
  }

  setLook(look: Look): void {
    this.front?.destroy();
    this.back?.destroy();
    this.look = look;
    this.generation++;
    const extras = (typeof look.extras === 'function' ? look.extras() : (look.extras ?? [])).map(
      (canvas, i) => {
        const key = `extra-${look.id}-${i}`;
        if (!this.textures.exists(key)) {
          const texture = this.textures.addCanvas(key, canvas);
          texture?.setWrap(Phaser.Textures.WrapMode.REPEAT, Phaser.Textures.WrapMode.REPEAT);
        }
        return key;
      },
    );
    const name = `sheet-${this.generation}`;
    this.back = new Sheet(this, `${name}-a`, look, extras, this);
    this.front = new Sheet(this, `${name}-b`, look, extras, this);
    this.front.opacity = 1;
  }

  get lookId(): string | undefined {
    return this.look?.id;
  }

  /** Changes the picture. A time of 0 cuts, anything longer mixes the two pictures. */
  async show(picture: Picture, ms: number): Promise<void> {
    if (!this.front || !this.back) return;
    this.current = picture;
    if (this.front.key === picture.key) return;
    if (ms <= 0 || this.front.key === '') {
      this.front.draw(picture);
      return;
    }
    [this.front, this.back] = [this.back, this.front];
    const { front, back } = this;
    front.draw(picture);
    front.opacity = 0;
    back.opacity = 1;
    this.children.bringToTop(front.shader);
    await this.tween(ms, (t) => {
      front.opacity = t;
    });
    front.opacity = 1;
    back.opacity = 0;
  }

  /** Draws the current picture again, after the art has changed. */
  redraw(picture = this.current): void {
    if (!picture || !this.front) return;
    this.current = picture;
    this.front.key = '';
    this.front.draw(picture);
  }

  /** Runs a function every frame with a value from 0 to 1. */
  tween(ms: number, step: (t: number) => void): Promise<void> {
    if (ms <= 0) {
      step(1);
      return Promise.resolve();
    }
    return new Promise((done) => {
      let passed = 0;
      this.fades.add({
        step: (delta) => {
          passed += delta;
          const t = Math.min(passed / ms, 1);
          step(t);
          return t >= 1;
        },
        done,
      });
    });
  }

  darken(to: number, ms: number): Promise<void> {
    const from = this.darkness;
    return this.tween(ms, (t) => {
      this.darkness = from + (to - from) * t;
    });
  }

  panTo(x: number, y: number): void {
    this.wantedPan = [x, y];
  }

  override update(_time: number, delta: number): void {
    this.seconds += delta / 1000;
    const ease = 1 - Math.exp(-delta / 350);
    this.pan = [
      this.pan[0] + (this.wantedPan[0] - this.pan[0]) * ease,
      this.pan[1] + (this.wantedPan[1] - this.pan[1]) * ease,
    ];
    for (const fade of [...this.fades]) {
      // A tab that was in the background may report a very long frame.
      if (fade.step(Math.min(delta, 100))) {
        this.fades.delete(fade);
        fade.done();
      }
    }
  }
}

function fragmentSource(look: Look, samplers: string[]): string {
  return `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 outTexCoord;
uniform float uTime;
uniform float uCalm;
uniform float uOpacity;
uniform float uDark;
uniform vec2 uPan;
uniform vec2 uShake;
${samplers.map((s) => `uniform sampler2D ${s};`).join('\n')}
const vec2 STAGE = vec2(${STAGE_WIDTH}.0, ${STAGE_HEIGHT}.0);
${look.fragment}
void main () {
  vec3 colour = look(clamp(outTexCoord + uShake / STAGE, 0.0, 1.0)) * (1.0 - uDark);
  gl_FragColor = vec4(clamp(colour, 0.0, 1.0) * uOpacity, uOpacity);
}
`;
}

/** Shows the passes simply added together. */
export function plainLook(passes: string[] = ['picture']): Look {
  return {
    id: 'plain',
    name: 'Plain',
    passes,
    fragment: `vec3 look(vec2 uv) { return ${passes
      .map((_, i) => `texture2D(uPass${i}, uv).rgb`)
      .join(' + ')}; }`,
    uniforms: () => ({}),
  };
}

export function createPictureGame(parent: HTMLElement): Promise<PictureScene> {
  return new Promise((ready) => {
    const scene: PictureScene = new PictureScene(() => ready(scene));
    new Phaser.Game({
      type: Phaser.WEBGL,
      parent,
      backgroundColor: '#000000',
      banner: false,
      // The engine has its own input and sound, so that the page works with a keyboard and a
      // screen reader.
      input: { keyboard: false, mouse: false, touch: false, gamepad: false },
      audio: { noAudio: true },
      scale: { mode: Phaser.Scale.NONE, width: STAGE_WIDTH, height: STAGE_HEIGHT },
      scene,
    });
  });
}
